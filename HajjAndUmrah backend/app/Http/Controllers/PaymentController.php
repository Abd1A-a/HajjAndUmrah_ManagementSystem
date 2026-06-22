<?php

namespace App\Http\Controllers;

use App\Http\Requests\Payment\PayPalCallbackRequest;
use App\Http\Requests\Payment\ProcessPaymentRequest;
use App\Http\Requests\Payment\StorePaymentRequest;
use App\Http\Resources\Payment\PaymentResource;
use App\Models\Payment;
use App\Models\Reservation;
use App\Services\Payment\PaymentService;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Throwable;

class PaymentController extends Controller
{
    public function store(
        StorePaymentRequest $request,
        Reservation $reservation,
        PaymentService $paymentService
    ) {
        try {
            Gate::authorize('canPerform', $reservation);

            if (!Schema::hasTable('payments')) {
                return $this->failed(
                    'Payments feature is not ready yet. Please run the latest database migrations.',
                    503
                );
            }

            return $this->success(
                PaymentResource::make(
                    $paymentService->createSession(
                        $reservation,
                        $request->validated('provider')
                    )
                ),
                'Payment session created successfully'
            );
        } catch (ValidationException $exception) {
            return $this->failed($exception->errors(), 422);
        } catch (RuntimeException $exception) {
            report($exception);

            return $this->failed(
                $exception->getMessage(),
                500
            );
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed(
                'Unable to start payment session right now. Please try again later.',
                500
            );
        }
    }

    public function update(
        ProcessPaymentRequest $request,
        Payment $payment,
        PaymentService $paymentService
    ) {
        try {
            Gate::authorize('canPerform', $payment->reservation);

            if (!Schema::hasTable('payments')) {
                return $this->failed(
                    'Payments feature is not ready yet. Please run the latest database migrations.',
                    503
                );
            }

            return $this->success(
                PaymentResource::make(
                    $paymentService->processDemoPayment(
                        $payment,
                        $request->validated('outcome')
                    )
                ),
                'Payment processed successfully'
            );
        } catch (ValidationException $exception) {
            return $this->failed($exception->errors(), 422);
        } catch (RuntimeException $exception) {
            report($exception);

            return $this->failed(
                $exception->getMessage(),
                500
            );
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed(
                'Unable to process payment right now. Please try again later.',
                500
            );
        }
    }

    public function capture(
        PayPalCallbackRequest $request,
        Payment $payment,
        PaymentService $paymentService
    ) {
        try {
            Gate::authorize('canPerform', $payment->reservation);

            if (!Schema::hasTable('payments')) {
                return $this->failed(
                    'Payments feature is not ready yet. Please run the latest database migrations.',
                    503
                );
            }

            $capturedPayment = $paymentService->capturePayPalPayment(
                $payment,
                $request->validated('order_token')
            );

            return $this->success(
                PaymentResource::make($capturedPayment),
                $capturedPayment->status->value === 'paid'
                    ? 'PayPal payment captured successfully'
                    : 'PayPal payment could not be completed'
            );
        } catch (ValidationException $exception) {
            return $this->failed($exception->errors(), 422);
        } catch (RuntimeException $exception) {
            report($exception);

            return $this->failed(
                $exception->getMessage(),
                500
            );
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed(
                'Unable to confirm PayPal payment right now. Please try again later.',
                500
            );
        }
    }

    public function cancel(
        PayPalCallbackRequest $request,
        Payment $payment,
        PaymentService $paymentService
    ) {
        try {
            Gate::authorize('canPerform', $payment->reservation);

            if (!Schema::hasTable('payments')) {
                return $this->failed(
                    'Payments feature is not ready yet. Please run the latest database migrations.',
                    503
                );
            }

            $cancelledPayment = $paymentService->cancelPayPalPayment(
                $payment,
                $request->validated('order_token')
            );

            return $this->success(
                PaymentResource::make($cancelledPayment),
                $cancelledPayment->status->value === 'cancelled'
                    ? 'PayPal payment cancelled successfully'
                    : 'PayPal payment status returned successfully'
            );
        } catch (ValidationException $exception) {
            return $this->failed($exception->errors(), 422);
        } catch (RuntimeException $exception) {
            report($exception);

            return $this->failed(
                $exception->getMessage(),
                500
            );
        } catch (Throwable $exception) {
            report($exception);

            return $this->failed(
                'Unable to cancel PayPal payment right now. Please try again later.',
                500
            );
        }
    }
}
