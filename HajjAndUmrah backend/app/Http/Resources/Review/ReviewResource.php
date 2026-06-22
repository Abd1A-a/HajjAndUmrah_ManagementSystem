<?php

namespace App\Http\Resources\Review;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'user_name' => $this->user?->name,
            'trip_id' => $this->trip_id,
            'hotel_id' => $this->hotel_id,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'created_at' => $this->created_at?->toIso8601String(),
            'is_own_review' => (bool) ($this->is_own_review ?? false),
            'verified_booking' => (bool) ($this->verified_booking ?? false),
        ];
    }
}
