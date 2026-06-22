<?php

namespace App\Http\Resources\Trip;

use App\Helpers\GeneralHelpers;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class IndexHotelTripResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this['id'],
            'name' => $this['name'],
            'image' => GeneralHelpers::getImageUrl($this['base_image'] ?? null),
            'city_id' => $this['city']?->id,
            'city_name' => $this['city']?->name,
            'number_of_nights' => $this['pivot']['number_of_nights'],
            'description' => $this['pivot']['description'],
        ];
    }
}
