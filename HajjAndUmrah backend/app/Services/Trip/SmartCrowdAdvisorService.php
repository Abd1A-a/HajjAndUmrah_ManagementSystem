<?php

namespace App\Services\Trip;

use App\Models\Trip;
use Carbon\Carbon;

class SmartCrowdAdvisorService
{
    public function advise(Trip $trip): array
    {
        $trip->loadMissing('hotels.city');

        $startDate = Carbon::parse($trip->start_date);
        $meccaStayNights = $this->calculateMeccaStayNights($trip);
        $score = 35;
        $advisoryPoints = [];

        if (in_array((int) $startDate->month, [3, 4, 12], true)) {
            $score += 25;
            $advisoryPoints[] = 'This travel period usually attracts more Umrah visitors than average.';
        } elseif (in_array((int) $startDate->month, [1, 2, 11], true)) {
            $score += 15;
            $advisoryPoints[] = 'This period can be moderately busy, especially around weekends.';
        } else {
            $score += 5;
            $advisoryPoints[] = 'This period is usually more balanced compared with peak seasons.';
        }

        if (in_array((int) $startDate->dayOfWeekIso, [4, 5], true)) {
            $score += 18;
            $advisoryPoints[] = 'Your trip starts near the end of the week, when crowd density is often higher.';
        } elseif (in_array((int) $startDate->dayOfWeekIso, [6, 7], true)) {
            $score += 10;
            $advisoryPoints[] = 'Weekend arrivals often face moderate crowd buildup.';
        } else {
            $advisoryPoints[] = 'A weekday start can help avoid the busiest arrival pattern.';
        }

        if ($meccaStayNights >= 5) {
            $score += 12;
            $advisoryPoints[] = 'A longer stay in Makkah increases the chance of encountering both busy and quiet periods.';
        } elseif ($meccaStayNights > 0) {
            $score += 6;
            $advisoryPoints[] = 'A shorter Makkah stay gives you a smaller but more focused worship window.';
        } else {
            $advisoryPoints[] = 'No direct Makkah hotel stay was detected, so the crowd estimate is more general.';
        }

        $score = max(10, min(95, $score));
        $crowdLevel = $this->resolveCrowdLevel($score);

        return [
            'trip_id' => $trip->id,
            'crowd_level' => $crowdLevel,
            'crowd_score' => $score,
            'summary' => $this->buildSummary($crowdLevel, $startDate, $meccaStayNights),
            'best_time_slots' => $this->bestTimeSlots($crowdLevel),
            'busiest_periods' => $this->busiestPeriods($crowdLevel),
            'advisory_points' => $advisoryPoints,
            'mecca_stay_nights' => $meccaStayNights,
        ];
    }

    private function calculateMeccaStayNights(Trip $trip): int
    {
        return (int) $trip->hotels
            ->filter(function ($hotel) {
                $cityName = strtolower((string) optional($hotel->city)->name);

                return str_contains($cityName, 'mecca')
                    || str_contains($cityName, 'makkah')
                    || str_contains($cityName, 'مكة')
                    || str_contains($cityName, 'مكه');
            })
            ->sum(function ($hotel) {
                return (int) ($hotel->pivot->number_of_nights ?? 0);
            });
    }

    private function resolveCrowdLevel(int $score): string
    {
        return match (true) {
            $score >= 75 => 'High',
            $score >= 50 => 'Moderate',
            default => 'Low',
        };
    }

    private function buildSummary(string $crowdLevel, Carbon $startDate, int $meccaStayNights): string
    {
        $monthLabel = $startDate->format('F');

        return match ($crowdLevel) {
            'High' => "Crowd activity is expected to be high for this trip in {$monthLabel}, especially during your Makkah stay of {$meccaStayNights} nights.",
            'Moderate' => "Crowd activity is expected to be moderate for this trip in {$monthLabel}, with a balanced chance of busy and quieter worship periods.",
            default => "Crowd activity is expected to be relatively manageable for this trip in {$monthLabel}, giving you more flexibility in choosing worship times.",
        };
    }

    private function bestTimeSlots(string $crowdLevel): array
    {
        return match ($crowdLevel) {
            'High' => [
                'After Fajr until sunrise',
                'Late evening after 11:00 PM',
                'Mid-morning on weekdays',
            ],
            'Moderate' => [
                'Early morning after Fajr',
                'Between Dhuhr and Asr on weekdays',
                'Late evening after Isha',
            ],
            default => [
                'Early morning after Fajr',
                'Late morning before Dhuhr',
                'Evening after Isha',
            ],
        };
    }

    private function busiestPeriods(string $crowdLevel): array
    {
        return match ($crowdLevel) {
            'High' => [
                'After Maghrib until Isha',
                'Thursday and Friday evenings',
                'Peak arrival days near weekends',
            ],
            'Moderate' => [
                'Maghrib to early evening',
                'Weekend prayer periods',
                'Main hotel check-in windows',
            ],
            default => [
                'Friday prayer period',
                'Immediately after Maghrib',
            ],
        };
    }
}
