<?php

namespace App\Services\Trip;

use App\Models\Trip;
use App\Repositories\TripRepository;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class SmartUmrahPlannerService
{
    public function __construct(
        private readonly TripRepository $tripRepository = new TripRepository(),
    ) {
    }

    public function recommend(
        float $budget,
        int $days,
        string $hotelLevel,
        string $preference = 'best_value',
        ?string $cityPreference = null,
    ): Collection {
        $trips = $this->tripRepository->plannerCandidates();
        $weights = $this->resolveWeights($cityPreference);
        $requestedHotelLevel = $this->normalizeRequestedHotelLevel($hotelLevel);

        $evaluatedTrips = $trips
            ->map(function (Trip $trip) use ($budget, $days, $requestedHotelLevel, $preference, $cityPreference, $weights) {
                $duration = $this->calculateDurationInDays($trip);
                $tripHotelLevel = $this->resolveTripHotelLevel($trip);
                $visitedCities = $this->resolveVisitedCities($trip);

                $budgetMatch = $this->scoreBudgetMatch((float) $trip->price, $budget);
                $durationMatch = $this->scoreDurationMatch($duration, $days);
                $hotelMatch = $this->scoreHotelMatch($tripHotelLevel, $requestedHotelLevel);
                $cityMatch = $this->scoreCityMatch($visitedCities, $cityPreference);
                $priorityMatch = $this->scorePriorityMatch(
                    $preference,
                    $budgetMatch['score'],
                    $hotelMatch['score'],
                    $durationMatch['score'],
                    $tripHotelLevel,
                    (float) $trip->price,
                    $budget,
                );

                $weightedScore = 0;
                foreach ($weights as $criterion => $weight) {
                    $scoreBucket = match ($criterion) {
                        'budget' => $budgetMatch['score'],
                        'duration' => $durationMatch['score'],
                        'hotel' => $hotelMatch['score'],
                        'city' => $cityMatch['score'],
                        'priority' => $priorityMatch['score'],
                        default => 0,
                    };

                    $weightedScore += $scoreBucket * $weight;
                }

                $consistencyMultiplier = $this->resolveConsistencyMultiplier(
                    $budgetMatch['score'],
                    $durationMatch['score'],
                    $hotelMatch['score'],
                    $cityPreference !== null,
                    $cityMatch['score'],
                );

                $matchScore = max(0, min(100, (int) round($weightedScore * $consistencyMultiplier)));

                $reasonDetails = [
                    $budgetMatch['detail'],
                    $durationMatch['detail'],
                    $hotelMatch['detail'],
                    $cityMatch['detail'],
                    $priorityMatch['detail'],
                ];

                $trip->setAttribute('match_score', $matchScore);
                $trip->setAttribute('short_reason', $this->buildShortReason([
                    $budgetMatch,
                    $durationMatch,
                    $hotelMatch,
                    $cityMatch,
                    $priorityMatch,
                ]));
                $trip->setAttribute('explanation', $this->buildExplanation(
                    $trip,
                    $matchScore,
                    $budgetMatch,
                    $durationMatch,
                    $hotelMatch,
                    $cityMatch,
                    $priorityMatch,
                ));
                $trip->setAttribute(
                    'recommendation_explanation',
                    array_values(array_filter($reasonDetails))
                );
                $trip->setAttribute('recommended_hotel_level', $tripHotelLevel);
                $trip->setAttribute('recommended_duration_days', $duration);
                $trip->setAttribute('selected_preference', $preference);
                $trip->setAttribute('selected_city_preference', $cityPreference);
                $trip->setAttribute('visited_cities', $visitedCities);

                return [
                    'trip' => $trip,
                    'score' => $matchScore,
                    'budget_score' => $budgetMatch['score'],
                    'duration_score' => $durationMatch['score'],
                    'hotel_score' => $hotelMatch['score'],
                    'city_score' => $cityMatch['score'],
                    'city_matched' => !$cityPreference || $cityMatch['score'] >= 100,
                ];
            })
            ->values();

        return $this->selectRecommendationPool($evaluatedTrips, $cityPreference)
            ->sortByDesc('score')
            ->take(6)
            ->pluck('trip')
            ->values();
    }

    private function resolveWeights(?string $cityPreference): array
    {
        if ($cityPreference) {
            return [
                'budget' => 0.27,
                'duration' => 0.23,
                'hotel' => 0.20,
                'city' => 0.18,
                'priority' => 0.12,
            ];
        }

        return [
            'budget' => 0.34,
            'duration' => 0.26,
            'hotel' => 0.22,
            'priority' => 0.18,
        ];
    }

    private function selectRecommendationPool(Collection $evaluatedTrips, ?string $cityPreference): Collection
    {
        $workingPool = $evaluatedTrips;

        if ($cityPreference) {
            $cityMatchedTrips = $evaluatedTrips
                ->filter(fn (array $recommendation) => $recommendation['city_matched'])
                ->values();

            if ($cityMatchedTrips->isNotEmpty()) {
                $workingPool = $cityMatchedTrips;
            }
        }

        $tiers = [
            fn (array $recommendation) => $recommendation['budget_score'] >= 60
                && $recommendation['duration_score'] >= 74
                && $recommendation['hotel_score'] >= 72,
            fn (array $recommendation) => $recommendation['budget_score'] >= 50
                && $recommendation['duration_score'] >= 58
                && $recommendation['hotel_score'] >= 72,
            fn (array $recommendation) => $recommendation['score'] >= 55
                && $recommendation['budget_score'] >= 40
                && $recommendation['duration_score'] >= 58,
            fn (array $recommendation) => $recommendation['score'] >= 45,
        ];

        foreach ($tiers as $tierPredicate) {
            $tierMatches = $workingPool
                ->filter($tierPredicate)
                ->values();

            if ($tierMatches->isNotEmpty()) {
                return $tierMatches;
            }
        }

        return $workingPool
            ->sortByDesc('score')
            ->values();
    }

    private function calculateDurationInDays(Trip $trip): int
    {
        return max(
            1,
            Carbon::parse($trip->start_date)->diffInDays(Carbon::parse($trip->end_date))
        );
    }

    private function resolveTripHotelLevel(Trip $trip): string
    {
        $averageFacilitiesCount = $trip->hotels
            ->map(fn ($hotel) => $hotel->facilities->count())
            ->avg() ?? 0;

        return match (true) {
            $averageFacilitiesCount >= 7 => 'premium',
            $averageFacilitiesCount >= 5 => 'comfort',
            $averageFacilitiesCount >= 3 => 'standard',
            default => 'economy',
        };
    }

    private function resolveVisitedCities(Trip $trip): array
    {
        return $trip->hotels
            ->map(fn ($hotel) => $hotel->city?->name)
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    private function scoreBudgetMatch(float $tripPrice, float $budget): array
    {
        $ratio = $budget > 0 ? $tripPrice / $budget : 1.5;

        $score = match (true) {
            $ratio <= 0.65 => 72,
            $ratio <= 0.85 => (int) round(72 + (($ratio - 0.65) / 0.20) * 18),
            $ratio <= 1.00 => (int) round(90 + (($ratio - 0.85) / 0.15) * 10),
            $ratio <= 1.10 => (int) round(85 - (($ratio - 1.00) / 0.10) * 20),
            $ratio <= 1.20 => (int) round(65 - (($ratio - 1.10) / 0.10) * 25),
            $ratio <= 1.35 => (int) round(40 - (($ratio - 1.20) / 0.15) * 25),
            default => 10,
        };

        $summary = match (true) {
            $ratio <= 0.85 => 'the price stays safely within your budget',
            $ratio <= 1.00 => 'the price aligns closely with your budget target',
            $ratio <= 1.10 => 'the price is only slightly above your budget',
            default => 'the price is one of the weaker parts of this match',
        };

        $detail = match (true) {
            $ratio <= 0.85 => "Budget match is strong because the package price of {$this->formatPrice($tripPrice)} remains comfortably under your budget.",
            $ratio <= 1.00 => "Budget match is excellent because the package price of {$this->formatPrice($tripPrice)} stays within your target budget.",
            $ratio <= 1.10 => "Budget match is still acceptable because the price of {$this->formatPrice($tripPrice)} is only slightly above your target.",
            $ratio <= 1.20 => "Budget match is moderate because the price of {$this->formatPrice($tripPrice)} requires a small increase from your planned budget.",
            default => "Budget match is weak because the package price of {$this->formatPrice($tripPrice)} is well above your target budget.",
        };

        return [
            'criterion' => 'budget',
            'score' => max(0, min(100, $score)),
            'summary' => $summary,
            'detail' => $detail,
        ];
    }

    private function scoreDurationMatch(int $tripDuration, int $requestedDays): array
    {
        $difference = abs($tripDuration - $requestedDays);
        $score = match (true) {
            $difference === 0 => 100,
            $difference === 1 => 88,
            $difference === 2 => 74,
            $difference === 3 => 58,
            default => max(15, 58 - (($difference - 3) * 12)),
        };

        $summary = match (true) {
            $difference === 0 => "the itinerary matches your requested {$requestedDays}-day duration exactly",
            $difference === 1 => 'the itinerary is very close to your requested duration',
            $difference === 2 => 'the itinerary remains reasonably close to your requested stay',
            default => 'the itinerary length is a weaker fit for your requested stay',
        };

        $detail = match (true) {
            $difference === 0 => "Duration match is excellent because this package lasts {$tripDuration} days, exactly as requested.",
            $difference === 1 => "Duration match is strong because this package lasts {$tripDuration} days, only one day away from your target.",
            $difference === 2 => "Duration match is fair because this package lasts {$tripDuration} days, which is still close to your target stay.",
            default => "Duration match is weaker because this package lasts {$tripDuration} days instead of your requested {$requestedDays} days.",
        };

        return [
            'criterion' => 'duration',
            'score' => max(0, min(100, $score)),
            'summary' => $summary,
            'detail' => $detail,
        ];
    }

    private function scoreHotelMatch(string $tripHotelLevel, string $requestedHotelLevel): array
    {
        $distance = abs($this->hotelLevelIndex($tripHotelLevel) - $this->hotelLevelIndex($requestedHotelLevel));
        $score = match ($distance) {
            0 => 100,
            1 => 68,
            default => 20,
        };

        $summary = match ($distance) {
            0 => "the hotel quality matches your preferred {$requestedHotelLevel} level",
            1 => "the hotel quality stays close to your preferred {$requestedHotelLevel} level",
            default => "the hotel quality is lower or higher than your preferred {$requestedHotelLevel} level",
        };

        $detail = match ($distance) {
            0 => "Hotel quality match is strong because the package offers a {$tripHotelLevel} hotel level, exactly as requested.",
            1 => "Hotel quality match is moderate because the package offers a {$tripHotelLevel} hotel level, which is close to your requested {$requestedHotelLevel} level.",
            default => "Hotel quality match is weak because the package offers a {$tripHotelLevel} hotel level, which is not close to your requested {$requestedHotelLevel} level.",
        };

        return [
            'criterion' => 'hotel',
            'score' => $score,
            'summary' => $summary,
            'detail' => $detail,
        ];
    }

    private function scoreCityMatch(array $visitedCities, ?string $cityPreference): array
    {
        if (!$cityPreference) {
            return [
                'criterion' => 'city',
                'score' => 0,
                'summary' => null,
                'detail' => null,
            ];
        }

        $matched = in_array($cityPreference, $visitedCities, true);

        return [
            'criterion' => 'city',
            'score' => $matched ? 100 : 0,
            'summary' => $matched
                ? "the trip includes your preferred city of {$cityPreference}"
                : "the trip does not include your preferred city of {$cityPreference}",
            'detail' => $matched
                ? "City match is strong because this package includes {$cityPreference}, which you selected as your preferred city."
                : "City match is weak because this package does not include {$cityPreference}, your selected preferred city.",
        ];
    }

    private function scorePriorityMatch(
        string $preference,
        int $budgetScore,
        int $hotelScore,
        int $durationScore,
        string $tripHotelLevel,
        float $tripPrice,
        float $budget,
    ): array {
        return match ($preference) {
            'cheap' => $this->scoreCheapPriority($budgetScore, $tripPrice, $budget),
            'comfort' => $this->scoreComfortPriority($hotelScore, $tripHotelLevel),
            default => $this->scoreBestValuePriority($budgetScore, $hotelScore, $durationScore),
        };
    }

    private function scoreCheapPriority(int $budgetScore, float $tripPrice, float $budget): array
    {
        $summary = $budgetScore >= 85
            ? 'it strongly supports your budget-friendly priority'
            : 'it is only a moderate match for a budget-friendly priority';

        $detail = $budgetScore >= 85
            ? "Priority match is strong for a cheap trip because {$this->formatPrice($tripPrice)} stays close to or below your target budget of {$this->formatPrice($budget)}."
            : "Priority match is moderate for a cheap trip because the price is less competitive for a budget-focused choice.";

        return [
            'criterion' => 'priority',
            'score' => max(20, min(100, (int) round(($budgetScore * 0.8) + 10))),
            'summary' => $summary,
            'detail' => $detail,
        ];
    }

    private function scoreComfortPriority(int $hotelScore, string $tripHotelLevel): array
    {
        $score = match ($tripHotelLevel) {
            'premium' => 100,
            'comfort' => 88,
            'standard' => 72,
            default => 40,
        };

        return [
            'criterion' => 'priority',
            'score' => max(0, min(100, (int) round(($score * 0.7) + ($hotelScore * 0.3)))),
            'summary' => $tripHotelLevel === 'premium'
                ? 'it aligns well with your comfort-focused priority'
                : 'it offers some comfort, but not the highest comfort tier available',
            'detail' => $tripHotelLevel === 'premium'
                ? 'Priority match is strong for comfort because the package offers a premium hotel experience.'
                : "Priority match is moderate for comfort because the package offers a {$tripHotelLevel} hotel level rather than a premium one.",
        ];
    }

    private function scoreBestValuePriority(int $budgetScore, int $hotelScore, int $durationScore): array
    {
        $score = (int) round(
            ($budgetScore * 0.45)
            + ($hotelScore * 0.35)
            + ($durationScore * 0.20)
        );

        $summary = match (true) {
            $score >= 85 => 'it gives a strong balance between cost, comfort, and trip length',
            $score >= 70 => 'it gives a good overall value balance',
            default => 'it has a weaker value balance than the strongest planner matches',
        };

        $detail = match (true) {
            $score >= 85 => 'Priority match is strong for best value because cost, hotel quality, and duration are all well balanced.',
            $score >= 70 => 'Priority match is good for best value because the package offers a reasonable balance between price and comfort.',
            default => 'Priority match is weaker for best value because one or more factors reduce the overall balance.',
        };

        return [
            'criterion' => 'priority',
            'score' => $score,
            'summary' => $summary,
            'detail' => $detail,
        ];
    }

    private function resolveConsistencyMultiplier(
        int $budgetScore,
        int $durationScore,
        int $hotelScore,
        bool $hasCityPreference,
        int $cityScore,
    ): float {
        $multiplier = 1.0;

        if ($budgetScore < 40) {
            $multiplier *= 0.72;
        } elseif ($budgetScore < 60) {
            $multiplier *= 0.88;
        }

        if ($durationScore < 58) {
            $multiplier *= 0.78;
        } elseif ($durationScore < 74) {
            $multiplier *= 0.92;
        }

        if ($hotelScore < 72) {
            $multiplier *= 0.84;
        }

        if ($hasCityPreference && $cityScore < 100) {
            $multiplier *= 0.55;
        }

        return $multiplier;
    }

    private function buildShortReason(array $criteria): string
    {
        $bestCriterion = collect($criteria)
            ->filter(fn (array $criterion) => !empty($criterion['detail']))
            ->sortByDesc('score')
            ->first();

        if (!$bestCriterion) {
            return 'Balanced match for your planner settings.';
        }

        return match ($bestCriterion['criterion']) {
            'budget' => 'Strong budget fit for your selected range.',
            'duration' => 'Trip duration is closely matched to your request.',
            'hotel' => 'Hotel quality is well aligned with your preference.',
            'city' => 'Includes your preferred city in the itinerary.',
            'priority' => 'Well aligned with your selected travel priority.',
            default => 'Recommended as a strong overall match.',
        };
    }

    private function buildExplanation(
        Trip $trip,
        int $matchScore,
        array $budgetMatch,
        array $durationMatch,
        array $hotelMatch,
        array $cityMatch,
        array $priorityMatch,
    ): string {
        $reasons = array_values(array_filter([
            $budgetMatch['summary'],
            $durationMatch['summary'],
            $hotelMatch['summary'],
            $cityMatch['summary'],
            $priorityMatch['summary'],
        ]));

        if ($reasons === []) {
            return "This package received a {$matchScore}% match because it remains a reasonable overall option based on your planner settings.";
        }

        $lastReason = array_pop($reasons);

        $reasonText = $reasons === []
            ? $lastReason
            : implode(', ', $reasons) . ', and ' . $lastReason;

        return "This package received a {$matchScore}% match because {$reasonText}.";
    }

    private function hotelLevelIndex(string $level): int
    {
        return match ($level) {
            'basic', 'economy' => 1,
            'standard' => 2,
            'comfort' => 3,
            'premium' => 4,
            default => 2,
        };
    }

    private function normalizeRequestedHotelLevel(string $level): string
    {
        return match ($level) {
            'basic' => 'economy',
            default => $level,
        };
    }

    private function formatPrice(float $price): string
    {
        return '$' . number_format($price, 2);
    }
}
