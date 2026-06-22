<?php

namespace Database\Seeders;

use App\Enums\ReservationStatus;
use App\Enums\Role;
use App\Models\Profile;
use App\Models\Reservation;
use App\Models\Review;
use App\Models\Trip;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class ReviewSeeder extends Seeder
{
    public function run(): void
    {
        $users = User::query()
            ->where('role', Role::USER->value)
            ->where('is_verified', true)
            ->orderBy('id')
            ->get();

        if ($users->count() < 6) {
            User::factory()
                ->count(6 - $users->count())
                ->has(Profile::factory()->count(1))
                ->create();

            $users = User::query()
                ->where('role', Role::USER->value)
                ->where('is_verified', true)
                ->orderBy('id')
                ->get();
        }

        $reviewBlueprints = [
            'Noor Al Haram Hotel' => [
                ['rating' => 5, 'comment' => 'Very clean hotel and close to the Haram.', 'days_ago' => 12],
                ['rating' => 5, 'comment' => 'Excellent service and smooth check-in.', 'days_ago' => 27],
                ['rating' => 4, 'comment' => 'The rooms were comfortable and the staff were respectful.', 'days_ago' => 43],
            ],
            'Safa Value Residency' => [
                ['rating' => 4, 'comment' => 'Good value for the price and suitable for a short Umrah stay.', 'days_ago' => 10],
                ['rating' => 3, 'comment' => 'Nice stay, but breakfast could be improved.', 'days_ago' => 21],
            ],
            'Rawdat Al Kaaba Suites' => [
                ['rating' => 4, 'comment' => 'Good location and suitable for families.', 'days_ago' => 9],
                ['rating' => 4, 'comment' => 'Clean rooms and a comfortable stay throughout the trip.', 'days_ago' => 29],
            ],
            'Haram View Comfort Suites' => [
                ['rating' => 5, 'comment' => 'The staff were helpful and the rooms were comfortable.', 'days_ago' => 14],
                ['rating' => 4, 'comment' => 'Pleasant atmosphere and reliable service near the prayer shuttle.', 'days_ago' => 34],
            ],
            'Ajyad Family Residence' => [
                ['rating' => 4, 'comment' => 'Spacious rooms and very convenient for families.', 'days_ago' => 17],
                ['rating' => 5, 'comment' => 'Helpful front desk team and an easy family-friendly stay.', 'days_ago' => 39],
            ],
            'Makkah Harmony Hotel' => [
                ['rating' => 4, 'comment' => 'Smooth check-in and a quiet room after long days.', 'days_ago' => 13],
                ['rating' => 4, 'comment' => 'Clean hotel with dependable service and fair pricing.', 'days_ago' => 31],
            ],
            'Madinah Pearl Hotel' => [
                ['rating' => 5, 'comment' => 'Excellent service and a peaceful atmosphere in Madinah.', 'days_ago' => 11],
                ['rating' => 5, 'comment' => 'Beautiful rooms and a very polished guest experience.', 'days_ago' => 24],
                ['rating' => 4, 'comment' => 'Very comfortable stay with helpful staff throughout.', 'days_ago' => 46],
            ],
            'Quba Comfort Inn' => [
                ['rating' => 4, 'comment' => 'Comfortable rooms and friendly staff.', 'days_ago' => 15],
                ['rating' => 4, 'comment' => 'Good location and suitable for families.', 'days_ago' => 33],
            ],
            'Madinah Garden Residency' => [
                ['rating' => 4, 'comment' => 'A calm hotel with practical rooms for a family stay.', 'days_ago' => 18],
                ['rating' => 3, 'comment' => 'Overall a good stay, though breakfast could be stronger.', 'days_ago' => 37],
            ],
            'Ansar Economy Lodge' => [
                ['rating' => 3, 'comment' => 'Simple hotel, but clean enough for a short visit.', 'days_ago' => 16],
                ['rating' => 4, 'comment' => 'Good location and fair value for budget travelers.', 'days_ago' => 30],
            ],
            'Rawdat Al Salam Premium' => [
                ['rating' => 5, 'comment' => 'Excellent service and a smooth premium experience.', 'days_ago' => 8],
                ['rating' => 5, 'comment' => 'Very clean hotel and the rooms felt luxurious.', 'days_ago' => 26],
                ['rating' => 4, 'comment' => 'Peaceful stay with professional staff and comfortable rooms.', 'days_ago' => 49],
            ],
            'Jaddah Gateway Hotel' => [
                ['rating' => 4, 'comment' => 'Convenient stop before Umrah with quick check-in.', 'days_ago' => 20],
                ['rating' => 4, 'comment' => 'Practical airport-area stay and friendly reception.', 'days_ago' => 42],
            ],
        ];

        $packageReviewBlueprints = [
            'Economy Makkah Umrah' => [
                ['rating' => 4, 'comment' => 'A smooth budget package and very practical for a short Umrah.', 'days_ago' => 19],
                ['rating' => 4, 'comment' => 'Good value and the schedule was easy to follow.', 'days_ago' => 36],
            ],
            'Weekend Express Umrah' => [
                ['rating' => 4, 'comment' => 'Short, efficient, and suitable for a quick spiritual trip.', 'days_ago' => 15],
                ['rating' => 3, 'comment' => 'Well organized overall, though I wanted a little more free time.', 'days_ago' => 33],
            ],
            'Standard Haram Stay' => [
                ['rating' => 5, 'comment' => 'Balanced package with a clean hotel and a comfortable pace.', 'days_ago' => 18],
                ['rating' => 4, 'comment' => 'Very suitable for first-time travelers looking for a reliable stay.', 'days_ago' => 41],
            ],
            'Economy Twin City Saver' => [
                ['rating' => 4, 'comment' => 'A useful two-city option at a reasonable price.', 'days_ago' => 16],
                ['rating' => 3, 'comment' => 'Good route and fair value, though the pace felt busy at times.', 'days_ago' => 38],
            ],
            'Comfort Makkah and Madinah' => [
                ['rating' => 5, 'comment' => 'Excellent package with comfortable hotels in both holy cities.', 'days_ago' => 12],
                ['rating' => 5, 'comment' => 'The itinerary felt smooth and the hotel quality matched the price.', 'days_ago' => 27],
            ],
            'Family Umrah Package' => [
                ['rating' => 5, 'comment' => 'Very suitable for families and the room arrangements were convenient.', 'days_ago' => 20],
                ['rating' => 4, 'comment' => 'A calm family-friendly package with a good balance between both cities.', 'days_ago' => 44],
            ],
            'Premium Haram Retreat' => [
                ['rating' => 5, 'comment' => 'Premium experience from arrival to checkout with strong hotel quality.', 'days_ago' => 13],
                ['rating' => 5, 'comment' => 'Excellent service and a polished Umrah journey overall.', 'days_ago' => 31],
            ],
            'Spiritual City Duo' => [
                ['rating' => 4, 'comment' => 'A well-paced dual-city trip with comfortable logistics.', 'days_ago' => 17],
                ['rating' => 4, 'comment' => 'Good package for travelers who want both Makkah and Madinah.', 'days_ago' => 39],
            ],
            'Madinah Reflection Stay' => [
                ['rating' => 4, 'comment' => 'Peaceful Madinah-focused stay and a comfortable schedule.', 'days_ago' => 22],
                ['rating' => 4, 'comment' => 'A suitable option for travelers wanting a calm single-city package.', 'days_ago' => 47],
            ],
            'Luxury Spiritual Journey' => [
                ['rating' => 5, 'comment' => 'Beautiful premium journey with excellent comfort throughout.', 'days_ago' => 11],
                ['rating' => 5, 'comment' => 'A refined long-stay package with very strong service quality.', 'days_ago' => 29],
            ],
            'Jaddah Gateway and Makkah Stay' => [
                ['rating' => 4, 'comment' => 'Very practical package for arrivals through Jaddah.', 'days_ago' => 24],
                ['rating' => 4, 'comment' => 'Convenient first-night arrangement before continuing to Makkah.', 'days_ago' => 45],
            ],
        ];

        $hotels = \App\Models\Hotel::query()
            ->whereIn('name', array_keys($reviewBlueprints))
            ->get()
            ->keyBy('name');

        $trips = Trip::query()
            ->whereIn('name', array_keys($packageReviewBlueprints))
            ->with('hotels:id')
            ->get()
            ->keyBy('name');

        foreach ($reviewBlueprints as $hotelName => $reviews) {
            $hotel = $hotels->get($hotelName);

            if (!$hotel) {
                continue;
            }

            $relatedTrip = Trip::query()
                ->whereHas('hotels', function ($query) use ($hotel) {
                    $query->where('hotels.id', $hotel->id);
                })
                ->orderBy('start_date')
                ->first();

            foreach ($reviews as $index => $reviewData) {
                $user = $users[$index % $users->count()];
                $createdAt = Carbon::now()->subDays($reviewData['days_ago'])->setTime(11 + ($index % 5), 30);

                if ($relatedTrip) {
                    Reservation::query()->updateOrCreate(
                        [
                            'user_id' => $user->id,
                            'trip_id' => $relatedTrip->id,
                        ],
                        [
                            'status' => ReservationStatus::CONFIRMED->value,
                            'number_of_tickets' => 1,
                            'canceled_by' => null,
                            'created_at' => $createdAt->copy()->subDay(),
                            'updated_at' => $createdAt->copy()->subDay(),
                        ]
                    );
                }

                Review::query()->updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'hotel_id' => $hotel->id,
                    ],
                    [
                        'trip_id' => null,
                        'rating' => $reviewData['rating'],
                        'comment' => $reviewData['comment'],
                        'created_at' => $createdAt,
                        'updated_at' => $createdAt,
                    ]
                );
            }
        }

        foreach ($packageReviewBlueprints as $tripName => $reviews) {
            $trip = $trips->get($tripName);

            if (!$trip) {
                continue;
            }

            foreach ($reviews as $index => $reviewData) {
                $user = $users[($index + 2) % $users->count()];
                $createdAt = Carbon::now()->subDays($reviewData['days_ago'])->setTime(10 + ($index % 5), 15);

                Reservation::query()->updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'trip_id' => $trip->id,
                    ],
                    [
                        'status' => ReservationStatus::CONFIRMED->value,
                        'number_of_tickets' => 1,
                        'canceled_by' => null,
                        'created_at' => $createdAt->copy()->subDay(),
                        'updated_at' => $createdAt->copy()->subDay(),
                    ]
                );

                Review::query()->updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'trip_id' => $trip->id,
                    ],
                    [
                        'hotel_id' => null,
                        'rating' => $reviewData['rating'],
                        'comment' => $reviewData['comment'],
                        'created_at' => $createdAt,
                        'updated_at' => $createdAt,
                    ]
                );
            }
        }
    }
}
