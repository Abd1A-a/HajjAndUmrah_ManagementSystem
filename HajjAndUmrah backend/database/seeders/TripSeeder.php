<?php

namespace Database\Seeders;

use App\Models\Hotel;
use App\Models\Trip;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class TripSeeder extends Seeder
{
    public function run(): void
    {
        $hotels = Hotel::query()->pluck('id', 'name');
        $baseDate = CarbonImmutable::today()->addWeeks(3);

        $packages = [
            [
                'name' => 'Economy Makkah Umrah',
                'price' => 820,
                'duration' => 5,
                'offset_days' => 0,
                'description' => 'A practical budget-friendly Umrah focused on Makkah for pilgrims who want a compact and affordable stay.',
                'hotels' => [
                    ['name' => 'Safa Value Residency', 'nights' => 5, 'description' => 'Budget stay in Makkah'],
                ],
            ],
            [
                'name' => 'Weekend Express Umrah',
                'price' => 890,
                'duration' => 5,
                'offset_days' => 14,
                'description' => 'A short future departure for travelers who want an efficient Umrah itinerary without extra complexity.',
                'hotels' => [
                    ['name' => 'Makkah Harmony Hotel', 'nights' => 5, 'description' => 'Short comfort-focused Makkah stay'],
                ],
            ],
            [
                'name' => 'Standard Haram Stay',
                'price' => 1180,
                'duration' => 7,
                'offset_days' => 28,
                'description' => 'A balanced Makkah package for pilgrims seeking dependable comfort, manageable duration, and good value.',
                'hotels' => [
                    ['name' => 'Rawdat Al Kaaba Suites', 'nights' => 7, 'description' => 'Standard stay in Makkah'],
                ],
            ],
            [
                'name' => 'Economy Twin City Saver',
                'price' => 980,
                'duration' => 7,
                'offset_days' => 42,
                'description' => 'An economy two-city itinerary for pilgrims who want Makkah and Al-Madinah at a controlled budget.',
                'hotels' => [
                    ['name' => 'Safa Value Residency', 'nights' => 4, 'description' => 'Economy stay in Makkah'],
                    ['name' => 'Ansar Economy Lodge', 'nights' => 3, 'description' => 'Economy stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Comfort Makkah and Madinah',
                'price' => 1650,
                'duration' => 7,
                'offset_days' => 56,
                'description' => 'A well-balanced comfort package that combines upgraded rooms in both holy cities with a smooth travel rhythm.',
                'hotels' => [
                    ['name' => 'Haram View Comfort Suites', 'nights' => 4, 'description' => 'Comfort stay in Makkah'],
                    ['name' => 'Quba Comfort Inn', 'nights' => 3, 'description' => 'Comfort stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Family Umrah Package',
                'price' => 1760,
                'duration' => 9,
                'offset_days' => 70,
                'description' => 'A family-oriented Umrah journey with roomier accommodation, practical pacing, and both holy cities included.',
                'hotels' => [
                    ['name' => 'Ajyad Family Residence', 'nights' => 5, 'description' => 'Family stay in Makkah'],
                    ['name' => 'Madinah Garden Residency', 'nights' => 4, 'description' => 'Family stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Premium Haram Retreat',
                'price' => 2380,
                'duration' => 10,
                'offset_days' => 84,
                'description' => 'A premium Umrah experience for travelers prioritizing polished hospitality, better room quality, and a refined stay.',
                'hotels' => [
                    ['name' => 'Noor Al Haram Hotel', 'nights' => 6, 'description' => 'Premium stay in Makkah'],
                    ['name' => 'Madinah Pearl Hotel', 'nights' => 4, 'description' => 'Premium stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Spiritual City Duo',
                'price' => 1490,
                'duration' => 9,
                'offset_days' => 98,
                'description' => 'A thoughtfully paced dual-city package for pilgrims who want a well-rounded experience across Makkah and Al-Madinah.',
                'hotels' => [
                    ['name' => 'Rawdat Al Kaaba Suites', 'nights' => 5, 'description' => 'Standard stay in Makkah'],
                    ['name' => 'Quba Comfort Inn', 'nights' => 4, 'description' => 'Comfort stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Madinah Reflection Stay',
                'price' => 1120,
                'duration' => 7,
                'offset_days' => 112,
                'description' => 'A calm Al-Madinah-focused package suited for pilgrims who prefer a single-city spiritual stay.',
                'hotels' => [
                    ['name' => 'Madinah Garden Residency', 'nights' => 7, 'description' => 'Standard stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Luxury Spiritual Journey',
                'price' => 2750,
                'duration' => 14,
                'offset_days' => 126,
                'description' => 'A longer premium pilgrimage designed for travelers who want a spacious, polished, and relaxed spiritual journey.',
                'hotels' => [
                    ['name' => 'Noor Al Haram Hotel', 'nights' => 7, 'description' => 'Premium stay in Makkah'],
                    ['name' => 'Rawdat Al Salam Premium', 'nights' => 7, 'description' => 'Premium stay in Al-Madinah'],
                ],
            ],
            [
                'name' => 'Jaddah Gateway and Makkah Stay',
                'price' => 1425,
                'duration' => 7,
                'offset_days' => 140,
                'description' => 'A practical arrival package for pilgrims landing through Jaddah before continuing into Makkah for the main stay.',
                'hotels' => [
                    ['name' => 'Jaddah Gateway Hotel', 'nights' => 1, 'description' => 'Arrival stay in Jaddah'],
                    ['name' => 'Makkah Harmony Hotel', 'nights' => 6, 'description' => 'Main stay in Makkah'],
                ],
            ],
        ];

        foreach ($packages as $package) {
            $startDate = $baseDate->addDays($package['offset_days']);
            $endDate = $startDate->addDays($package['duration']);

            $trip = Trip::query()->updateOrCreate(
                ['name' => $package['name']],
                [
                    'price' => $package['price'],
                    'is_active' => true,
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $endDate->toDateString(),
                    'description' => $package['description'],
                ]
            );

            $syncPayload = [];
            foreach ($package['hotels'] as $hotelDefinition) {
                $hotelId = $hotels[$hotelDefinition['name']] ?? null;
                if (!$hotelId) {
                    continue;
                }

                $syncPayload[$hotelId] = [
                    'number_of_nights' => $hotelDefinition['nights'],
                    'description' => $hotelDefinition['description'],
                ];
            }

            if ($syncPayload !== []) {
                $trip->hotels()->sync($syncPayload);
            }
        }
    }
}
