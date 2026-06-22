<?php

namespace App\Http\Controllers;

use App\Services\Payment\PaymentDashboardService;
use Illuminate\Http\JsonResponse;
use Throwable;

class AdminPaymentDashboardController extends Controller
{
    public function __invoke(PaymentDashboardService $paymentDashboardService): JsonResponse
    {
        try {
            return $this->success(
                $paymentDashboardService->summary(),
                'Payment dashboard fetched successfully'
            );
        } catch (Throwable $throwable) {
            report($throwable);

            return $this->failed('Unable to load payment dashboard at the moment.', 500);
        }
    }
}
