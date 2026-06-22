<?php

namespace App\Repositories;

use App\Models\Payment;

class PaymentRepository
{
    public function store(array $data): Payment
    {
        return Payment::query()->create($data);
    }

    public function update(Payment $payment, array $data): Payment
    {
        $payment->update($data);

        return $payment->refresh();
    }
}
