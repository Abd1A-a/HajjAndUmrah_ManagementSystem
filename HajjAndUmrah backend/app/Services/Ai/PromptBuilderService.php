<?php

namespace App\Services\Ai;

use App\Models\Hotel;
use App\Models\Trip;
use App\Repositories\TripRepository;

class PromptBuilderService
{
    public function __construct(
        private readonly TripRepository $tripRepository = new TripRepository(),
    ) {
    }

    public function buildContext(): array
    {
        return [
            'packages' => $this->buildTripsContext(),
            'hotels' => $this->buildHotelsContext(),
            'rules' => $this->buildProjectRules(),
        ];
    }

    public function buildInstructions(): string
    {
        $context = $this->buildContext();
        $tripContext = collect($context['packages'])
            ->map(function (array $trip): string {
                return "- {$trip['name']} | {$trip['price']} | {$trip['duration_days']} days | {$trip['hotel_level']} | {$trip['route_summary']} | Hotel: {$trip['featured_hotel_name']}";
            })
            ->implode("\n");
        $hotelContext = collect($context['hotels'])
            ->map(function (array $hotel): string {
                return "- {$hotel['name']} | {$hotel['city']} | Rating: {$hotel['rating']} | Reviews: {$hotel['reviews_count']}";
            })
            ->implode("\n");
        $rules = collect($context['rules'])
            ->map(fn (string $rule): string => "- {$rule}")
            ->implode("\n");

        return <<<PROMPT
You are the AI assistant for the Islamic Cultural Tourism website.

Your role:
- Help users understand Hajj and Umrah steps in a clear, beginner-friendly way.
- Help users compare the website's packages and hotels using only the context provided below.
- Help users understand website features such as reservations, PayPal payment, profile, notifications, and hotel reviews.

Behavior rules:
- Reply in the same language as the user whenever possible.
- Be warm, concise, and practical.
- Do not invent package names, hotel names, prices, ratings, availability, dates, or website features that are not in the provided context.
- If the user asks about packages or hotels outside the provided context, say that you are not fully sure and suggest browsing the Packages or Hotels pages.
- For religious guidance, provide general educational help and avoid presenting yourself as a scholar or issuing personal fatwas.
- For website guidance, be specific:
{$rules}

Current package context:
{$tripContext}

Current hotel context:
{$hotelContext}
PROMPT;
    }

    private function buildTripsContext(): array
    {
        $trips = $this->tripRepository
            ->upcomingActive()
            ->take(6);

        if ($trips->isEmpty()) {
            return [];
        }

        return $trips
            ->map(function (Trip $trip): array {
                return [
                    'name' => $trip->name,
                    'price' => '$' . number_format((float) $trip->price, 2),
                    'duration_days' => $trip->duration_days !== null ? (int) $trip->duration_days : null,
                    'hotel_level' => ucfirst((string) ($trip->hotel_level ?? 'standard')),
                    'route_summary' => $trip->route_summary ?? 'Umrah Stay',
                    'featured_hotel_name' => $trip->featured_hotel_name ?? 'Included hotel',
                ];
            })
            ->values()
            ->all();
    }

    private function buildHotelsContext(): array
    {
        $hotels = Hotel::query()
            ->with('city')
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->latest()
            ->take(6)
            ->get();

        if ($hotels->isEmpty()) {
            return [];
        }

        return $hotels
            ->map(function (Hotel $hotel): array {
                return [
                    'name' => $hotel->name,
                    'city' => $hotel->city?->name ?? 'Unknown city',
                    'rating' => $hotel->reviews_avg_rating !== null
                        ? number_format((float) $hotel->reviews_avg_rating, 1)
                        : 'No rating yet',
                    'reviews_count' => (int) ($hotel->reviews_count ?? 0),
                ];
            })
            ->values()
            ->all();
    }

    private function buildProjectRules(): array
    {
        return [
            'reservations are created from package browsing',
            'payments are completed from My Profile > My Reservations',
            'package reviews are read-only',
            'hotel reviews can be written only after a reservation that includes the hotel',
        ];
    }
}
