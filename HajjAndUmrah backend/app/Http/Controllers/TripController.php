<?php

namespace App\Http\Controllers;

use App\DTOs\Trip\FilterTripDTO;
use App\DTOs\TripDTO;
use App\Exceptions\AuthException;
use App\Factories\TripStrategyContext;
use App\Http\Requests\Trip\FilterTripRequest;
use App\Http\Requests\Trip\SmartUmrahPlannerRequest;
use App\Http\Requests\Trip\StoreTripRequest;
use App\Http\Requests\Trip\UpdateTripRequest;
use App\Http\Resources\Trip\UserIndexTripResource;
use App\Models\Trip;
use App\Services\Trip\SmartCrowdAdvisorService;
use App\Services\Trip\SmartUmrahPlannerService;
use Illuminate\Http\JsonResponse;

class TripController extends Controller
{
    private readonly TripStrategyContext $context;

    public function __construct()
    {
        try {
            $this->context = new TripStrategyContext(auth('sanctum')->authenticate());
        } catch (\Exception) {
            $this->context = new TripStrategyContext(null);
        }
    }

    /**
     * @throws AuthException
     */
    public function index(FilterTripRequest $request): JsonResponse
    {
        return $this->success(
            $this->context->getReadStrategies()->index(
                FilterTripDTO::from($request->validated())
            )
        );
    }

    /**
     * @throws AuthException
     */
    public function store(StoreTripRequest $request): JsonResponse
    {
        return $this->success(
            $this->context->getManageStrategies()->create(
                TripDTO::from($request->validated())
            ),
            'Trip created successfully'
        );
    }

    /**
     * @throws AuthException
     */
    public function show(Trip $trip): JsonResponse
    {
        return $this->success(
            $this->context->getReadStrategies()->show($trip)
        );
    }

    public function planner(
        SmartUmrahPlannerRequest $request,
        SmartUmrahPlannerService $plannerService
    ): JsonResponse {
        $validated = $request->validated();

        return $this->success(
            UserIndexTripResource::collection(
                $plannerService->recommend(
                    (float) $validated['budget'],
                    (int) $validated['days'],
                    $validated['hotel_level'],
                    $validated['preference'] ?? 'best_value',
                    $validated['city_preference'] ?? null,
                )
            ),
            'Recommended trips fetched successfully'
        );
    }

    public function crowdAdvisor(
        Trip $trip,
        SmartCrowdAdvisorService $crowdAdvisorService
    ): JsonResponse {
        return $this->success(
            $crowdAdvisorService->advise($trip),
            'Crowd advisory generated successfully'
        );
    }

    /**
     * @throws AuthException
     */
    public function update(UpdateTripRequest $request, Trip $trip): JsonResponse
    {
        return $this->success(
            $this->context->getManageStrategies()->update($trip, TripDto::from($request->validated())),
            'Trip updated successfully'
        );
    }

    /**
     * @throws AuthException
     */
    public function destroy(Trip $trip): JsonResponse
    {
        return $this->success(
            $this->context->getManageStrategies()->delete($trip),
            'Trip deleted successfully'
        );
    }
}
