<?php

namespace Database\Factories;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Trip>
 */
class TripFactory extends Factory
{
    public function definition(): array
    {
        $startDate = CarbonImmutable::instance(
            $this->faker->dateTimeBetween('+2 weeks', '+10 months')
        );
        $duration = $this->faker->numberBetween(4, 12);
        $endDate = $startDate->addDays($duration);

        return [
            'name' => $this->faker->unique()->randomElement([
                'Value Umrah Journey',
                'Comfort Umrah Stay',
                'Makkah and Madinah Retreat',
                'Family Umrah Escape',
                'Premium Haram Experience',
                'Weekend Umrah Package',
            ]) . ' ' . $this->faker->unique()->numberBetween(1, 999),
            'price' => $this->faker->numberBetween(850, 3400),
            'is_active' => true,
            'start_date' => $startDate->toDateString(),
            'end_date' => $endDate->toDateString(),
            'description' => $this->faker->randomElement([
                'A balanced Umrah package designed for comfort, convenience, and easy access to the holy sites.',
                'A carefully planned Umrah stay with smooth hotel transitions and practical daily scheduling.',
                'A well-structured package that combines spiritual focus with comfortable accommodation and transport.',
            ]),
        ];
    }
}
