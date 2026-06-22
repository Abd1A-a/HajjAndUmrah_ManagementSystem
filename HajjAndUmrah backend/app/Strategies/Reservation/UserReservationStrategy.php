<?php

namespace App\Strategies\Reservation;

use App\DTOs\Reservation\FilterReservationDTO;
use App\DTOs\Reservation\ReservationDTO;
use App\Enums\ReservationStatus;
use App\Exceptions\ReservationException;
use App\Http\Resources\Reservation\User\IndexReservationResource;
use App\Http\Resources\Reservation\User\ShowReservationResource;
use App\Models\Reservation;
use App\Repositories\ReservationRepository;
use App\Services\Notification\UserNotificationService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Schema;

class UserReservationStrategy
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly UserNotificationService $userNotificationService,
    )
    {

    }

    public function index(FilterReservationDTO $dto): AnonymousResourceCollection
    {
        $relations = [
            'trip' => [
                'image',
                'hotels'
            ],
            'canceledBy',
        ];

        if (Schema::hasTable('payments')) {
            $relations[] = 'latestPayment';
        }

        $dto->user_id = auth()->id();
        return IndexReservationResource::collection(
            $this->reservationRepository->index($dto)->load($relations)
        );
    }

    public function store(ReservationDTO $dto)
    {
        $relations = [
            'trip' => [
                'image',
                'hotels'
            ],
            'canceledBy',
        ];

        if (Schema::hasTable('payments')) {
            $relations[] = 'latestPayment';
        }

        $dto->user_id = auth()->id();
        $dto->status = ReservationStatus::PENDING;
        $reservation = $this->reservationRepository->store($dto);

        if (Schema::hasTable('user_notifications')) {
            $this->userNotificationService->reservationCreated($reservation);
        }

        return ShowReservationResource::make(
            $reservation->load($relations)
        );
    }

    public function show(int|Reservation $reservation)
    {
        $relations = [
            'trip' => [
                'image',
                'hotels'
            ],
            'canceledBy',
        ];

        if (Schema::hasTable('payments')) {
            $relations[] = 'latestPayment';
        }

        return ShowReservationResource::make(
            $this->reservationRepository->find($reservation)->load($relations)
        );
    }

    /**
     * @throws ReservationException
     */
    public function update(Reservation $reservation, ReservationDTO $dto)
    {
        $relations = [
            'trip' => [
                'image',
                'hotels'
            ],
            'canceledBy',
        ];

        if (Schema::hasTable('payments')) {
            $relations[] = 'latestPayment';
        }

        if ($reservation->status !== ReservationStatus::PENDING) {
            throw ReservationException::userCannotUpdate();
        }
        if ($dto->status) {
            $dto->canceled_by = auth()->id();
        }
        $updatedReservation = $this->reservationRepository->update($reservation, $dto);

        if (
            Schema::hasTable('user_notifications')
            && $dto->status === ReservationStatus::CANCELED
        ) {
            $this->userNotificationService->reservationCancelled($updatedReservation);
        }

        return ShowReservationResource::make(
            $updatedReservation->load($relations)
        );
    }
}
