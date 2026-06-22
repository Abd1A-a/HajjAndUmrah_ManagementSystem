<?php

namespace App\DTOs\Trip;

use Spatie\LaravelData\Data;

class FilterTripDTO extends Data
{
    public function __construct(
        public readonly ?string $search = null,
        public readonly ?string $city = null,
        public readonly ?float $min_price = null,
        public readonly ?float $max_price = null,
        public readonly ?int $days = null,
        public readonly ?string $hotel_level = null,
        public readonly ?string $date_from = null,
        public readonly ?string $date_to = null,
        public readonly ?string $sort = null,
    ) {
    }
}
