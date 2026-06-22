<?php

namespace App\Repositories;

use App\Enums\ReservationStatus;
use App\Models\Hotel;
use App\Models\Reservation;
use App\Models\Review;
use App\Models\Trip;
use Illuminate\Database\Eloquent\Collection;

class ReviewRepository
{
    public function getTripReviews(int $tripId): Collection
    {
        return Review::query()
            ->where('trip_id', $tripId)
            ->whereNull('hotel_id')
            ->with('user')
            ->latest()
            ->get();
    }

    public function getHotelReviews(int $hotelId): Collection
    {
        return Review::query()
            ->where('hotel_id', $hotelId)
            ->whereNull('trip_id')
            ->with('user')
            ->latest()
            ->get();
    }

    public function findTripReviewForUser(int $userId, int $tripId): ?Review
    {
        return Review::query()
            ->where('user_id', $userId)
            ->where('trip_id', $tripId)
            ->whereNull('hotel_id')
            ->first();
    }

    public function findHotelReviewForUser(int $userId, int $hotelId): ?Review
    {
        return Review::query()
            ->where('user_id', $userId)
            ->where('hotel_id', $hotelId)
            ->whereNull('trip_id')
            ->first();
    }

    public function userHasEligibleTripReservation(int $userId, int $tripId): bool
    {
        return Reservation::query()
            ->where('user_id', $userId)
            ->where('trip_id', $tripId)
            ->where('status', '!=', ReservationStatus::CANCELED->value)
            ->exists();
    }

    public function userHasEligibleHotelReservation(int $userId, int $hotelId): bool
    {
        return Reservation::query()
            ->where('user_id', $userId)
            ->where('status', '!=', ReservationStatus::CANCELED->value)
            ->whereHas('trip.hotels', function ($query) use ($hotelId) {
                $query->where('hotels.id', $hotelId);
            })
            ->exists();
    }

    public function getVerifiedTripReviewerIds(int $tripId): array
    {
        return Reservation::query()
            ->where('trip_id', $tripId)
            ->where('status', '!=', ReservationStatus::CANCELED->value)
            ->distinct()
            ->pluck('user_id')
            ->map(fn ($userId) => (int) $userId)
            ->all();
    }

    public function getVerifiedHotelReviewerIds(int $hotelId): array
    {
        return Reservation::query()
            ->where('status', '!=', ReservationStatus::CANCELED->value)
            ->whereHas('trip.hotels', function ($query) use ($hotelId) {
                $query->where('hotels.id', $hotelId);
            })
            ->distinct()
            ->pluck('user_id')
            ->map(fn ($userId) => (int) $userId)
            ->all();
    }

    public function create(array $data): Review
    {
        return Review::query()->create($data);
    }

    public function delete(Review $review): void
    {
        $review->delete();
    }
}
