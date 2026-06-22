<?php

namespace App\Http\Resources\Trip;

use App\Http\Resources\Image\ImageResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserIndexTripResource extends JsonResource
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
            'description' => $this['description'],
            'start_date' => $this['start_date'],
            'end_date' => $this['end_date'],
            'price' => $this['price'],
            'image' => ImageResource::make($this['image']),
            'hotels' => IndexHotelTripResource::collection($this['hotels']),
            'average_rating' => isset($this['reviews_avg_rating']) && $this['reviews_avg_rating'] !== null
                ? round((float) $this['reviews_avg_rating'], 1)
                : null,
            'reviews_count' => (int) ($this['reviews_count'] ?? 0),
            'duration_days' => $this['duration_days'] ?? $this['recommended_duration_days'] ?? null,
            'hotel_level' => $this['hotel_level'] ?? $this['recommended_hotel_level'] ?? null,
            'quality_badge' => $this['quality_badge'] ?? null,
            'route_summary' => $this['route_summary'] ?? null,
            'featured_hotel_name' => $this['featured_hotel_name'] ?? null,
            'featured_city_name' => $this['featured_city_name'] ?? null,
            'match_score' => $this['match_score'] ?? null,
            'short_reason' => $this['short_reason'] ?? null,
            'explanation' => $this['explanation'] ?? null,
            'recommendation_explanation' => $this['recommendation_explanation'] ?? null,
            'recommended_hotel_level' => $this['recommended_hotel_level'] ?? null,
            'recommended_duration_days' => $this['recommended_duration_days'] ?? null,
            'selected_preference' => $this['selected_preference'] ?? null,
            'selected_city_preference' => $this['selected_city_preference'] ?? null,
            'visited_cities' => $this['visited_cities'] ?? null,
        ];
    }
}
