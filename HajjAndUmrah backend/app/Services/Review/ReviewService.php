<?php

namespace App\Services\Review;

use App\Http\Resources\Review\ReviewResource;
use App\Models\Hotel;
use App\Models\Review;
use App\Models\Trip;
use App\Models\User;
use App\Repositories\ReviewRepository;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Validation\ValidationException;

class ReviewService
{
    public function __construct(
        private readonly ReviewRepository $reviewRepository = new ReviewRepository(),
    ) {
    }

    public function getTripSummary(Trip $trip, ?User $viewer = null): array
    {
        $reviews = $this->reviewRepository->getTripReviews($trip->id);
        $verifiedReviewerIds = $this->reviewRepository->getVerifiedTripReviewerIds($trip->id);

        return $this->buildSummary(
            reviews: $reviews,
            viewer: $viewer,
            hasReviewed: $viewer ? (bool) $this->reviewRepository->findTripReviewForUser($viewer->id, $trip->id) : false,
            canReview: $viewer ? $this->reviewRepository->userHasEligibleTripReservation($viewer->id, $trip->id) : false,
            unavailableMessage: 'You can review this package after creating a reservation for it.',
            verifiedReviewerIds: $verifiedReviewerIds,
        );
    }

    public function getHotelSummary(Hotel $hotel, ?User $viewer = null): array
    {
        $reviews = $this->reviewRepository->getHotelReviews($hotel->id);
        $verifiedReviewerIds = $this->reviewRepository->getVerifiedHotelReviewerIds($hotel->id);

        return $this->buildSummary(
            reviews: $reviews,
            viewer: $viewer,
            hasReviewed: $viewer ? (bool) $this->reviewRepository->findHotelReviewForUser($viewer->id, $hotel->id) : false,
            canReview: $viewer ? $this->reviewRepository->userHasEligibleHotelReservation($viewer->id, $hotel->id) : false,
            unavailableMessage: 'You can review this hotel after reserving a package that includes it.',
            verifiedReviewerIds: $verifiedReviewerIds,
        );
    }

    public function create(User $user, array $payload): Review
    {
        if (!empty($payload['trip_id'])) {
            return $this->createTripReview($user, Trip::query()->findOrFail($payload['trip_id']), $payload);
        }

        return $this->createHotelReview($user, Hotel::query()->findOrFail($payload['hotel_id']), $payload);
    }

    public function delete(User $user, Review $review): void
    {
        if ($review->user_id !== $user->id) {
            throw new AuthorizationException('You can only delete your own review.');
        }

        $this->reviewRepository->delete($review);
    }

    private function createTripReview(User $user, Trip $trip, array $payload): Review
    {
        if ($this->reviewRepository->findTripReviewForUser($user->id, $trip->id)) {
            throw ValidationException::withMessages([
                'trip_id' => ['You have already reviewed this package.'],
            ]);
        }

        if (!$this->reviewRepository->userHasEligibleTripReservation($user->id, $trip->id)) {
            throw ValidationException::withMessages([
                'trip_id' => ['You can review this package only after booking it.'],
            ]);
        }

        return $this->reviewRepository->create([
            'user_id' => $user->id,
            'trip_id' => $trip->id,
            'hotel_id' => null,
            'rating' => $payload['rating'],
            'comment' => trim($payload['comment']),
        ])->load('user');
    }

    private function createHotelReview(User $user, Hotel $hotel, array $payload): Review
    {
        if ($this->reviewRepository->findHotelReviewForUser($user->id, $hotel->id)) {
            throw ValidationException::withMessages([
                'hotel_id' => ['You have already reviewed this hotel.'],
            ]);
        }

        if (!$this->reviewRepository->userHasEligibleHotelReservation($user->id, $hotel->id)) {
            throw ValidationException::withMessages([
                'hotel_id' => ['You can review this hotel only after booking a package that includes it.'],
            ]);
        }

        return $this->reviewRepository->create([
            'user_id' => $user->id,
            'trip_id' => null,
            'hotel_id' => $hotel->id,
            'rating' => $payload['rating'],
            'comment' => trim($payload['comment']),
        ])->load('user');
    }

    private function buildSummary(
        $reviews,
        ?User $viewer,
        bool $hasReviewed,
        bool $canReview,
        string $unavailableMessage,
        array $verifiedReviewerIds,
    ): array {
        if ($viewer) {
            $reviews->each(function (Review $review) use ($viewer) {
                $review->setAttribute('is_own_review', $review->user_id === $viewer->id);
            });
        }

        $verifiedReviewerLookup = array_fill_keys($verifiedReviewerIds, true);

        $reviews->each(function (Review $review) use ($verifiedReviewerLookup) {
            $review->setAttribute('verified_booking', isset($verifiedReviewerLookup[$review->user_id]));
        });

        return [
            'average_rating' => $reviews->isEmpty()
                ? null
                : round((float) $reviews->avg('rating'), 1),
            'reviews_count' => $reviews->count(),
            'rating_distribution' => $this->buildRatingDistribution($reviews),
            'can_review' => $viewer ? ($canReview && !$hasReviewed) : false,
            'has_reviewed' => $hasReviewed,
            'eligibility_message' => $this->resolveEligibilityMessage($viewer, $canReview, $hasReviewed, $unavailableMessage),
            'reviews' => ReviewResource::collection($reviews)->resolve(),
        ];
    }

    private function resolveEligibilityMessage(
        ?User $viewer,
        bool $canReview,
        bool $hasReviewed,
        string $unavailableMessage,
    ): ?string {
        if (!$viewer) {
            return 'Log in to share your experience after completing a reservation.';
        }

        if ($hasReviewed) {
            return 'You already shared your review for this stay.';
        }

        if (!$canReview) {
            return $unavailableMessage;
        }

        return null;
    }

    private function buildRatingDistribution($reviews): array
    {
        $distribution = [
            5 => 0,
            4 => 0,
            3 => 0,
            2 => 0,
            1 => 0,
        ];

        foreach ($reviews as $review) {
            $rating = (int) $review->rating;
            if (isset($distribution[$rating])) {
                $distribution[$rating]++;
            }
        }

        return $distribution;
    }
}
