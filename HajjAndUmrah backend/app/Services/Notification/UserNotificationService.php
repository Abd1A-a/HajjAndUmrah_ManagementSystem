<?php

namespace App\Services\Notification;

use App\Models\Payment;
use App\Models\Reservation;
use App\Models\User;
use App\Models\UserNotification;
use App\Repositories\UserNotificationRepository;
use Illuminate\Database\Eloquent\Collection;

class UserNotificationService
{
    public function __construct(
        private readonly UserNotificationRepository $userNotificationRepository = new UserNotificationRepository(),
    ) {
    }

    public function indexForUser(User $user): Collection
    {
        return $this->userNotificationRepository->indexForUser($user->id);
    }

    public function markAsRead(UserNotification $notification): UserNotification
    {
        return $this->userNotificationRepository->markAsRead($notification);
    }

    public function markAllAsRead(User $user): int
    {
        return $this->userNotificationRepository->markAllAsRead($user->id);
    }

    public function delete(UserNotification $notification): void
    {
        $this->userNotificationRepository->delete($notification);
    }

    public function deleteSelected(User $user, array $notificationIds): array
    {
        return $this->userNotificationRepository->deleteSelected($user->id, $notificationIds);
    }

    public function deleteAll(User $user): int
    {
        return $this->userNotificationRepository->deleteAll($user->id);
    }

    public function reservationCreated(Reservation $reservation): void
    {
        $reservation->loadMissing('trip');

        $this->create(
            userId: $reservation->user_id,
            type: 'reservation_created',
            title: 'Reservation Created',
            message: "Your reservation for {$reservation->trip->name} has been created and is waiting for confirmation.",
            relatedType: Reservation::class,
            relatedId: $reservation->id,
        );
    }

    public function reservationCancelled(Reservation $reservation): void
    {
        $reservation->loadMissing('trip');

        $this->create(
            userId: $reservation->user_id,
            type: 'reservation_cancelled',
            title: 'Reservation Cancelled',
            message: "Your reservation for {$reservation->trip->name} has been cancelled.",
            relatedType: Reservation::class,
            relatedId: $reservation->id,
        );
    }

    public function paymentSucceeded(Payment $payment): void
    {
        $payment->loadMissing('reservation.trip');

        $this->create(
            userId: $payment->user_id,
            type: 'payment_paid',
            title: 'Payment Successful',
            message: "Your payment for {$payment->reservation->trip->name} was completed successfully. Your reservation is now confirmed.",
            relatedType: Payment::class,
            relatedId: $payment->id,
        );
    }

    public function paymentStarted(Payment $payment): void
    {
        $payment->loadMissing('reservation.trip');
        $providerLabel = $payment->provider === 'paypal' ? 'PayPal' : 'payment';

        $this->create(
            userId: $payment->user_id,
            type: 'payment_started',
            title: 'Payment Started',
            message: "A {$providerLabel} payment session has been started for {$payment->reservation->trip->name}. Complete it to confirm your reservation.",
            relatedType: Payment::class,
            relatedId: $payment->id,
        );
    }

    public function paymentFailed(Payment $payment): void
    {
        $payment->loadMissing('reservation.trip');

        $this->create(
            userId: $payment->user_id,
            type: 'payment_failed',
            title: 'Payment Failed',
            message: "Your payment for {$payment->reservation->trip->name} failed. You can retry from your reservations page.",
            relatedType: Payment::class,
            relatedId: $payment->id,
        );
    }

    public function paymentCancelled(Payment $payment): void
    {
        $payment->loadMissing('reservation.trip');

        $this->create(
            userId: $payment->user_id,
            type: 'payment_cancelled',
            title: 'Payment Cancelled',
            message: "Your payment for {$payment->reservation->trip->name} was cancelled. You can start a new payment session any time.",
            relatedType: Payment::class,
            relatedId: $payment->id,
        );
    }

    private function create(
        int $userId,
        string $type,
        string $title,
        string $message,
        ?string $relatedType,
        ?int $relatedId,
    ): void {
        $this->userNotificationRepository->create([
            'user_id' => $userId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'related_type' => $relatedType,
            'related_id' => $relatedId,
        ]);
    }
}
