<?php

namespace App\Http\Resources\Notification;

use App\Models\Payment;
use App\Models\Reservation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserNotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $reservationId = null;
        $paymentId = null;

        if ($this->related_type === Reservation::class) {
            $reservationId = $this->related_id;
        }

        if ($this->related_type === Payment::class) {
            $paymentId = $this->related_id;
            $reservationId = $this->related?->reservation_id;
        }

        return [
            'id' => $this->id,
            'type' => $this->type,
            'target_type' => $reservationId ? 'reservation' : null,
            'title' => $this->title,
            'message' => $this->message,
            'related_type' => $this->related_type,
            'related_id' => $this->related_id,
            'reservation_id' => $reservationId,
            'payment_id' => $paymentId,
            'is_read' => $this->is_read,
            'read_at' => $this->read_at?->toDateTimeString(),
            'created_at' => $this->created_at?->toDateTimeString(),
        ];
    }
}
