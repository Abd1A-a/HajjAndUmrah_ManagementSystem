<?php

namespace App\Http\Controllers;

use App\Http\Requests\Review\StoreReviewRequest;
use App\Http\Resources\Review\ReviewResource;
use App\Models\Hotel;
use App\Models\Review;
use App\Models\Trip;
use App\Models\User;
use App\Services\Review\ReviewService;
use Illuminate\Http\JsonResponse;

class ReviewController extends Controller
{
    public function indexByTrip(Trip $trip, ReviewService $reviewService): JsonResponse
    {
        return $this->success(
            $reviewService->getTripSummary($trip, $this->resolveViewer()),
            'Trip reviews fetched successfully'
        );
    }

    public function indexByHotel(Hotel $hotel, ReviewService $reviewService): JsonResponse
    {
        return $this->success(
            $reviewService->getHotelSummary($hotel, $this->resolveViewer()),
            'Hotel reviews fetched successfully'
        );
    }

    public function store(StoreReviewRequest $request, ReviewService $reviewService): JsonResponse
    {
        return $this->success(
            ReviewResource::make(
                $reviewService->create($request->user(), $request->validated())
            ),
            'Review created successfully',
            201
        );
    }

    public function destroy(Review $review, ReviewService $reviewService): JsonResponse
    {
        $reviewService->delete(request()->user(), $review);

        return $this->successMessage('Review deleted successfully');
    }

    private function resolveViewer(): ?User
    {
        try {
            return auth('sanctum')->authenticate();
        } catch (\Throwable) {
            return null;
        }
    }
}
