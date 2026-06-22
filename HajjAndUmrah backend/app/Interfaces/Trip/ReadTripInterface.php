<?php

namespace App\Interfaces\Trip;

use App\DTOs\Trip\FilterTripDTO;
use App\Models\Trip;

interface ReadTripInterface
{
    public function index(?FilterTripDTO $dto = null);

    public function show(Trip $trip);
}
