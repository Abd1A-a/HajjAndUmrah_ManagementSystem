<?php

namespace App\Services\Payment;

use App\Enums\PaymentStatus;
use App\Enums\ReservationStatus;
use App\Models\Payment;
use App\Models\Reservation;
use App\Repositories\PaymentRepository;
use App\Services\Notification\UserNotificationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class PaymentService
{
    public function __construct(
        private readonly PaymentRepository $paymentRepository = new PaymentRepository(),
        private readonly UserNotificationService $userNotificationService = new UserNotificationService(),
        private readonly PayPalSandboxService $payPalSandboxService = new PayPalSandboxService(),
    ) {
    }

    public function createSession(Reservation $reservation, string $provider): Payment
    {
        if ($provider === 'paypal' && $this->payPalSandboxService->isConfigured()) {
            return $this->createPayPalSession($reservation);
        }

        $demoPayment = $this->createDemoSession($reservation, 'demo');
        $demoPayment->setAttribute('checkout_mode', 'demo');

        return $demoPayment;
    }

    public function createDemoSession(Reservation $reservation, string $provider): Payment
    {
        $reservation->loadMissing('trip', 'latestPayment');
        $this->assertReservationCanBePaid($reservation);

        if ($reservation->latestPayment?->status === PaymentStatus::PENDING) {
            $pendingPayment = $reservation->latestPayment;
            $pendingPayment->setAttribute('checkout_mode', 'demo');

            return $pendingPayment;
        }

        $amount = $this->resolveAmount($reservation);

        $payment = $this->paymentRepository->store([
            'reservation_id' => $reservation->id,
            'user_id' => $reservation->user_id,
            'amount' => $amount,
            'provider' => $provider,
            'reference' => 'DEMO-' . strtoupper(Str::random(10)),
            'status' => PaymentStatus::PENDING,
        ]);

        if (Schema::hasTable('user_notifications')) {
            $this->userNotificationService->paymentStarted($payment);
        }

        $payment->setAttribute('checkout_mode', 'demo');

        return $payment;
    }

    public function processDemoPayment(Payment $payment, string $outcome): Payment
    {
        $payment->loadMissing('reservation.latestPayment');

        if ($payment->provider !== 'demo') {
            throw ValidationException::withMessages([
                'payment' => ['Only demo fallback payments can be processed manually.'],
            ]);
        }

        if ($payment->status !== PaymentStatus::PENDING) {
            throw ValidationException::withMessages([
                'payment' => ['Only pending payments can be processed.'],
            ]);
        }

        return DB::transaction(function () use ($payment, $outcome) {
            $paymentData = [
                'failure_message' => null,
                'paid_at' => null,
            ];

            $reservationStatus = ReservationStatus::PENDING;

            switch ($outcome) {
                case PaymentStatus::PAID->value:
                    $paymentData['status'] = PaymentStatus::PAID;
                    $paymentData['paid_at'] = now();
                    $reservationStatus = ReservationStatus::CONFIRMED;
                    break;

                case PaymentStatus::FAILED->value:
                    $paymentData['status'] = PaymentStatus::FAILED;
                    $paymentData['failure_message'] = 'Demo payment was marked as failed.';
                    break;

                case PaymentStatus::CANCELLED->value:
                    $paymentData['status'] = PaymentStatus::CANCELLED;
                    $paymentData['failure_message'] = 'Demo payment was cancelled by the user.';
                    break;

                default:
                    throw ValidationException::withMessages([
                        'outcome' => ['Invalid payment outcome.'],
                    ]);
            }

            $updatedPayment = $this->paymentRepository->update($payment, $paymentData);

            $payment->reservation->update([
                'status' => $reservationStatus,
            ]);

            if (Schema::hasTable('user_notifications')) {
                match ($updatedPayment->status) {
                    PaymentStatus::PAID => $this->userNotificationService->paymentSucceeded($updatedPayment),
                    PaymentStatus::FAILED => $this->userNotificationService->paymentFailed($updatedPayment),
                    PaymentStatus::CANCELLED => $this->userNotificationService->paymentCancelled($updatedPayment),
                    default => null,
                };
            }

            return $updatedPayment->load('reservation');
        });
    }

    public function capturePayPalPayment(Payment $payment, string $orderToken): Payment
    {
        $payment->loadMissing('reservation.trip');

        if ($payment->provider !== 'paypal') {
            throw ValidationException::withMessages([
                'payment' => ['This payment is not managed by PayPal Sandbox.'],
            ]);
        }

        if ($payment->reference !== $orderToken) {
            throw ValidationException::withMessages([
                'payment' => ['The PayPal order token does not match this payment session.'],
            ]);
        }

        if ($payment->status === PaymentStatus::PAID) {
            return $payment->load('reservation.trip');
        }

        if ($payment->status === PaymentStatus::CANCELLED) {
            return $payment->load('reservation.trip');
        }

        try {
            $captureResponse = $this->payPalSandboxService->captureOrder($orderToken);
        } catch (RuntimeException $exception) {
            return $this->markPayPalPaymentAsFailed(
                $payment,
                'PayPal Sandbox capture could not be completed.'
            );
        }

        $captureStatus = strtoupper((string) ($captureResponse['status'] ?? ''));

        if ($captureStatus !== 'COMPLETED') {
            return $this->markPayPalPaymentAsFailed(
                $payment,
                'PayPal Sandbox did not return a completed payment status.'
            );
        }

        return DB::transaction(function () use ($payment) {
            $updatedPayment = $this->paymentRepository->update($payment, [
                'status' => PaymentStatus::PAID,
                'paid_at' => now(),
                'failure_message' => null,
            ]);

            $payment->reservation->update([
                'status' => ReservationStatus::CONFIRMED,
            ]);

            if (Schema::hasTable('user_notifications')) {
                $this->userNotificationService->paymentSucceeded($updatedPayment);
            }

            $updatedPayment->setAttribute('checkout_mode', 'paypal');

            return $updatedPayment->load('reservation.trip');
        });
    }

    public function cancelPayPalPayment(Payment $payment, string $orderToken): Payment
    {
        $payment->loadMissing('reservation.trip');

        if ($payment->provider !== 'paypal') {
            throw ValidationException::withMessages([
                'payment' => ['This payment is not managed by PayPal Sandbox.'],
            ]);
        }

        if ($payment->reference !== $orderToken) {
            throw ValidationException::withMessages([
                'payment' => ['The PayPal order token does not match this payment session.'],
            ]);
        }

        if ($payment->status === PaymentStatus::PAID || $payment->status === PaymentStatus::CANCELLED) {
            $payment->setAttribute('checkout_mode', 'paypal');

            return $payment->load('reservation.trip');
        }

        return DB::transaction(function () use ($payment) {
            $updatedPayment = $this->paymentRepository->update($payment, [
                'status' => PaymentStatus::CANCELLED,
                'paid_at' => null,
                'failure_message' => 'The PayPal Sandbox checkout was cancelled by the user.',
            ]);

            $payment->reservation->update([
                'status' => ReservationStatus::PENDING,
            ]);

            if (Schema::hasTable('user_notifications')) {
                $this->userNotificationService->paymentCancelled($updatedPayment);
            }

            $updatedPayment->setAttribute('checkout_mode', 'paypal');

            return $updatedPayment->load('reservation.trip');
        });
    }

    private function createPayPalSession(Reservation $reservation): Payment
    {
        $reservation->loadMissing('trip', 'latestPayment');
        $this->assertReservationCanBePaid($reservation);

        $amount = $this->resolveAmount($reservation);

        $payment = $reservation->latestPayment?->status === PaymentStatus::PENDING
            ? $this->paymentRepository->update($reservation->latestPayment, [
                'amount' => $amount,
                'provider' => 'paypal',
                'status' => PaymentStatus::PENDING,
                'paid_at' => null,
                'failure_message' => null,
            ])
            : $this->paymentRepository->store([
                'reservation_id' => $reservation->id,
                'user_id' => $reservation->user_id,
                'amount' => $amount,
                'provider' => 'paypal',
                'reference' => 'PAYPAL-' . strtoupper(Str::random(12)),
                'status' => PaymentStatus::PENDING,
            ]);

        $orderData = $this->payPalSandboxService->createOrder($payment, $reservation);

        $payment = $this->paymentRepository->update($payment, [
            'reference' => $orderData['order_id'],
            'provider' => 'paypal',
            'status' => PaymentStatus::PENDING,
            'paid_at' => null,
            'failure_message' => null,
        ]);

        if (Schema::hasTable('user_notifications')) {
            $this->userNotificationService->paymentStarted($payment);
        }

        $payment->setAttribute('approval_url', $orderData['approval_url']);
        $payment->setAttribute('checkout_mode', 'paypal');

        return $payment;
    }

    private function assertReservationCanBePaid(Reservation $reservation): void
    {
        if ($reservation->status === ReservationStatus::CANCELED) {
            throw ValidationException::withMessages([
                'reservation' => ['Cancelled reservations cannot be paid.'],
            ]);
        }

        if (
            $reservation->status === ReservationStatus::CONFIRMED
            && $reservation->latestPayment?->status === PaymentStatus::PAID
        ) {
            throw ValidationException::withMessages([
                'reservation' => ['This reservation has already been paid.'],
            ]);
        }
    }

    private function resolveAmount(Reservation $reservation): float
    {
        return round($reservation->number_of_tickets * (float) $reservation->trip->price, 2);
    }

    private function markPayPalPaymentAsFailed(Payment $payment, string $failureMessage): Payment
    {
        return DB::transaction(function () use ($payment, $failureMessage) {
            $updatedPayment = $this->paymentRepository->update($payment, [
                'status' => PaymentStatus::FAILED,
                'paid_at' => null,
                'failure_message' => $failureMessage,
            ]);

            $payment->reservation->update([
                'status' => ReservationStatus::PENDING,
            ]);

            if (Schema::hasTable('user_notifications')) {
                $this->userNotificationService->paymentFailed($updatedPayment);
            }

            $updatedPayment->setAttribute('checkout_mode', 'paypal');

            return $updatedPayment->load('reservation.trip');
        });
    }
}
