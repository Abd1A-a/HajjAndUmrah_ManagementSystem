<?php

namespace App\Http\Resources\Payment;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reservation_id' => $this->reservation_id,
            'amount' => (float) $this->amount,
            'provider' => $this->provider,
            'reference' => $this->reference,
            'status' => $this->status,
            'paid_at' => $this->paid_at?->toDateTimeString(),
            'failure_message' => $this->failure_message,
            'created_at' => $this->created_at?->toDateTimeString(),
            'updated_at' => $this->updated_at?->toDateTimeString(),
            'checkout_mode' => $this['checkout_mode'] ?? null,
            'approval_url' => $this['approval_url'] ?? null,
            'reservation' => $this->whenLoaded('reservation', function () {
                return [
                    'id' => $this->reservation->id,
                    'status' => $this->reservation->status,
                    'number_of_tickets' => $this->reservation->number_of_tickets,
                    'trip' => $this->when(
                        $this->reservation->relationLoaded('trip') && $this->reservation->trip,
                        function () {
                        return [
                            'id' => $this->reservation->trip->id,
                            'name' => $this->reservation->trip->name,
                            'price' => (float) $this->reservation->trip->price,
                            'start_date' => $this->reservation->trip->start_date,
                            'end_date' => $this->reservation->trip->end_date,
                        ];
                    }),
                ];
            }),
        ];
    }
}
