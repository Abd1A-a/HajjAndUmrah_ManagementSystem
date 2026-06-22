<?php

namespace App\Repositories;

use App\DTOs\Trip\FilterTripDTO;
use App\DTOs\TripDTO;
use App\Exceptions\MediaException;
use App\Exceptions\TripException;
use App\Models\Hotel;
use App\Models\Trip;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TripRepository
{
    private const MIN_REALISTIC_PRICE = 500;
    private const MAX_REALISTIC_PRICE = 10000;
    private const HOTEL_LEVEL_ALIASES = [
        'basic' => 'economy',
    ];

    public function all(?bool $isActive = null, ?FilterTripDTO $dto = null)
    {
        $query = Trip::query()
            ->when(!is_null($isActive), function ($builder) use ($isActive) {
                return $builder->where('is_active', $isActive);
            })
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->with([
                'image',
                'hotels.city',
                'hotels.facilities',
            ]);

        return $this->filterTripCollection(
            $this->applyCollectionSort(
                $this->applyCollectionFilters(
                    $this->applyBaseTripFilters($query, $dto)->get(),
                    $dto
                ),
                $dto
            )
        );
    }

    public function upcomingActive(?FilterTripDTO $dto = null)
    {
        $query = Trip::query()
            ->where('is_active', true)
            ->whereDate('start_date', '>=', Carbon::today())
            ->whereColumn('end_date', '>', 'start_date')
            ->whereBetween('price', [self::MIN_REALISTIC_PRICE, self::MAX_REALISTIC_PRICE])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->with([
                'image',
                'hotels.city',
                'hotels.facilities',
            ])
            ->orderBy('start_date');

        return $this->filterTripCollection(
            $this->applyCollectionSort(
                $this->applyCollectionFilters(
                    $this->applyBaseTripFilters($query, $dto)->get(),
                    $dto
                ),
                $dto,
                'start_date'
            )
        );
    }

    public function plannerCandidates()
    {
        return $this->filterTripCollection(
            Trip::query()
                ->where('is_active', true)
                ->whereDate('start_date', '>=', Carbon::today())
                ->whereColumn('end_date', '>', 'start_date')
                ->whereBetween('price', [self::MIN_REALISTIC_PRICE, self::MAX_REALISTIC_PRICE])
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->with([
                    'image',
                    'hotels.city',
                    'hotels.facilities',
                ])
                ->orderBy('start_date')
                ->get()
        );
    }

    private function applyBaseTripFilters(Builder $query, ?FilterTripDTO $dto = null): Builder
    {
        if (!$dto) {
            return $query;
        }

        return $query
            ->when($dto->search, function (Builder $builder, string $search) {
                return $builder->where('name', 'LIKE', '%' . $search . '%');
            })
            ->when($dto->city, function (Builder $builder, string $city) {
                return $builder->whereHas('hotels.city', function (Builder $cityQuery) use ($city) {
                    $cityQuery->whereRaw('LOWER(name) = ?', [mb_strtolower($city)]);
                });
            })
            ->when(!is_null($dto->min_price), function (Builder $builder) use ($dto) {
                return $builder->where('price', '>=', $dto->min_price);
            })
            ->when(!is_null($dto->max_price), function (Builder $builder) use ($dto) {
                return $builder->where('price', '<=', $dto->max_price);
            })
            ->when($dto->days, function (Builder $builder, int $days) {
                return $builder->whereRaw('DATEDIFF(end_date, start_date) = ?', [$days]);
            })
            ->when($dto->date_from && $dto->date_to, function (Builder $builder) use ($dto) {
                return $builder
                    ->whereDate('start_date', '>=', $dto->date_from)
                    ->whereDate('end_date', '<=', $dto->date_to);
            })
            ->when($dto->date_from && !$dto->date_to, function (Builder $builder) use ($dto) {
                return $builder->whereDate('start_date', '>=', $dto->date_from);
            })
            ->when(!$dto->date_from && $dto->date_to, function (Builder $builder) use ($dto) {
                return $builder->whereDate('end_date', '<=', $dto->date_to);
            })
            ->when($dto->sort === 'newest', function (Builder $builder) {
                return $builder->orderByDesc('created_at')->orderByDesc('id');
            })
            ->when($dto->sort === 'price_asc', function (Builder $builder) {
                return $builder->orderBy('price')->orderBy('start_date');
            })
            ->when($dto->sort === 'price_desc', function (Builder $builder) {
                return $builder->orderByDesc('price')->orderBy('start_date');
            });
    }

    private function applyCollectionFilters(Collection $trips, ?FilterTripDTO $dto = null): Collection
    {
        if (!$dto) {
            return $trips;
        }

        return $trips
            ->filter(function (Trip $trip) use ($dto) {
                if (!$dto->hotel_level) {
                    return true;
                }

                return $this->resolveTripHotelLevel($trip) === $this->normalizeHotelLevel($dto->hotel_level);
            })
            ->values();
    }

    private function applyCollectionSort(
        Collection $trips,
        ?FilterTripDTO $dto = null,
        ?string $defaultSort = null,
    ): Collection {
        if (!$dto || !$dto->sort) {
            return $trips;
        }

        return match ($dto->sort) {
            'duration' => $trips
                ->sortBy(fn (Trip $trip) => $this->calculateDurationInDays($trip))
                ->values(),
            'best_match' => $trips
                ->sortByDesc(fn (Trip $trip) => $trip->match_score ?? 0)
                ->values(),
            default => $trips->values(),
        };
    }

    private function filterTripCollection(Collection $trips): Collection
    {
        return $trips
            ->map(fn (Trip $trip) => $this->enrichTrip($trip))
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
            ->map(fn (Hotel $hotel) => $hotel->facilities->count())
            ->avg() ?? 0;

        return match (true) {
            $averageFacilitiesCount >= 7 => 'premium',
            $averageFacilitiesCount >= 5 => 'comfort',
            $averageFacilitiesCount >= 3 => 'standard',
            default => 'economy',
        };
    }

    private function normalizeHotelLevel(string $hotelLevel): string
    {
        $normalizedHotelLevel = mb_strtolower(trim($hotelLevel));

        return self::HOTEL_LEVEL_ALIASES[$normalizedHotelLevel] ?? $normalizedHotelLevel;
    }

    private function enrichTrip(Trip $trip): Trip
    {
        $durationDays = $this->calculateDurationInDays($trip);
        $hotelLevel = $this->resolveTripHotelLevel($trip);
        $featuredHotel = $trip->hotels->first();

        $trip->setAttribute('duration_days', $durationDays);
        $trip->setAttribute('hotel_level', $hotelLevel);
        $trip->setAttribute('quality_badge', $this->resolveQualityBadge($hotelLevel));
        $trip->setAttribute('route_summary', $this->resolveRouteSummary($trip));
        $trip->setAttribute('featured_hotel_name', $featuredHotel?->name);
        $trip->setAttribute('featured_city_name', $featuredHotel?->city?->name);

        return $trip;
    }

    private function resolveRouteSummary(Trip $trip): string
    {
        $cities = $trip->hotels
            ->map(fn (Hotel $hotel) => $hotel->city?->name)
            ->filter()
            ->unique()
            ->values();

        if ($cities->count() <= 1) {
            return $cities->first() ?? 'Umrah Stay';
        }

        return $cities->join(' / ');
    }

    private function resolveQualityBadge(string $hotelLevel): string
    {
        return match ($hotelLevel) {
            'premium' => 'Premium Stay',
            'comfort' => 'Comfort Stay',
            'standard' => 'Standard Stay',
            default => 'Economy Stay',
        };
    }


    private function fixArray(array $data): array
    {
        $fixed = [];
        foreach ($data as $item) {
            $fixed[$item['id']] = [
                'number_of_nights' => $item['number'],
                'description' => $item['description'],
            ];
        }
        return $fixed;
    }


    /**
     * @throws TripException
     */
    private function checkNumberOfNightsConsistence(TripDTO $dto): void
    {
        $sumOfNights = array_sum(array_column($dto->hotels, 'number'));
        $diff = Carbon::make($dto->start_date)->diffInDays($dto->end_date);
        if($diff != $sumOfNights){
            throw TripException::numberOfNightNotConsistence($diff);
        }
    }


    public function create(TripDto $dto): Trip
    {
        return DB::transaction(function () use ($dto) {
            $this->checkNumberOfNightsConsistence($dto);
            $trip = Trip::create($dto->except('image', 'hotels')->toArray());
            $trip->createImage($dto->image);
            $trip->hotels()->attach($this->fixArray($dto->hotels));
            return $this->show($trip);
        });
    }


    public function update(Trip $trip, TripDto $dto): Trip
    {
        return DB::transaction(function () use ($dto, $trip){
//            if(Carbon::make($trip->start_date)->lt(Carbon::now()))
//                throw TripException::cannotUpdate();
            $this->checkNumberOfNightsConsistence($dto);
            $trip->update($dto->except('image', 'hotels')->toArray());
            $trip->updateImage($dto->image);
            $trip->hotels()->sync($this->fixArray($dto->hotels));
            return $this->show($trip);
        });
    }

    /**
     * @throws MediaException
     * @throws TripException
     */
    public function delete(Trip $trip): void
    {
        if(Carbon::make($trip->start_date)->lt(Carbon::now()))
            throw TripException::cannotDelete();
        $trip->deleteImage();
        $trip->delete();
    }

    public function show(Trip $trip): Trip
    {
        return $trip->load('hotels.city','reservations');
    }
}
