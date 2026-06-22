<?php

namespace App\Services\Payment;

use App\Enums\PaymentStatus;
use App\Models\Payment;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class PaymentDashboardService
{
    private const MAX_REASONABLE_AMOUNT = 25000;

    public function summary(): array
    {
        $payments = Payment::query()
            ->with([
                'user:id,name',
                'reservation:id,trip_id,number_of_tickets',
                'reservation.trip:id,name,price',
            ])
            ->latest()
            ->get();

        $paymentsWithDashboardAmounts = $payments->map(function (Payment $payment) {
            $payment->setAttribute(
                'dashboard_amount',
                $this->resolveDashboardAmount($payment)
            );

            return $payment;
        });

        $totalPayments = $paymentsWithDashboardAmounts->count();
        $totalPaid = $paymentsWithDashboardAmounts->where('status', PaymentStatus::PAID)->count();
        $totalPending = $paymentsWithDashboardAmounts->where('status', PaymentStatus::PENDING)->count();
        $totalFailed = $paymentsWithDashboardAmounts->where('status', PaymentStatus::FAILED)->count();
        $totalCancelled = $paymentsWithDashboardAmounts->where('status', PaymentStatus::CANCELLED)->count();
        $totalRevenue = round(
            (float) $paymentsWithDashboardAmounts
                ->where('status', PaymentStatus::PAID)
                ->sum('dashboard_amount'),
            2
        );

        $recentTransactions = $paymentsWithDashboardAmounts
            ->take(12)
            ->map(function (Payment $payment) {
                return [
                    'payment_id' => $payment->id,
                    'reservation_id' => $payment->reservation_id,
                    'user_name' => $payment->user?->name ?? 'Unknown user',
                    'trip_name' => $payment->reservation?->trip?->name ?? 'Unknown package',
                    'amount' => (float) ($payment->dashboard_amount ?? $payment->amount),
                    'status' => $payment->status->value,
                    'provider' => $payment->provider,
                    'created_at' => $payment->created_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        $statusDistribution = [
            PaymentStatus::PAID->value => $totalPaid,
            PaymentStatus::PENDING->value => $totalPending,
            PaymentStatus::FAILED->value => $totalFailed,
            PaymentStatus::CANCELLED->value => $totalCancelled,
        ];

        [$monthlyRevenue, $monthlyRevenueNote, $monthlyRevenueIsSimulated] = $this->buildMonthlyRevenue(
            $paymentsWithDashboardAmounts
        );

        $trends = $this->buildTrends($paymentsWithDashboardAmounts);

        return [
            'total_payments' => $totalPayments,
            'total_paid' => $totalPaid,
            'total_pending' => $totalPending,
            'total_failed' => $totalFailed,
            'total_cancelled' => $totalCancelled,
            'total_revenue' => $totalRevenue,
            'status_distribution' => $statusDistribution,
            'monthly_revenue' => $monthlyRevenue,
            'monthly_revenue_note' => $monthlyRevenueNote,
            'monthly_revenue_is_simulated' => $monthlyRevenueIsSimulated,
            'trends' => $trends,
            'recent_transactions' => $recentTransactions,
        ];
    }

    private function buildMonthlyRevenue(Collection $payments): array
    {
        $paidPayments = $payments
            ->where('status', PaymentStatus::PAID)
            ->filter(fn (Payment $payment) => $payment->created_at !== null);

        $monthlyTotals = $paidPayments
            ->groupBy(fn (Payment $payment) => (int) $payment->created_at->format('n'))
            ->map(fn (Collection $monthPayments) => round((float) $monthPayments->sum('dashboard_amount'), 2));

        $months = collect(range(1, 12))->map(function (int $month) use ($monthlyTotals) {
            return [
                'month' => Carbon::create(null, $month)->format('M'),
                'revenue' => (float) ($monthlyTotals[$month] ?? 0),
            ];
        })->values();

        $activeMonths = $months->filter(fn (array $month) => $month['revenue'] > 0)->count();

        if ($paidPayments->isEmpty()) {
            return [
                $months->all(),
                'No sufficient data yet',
                false,
            ];
        }

        if ($activeMonths >= 2) {
            return [
                $months->all(),
                null,
                false,
            ];
        }

        return [
            $this->simulateMonthlyRevenueDistribution(
                totalRevenue: (float) $paidPayments->sum('dashboard_amount'),
                anchorMonth: (int) optional($paidPayments->first()?->created_at)->format('n') ?: (int) now()->format('n'),
            ),
            'Revenue trend is simulated for presentation because only limited month-by-month history is available.',
            true,
        ];
    }

    private function simulateMonthlyRevenueDistribution(float $totalRevenue, int $anchorMonth): array
    {
        $weights = [0.17, 0.23, 0.27, 0.33];
        $simulated = collect(range(1, 12))->map(function (int $month) {
            return [
                'month' => Carbon::create(null, $month)->format('M'),
                'revenue' => 0.0,
            ];
        })->all();

        $monthIndexes = [
            (($anchorMonth - 3 + 11) % 12) + 1,
            (($anchorMonth - 2 + 11) % 12) + 1,
            (($anchorMonth - 1 + 11) % 12) + 1,
            $anchorMonth,
        ];

        $allocated = 0.0;

        foreach ($monthIndexes as $index => $monthNumber) {
            $isLast = $index === array_key_last($monthIndexes);
            $revenue = $isLast
                ? round($totalRevenue - $allocated, 2)
                : round($totalRevenue * $weights[$index], 2);

            $allocated += $revenue;

            $simulated[$monthNumber - 1]['revenue'] = $revenue;
        }

        return $simulated;
    }

    private function buildTrends(Collection $payments): array
    {
        $thisMonthStart = now()->startOfMonth();
        $lastMonthStart = now()->copy()->subMonthNoOverflow()->startOfMonth();
        $lastMonthEnd = now()->copy()->subMonthNoOverflow()->endOfMonth();

        $thisMonthPayments = $payments->filter(
            fn (Payment $payment) => $payment->created_at && $payment->created_at->gte($thisMonthStart)
        );

        $lastMonthPayments = $payments->filter(
            fn (Payment $payment) => $payment->created_at
                && $payment->created_at->between($lastMonthStart, $lastMonthEnd)
        );

        return [
            'total_revenue' => $this->buildTrendPayload(
                current: (float) $thisMonthPayments->where('status', PaymentStatus::PAID)->sum('dashboard_amount'),
                previous: (float) $lastMonthPayments->where('status', PaymentStatus::PAID)->sum('dashboard_amount'),
            ),
            'total_payments' => $this->buildTrendPayload(
                current: $thisMonthPayments->count(),
                previous: $lastMonthPayments->count(),
            ),
            'total_paid' => $this->buildTrendPayload(
                current: $thisMonthPayments->where('status', PaymentStatus::PAID)->count(),
                previous: $lastMonthPayments->where('status', PaymentStatus::PAID)->count(),
            ),
            'total_pending' => $this->buildTrendPayload(
                current: $thisMonthPayments->where('status', PaymentStatus::PENDING)->count(),
                previous: $lastMonthPayments->where('status', PaymentStatus::PENDING)->count(),
            ),
            'total_failed' => $this->buildTrendPayload(
                current: $thisMonthPayments->where('status', PaymentStatus::FAILED)->count(),
                previous: $lastMonthPayments->where('status', PaymentStatus::FAILED)->count(),
            ),
        ];
    }

    private function buildTrendPayload(float|int $current, float|int $previous): array
    {
        if ($previous == 0.0) {
            $percentage = $current > 0 ? 100 : 0;
        } else {
            $percentage = round((($current - $previous) / $previous) * 100, 1);
        }

        $direction = $percentage > 0
            ? 'up'
            : ($percentage < 0 ? 'down' : 'flat');

        return [
            'current' => $current,
            'previous' => $previous,
            'percentage' => abs($percentage),
            'direction' => $direction,
        ];
    }

    private function resolveDashboardAmount(Payment $payment): float
    {
        $actualAmount = round((float) $payment->amount, 2);
        $expectedAmount = $this->resolveExpectedReservationAmount($payment);

        if ($expectedAmount !== null) {
            if ($actualAmount <= 0 || $actualAmount > self::MAX_REASONABLE_AMOUNT) {
                return $expectedAmount;
            }

            if (abs($actualAmount - $expectedAmount) > 0.01) {
                return $expectedAmount;
            }

            return $actualAmount;
        }

        if ($actualAmount <= 0) {
            return 0.0;
        }

        return min($actualAmount, self::MAX_REASONABLE_AMOUNT);
    }

    private function resolveExpectedReservationAmount(Payment $payment): ?float
    {
        $tripPrice = (float) ($payment->reservation?->trip?->price ?? 0);
        $tickets = (int) ($payment->reservation?->number_of_tickets ?? 0);

        if ($tripPrice <= 0 || $tickets <= 0) {
            return null;
        }

        return round($tripPrice * $tickets, 2);
    }
}
