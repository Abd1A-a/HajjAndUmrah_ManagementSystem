<?php

namespace Database\Factories;

use App\Models\City;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Storage;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Hotel>
 */
class HotelFactory extends Factory
{
    public function definition(): array
    {
        $cityId = City::query()->inRandomOrder()->value('id');
        $photos = Storage::disk('public')->files('Uploads/Images');
        $photo = $photos !== [] ? $photos[array_rand($photos)] : null;

        return [
            'city_id' => $cityId,
            'name' => $this->faker->unique()->randomElement([
                'Al Noor Suites',
                'Rawdat Al Haram Hotel',
                'Safa View Residence',
                'Quba Comfort Hotel',
                'Madinah Pearl Inn',
                'Jaddah Gate Hotel',
            ]) . ' ' . $this->faker->unique()->numberBetween(1, 999),
            'address' => $this->faker->streetAddress(),
            'longitude' => (string) $this->faker->longitude(39.7, 39.95),
            'latitude' => (string) $this->faker->latitude(21.2, 24.7),
            'room_description' => $this->faker->randomElement([
                'Clean double rooms with private bathroom and prayer-friendly space.',
                'Comfortable family rooms with modern furniture and daily housekeeping.',
                'Quiet guest rooms with easy transport access and practical amenities.',
            ]),
            'description' => $this->faker->randomElement([
                'A practical hotel for Umrah travelers with reliable service and easy daily movement.',
                'A comfortable stay focused on location, cleanliness, and a calm guest experience.',
                'A well-positioned hotel for pilgrims looking for balanced comfort and value.',
            ]),
            'amenities' => json_encode([
                'Free Wi-Fi',
                '24-hour reception',
                'Air-conditioned rooms',
            ], JSON_UNESCAPED_UNICODE),
            'base_image' => $photo,
        ];
    }
}
