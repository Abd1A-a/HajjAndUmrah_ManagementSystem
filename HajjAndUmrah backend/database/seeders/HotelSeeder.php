<?php

namespace Database\Seeders;

use App\Models\City;
use App\Models\Facility;
use App\Models\Hotel;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class HotelSeeder extends Seeder
{
    public function run(): void
    {
        $cities = City::query()->pluck('id', 'name');
        $photos = Storage::disk('public')->files('Uploads/Images');
        $facilityIds = Facility::query()->pluck('id', 'name');

        $hotels = [
            [
                'name' => 'Noor Al Haram Hotel',
                'city' => 'Makkah',
                'tier' => 'premium',
                'address' => 'Ibrahim Al Khalil Road, Makkah',
                'description' => 'A premium Makkah stay designed for pilgrims who want polished service, calm interiors, and a strong near-Haram location.',
                'room_description' => 'Premium double, twin, and family rooms with prayer space, upgraded bedding, and attentive daily service.',
                'latitude' => '21.4196',
                'longitude' => '39.8256',
            ],
            [
                'name' => 'Safa Value Residency',
                'city' => 'Makkah',
                'tier' => 'economy',
                'address' => 'Ajyad Street, Makkah',
                'description' => 'A practical economy hotel for budget-minded Umrah stays with dependable service and easy transfers.',
                'room_description' => 'Simple guest rooms with compact storage, air conditioning, and daily housekeeping.',
                'latitude' => '21.4179',
                'longitude' => '39.8289',
            ],
            [
                'name' => 'Rawdat Al Kaaba Suites',
                'city' => 'Makkah',
                'tier' => 'standard',
                'address' => 'King Abdul Aziz Road, Makkah',
                'description' => 'A balanced standard hotel that gives pilgrims a clean stay, reliable service, and good daily access.',
                'room_description' => 'Comfortable twin and family rooms with practical storage, prayer rugs, and refreshed interiors.',
                'latitude' => '21.4223',
                'longitude' => '39.8297',
            ],
            [
                'name' => 'Haram View Comfort Suites',
                'city' => 'Makkah',
                'tier' => 'comfort',
                'address' => 'Misfalah District, Makkah',
                'description' => 'A comfort-focused Makkah stay with upgraded rooms, breakfast service, and a calm guest experience.',
                'room_description' => 'Spacious rooms for couples and families with modern finishes, minibars, and restful bedding.',
                'latitude' => '21.4144',
                'longitude' => '39.8235',
            ],
            [
                'name' => 'Ajyad Family Residence',
                'city' => 'Makkah',
                'tier' => 'comfort',
                'address' => 'Ajyad Al Sud Street, Makkah',
                'description' => 'A family-friendly comfort hotel suited for Umrah travelers who want roomier layouts and warm hospitality.',
                'room_description' => 'Family rooms with connected sleeping zones, tea service, and extra luggage space.',
                'latitude' => '21.4207',
                'longitude' => '39.8324',
            ],
            [
                'name' => 'Makkah Harmony Hotel',
                'city' => 'Makkah',
                'tier' => 'standard',
                'address' => 'Mahbas Al Jin, Makkah',
                'description' => 'A reliable standard Makkah hotel combining fair pricing with a smooth pilgrim stay.',
                'room_description' => 'Well-kept rooms with daily service, practical furniture, and quiet evening comfort.',
                'latitude' => '21.4303',
                'longitude' => '39.8506',
            ],
            [
                'name' => 'Madinah Pearl Hotel',
                'city' => 'Al-Madinah',
                'tier' => 'premium',
                'address' => 'Central Area, Al-Madinah',
                'description' => 'A premium Al-Madinah hotel with refined service, elegant rooms, and a peaceful pilgrim atmosphere.',
                'room_description' => 'Modern rooms with upgraded bedding, seating corners, and premium hospitality touches.',
                'latitude' => '24.4683',
                'longitude' => '39.6116',
            ],
            [
                'name' => 'Quba Comfort Inn',
                'city' => 'Al-Madinah',
                'tier' => 'comfort',
                'address' => 'Quba Road, Al-Madinah',
                'description' => 'A comfort-level Al-Madinah stay offering smooth access, warm service, and a polished guest rhythm.',
                'room_description' => 'Neat rooms for couples and families with breakfast service, tea setups, and restful bedding.',
                'latitude' => '24.4515',
                'longitude' => '39.6052',
            ],
            [
                'name' => 'Madinah Garden Residency',
                'city' => 'Al-Madinah',
                'tier' => 'standard',
                'address' => 'Sayed Al Shohada Road, Al-Madinah',
                'description' => 'A standard Madinah hotel with dependable comfort, quiet evenings, and easy family travel.',
                'room_description' => 'Fresh standard rooms with twin and triple configurations suited for moderate stays.',
                'latitude' => '24.4791',
                'longitude' => '39.6208',
            ],
            [
                'name' => 'Ansar Economy Lodge',
                'city' => 'Al-Madinah',
                'tier' => 'economy',
                'address' => 'King Faisal Road, Al-Madinah',
                'description' => 'An economy Al-Madinah hotel built around value, simple comfort, and practical daily movement.',
                'room_description' => 'Functional rooms with reliable essentials and efficient housekeeping for shorter stays.',
                'latitude' => '24.4744',
                'longitude' => '39.6149',
            ],
            [
                'name' => 'Rawdat Al Salam Premium',
                'city' => 'Al-Madinah',
                'tier' => 'premium',
                'address' => 'Northern Central Zone, Al-Madinah',
                'description' => 'A serene premium stay in Al-Madinah for travelers seeking elevated comfort and polished guest care.',
                'room_description' => 'Premium rooms with lounge corners, upgraded amenities, and quiet finishes for longer stays.',
                'latitude' => '24.4721',
                'longitude' => '39.6103',
            ],
            [
                'name' => 'Jaddah Gateway Hotel',
                'city' => 'Jaddah',
                'tier' => 'standard',
                'address' => 'Airport District, Jaddah',
                'description' => 'A transit-ready Jaddah hotel for arrival nights, airport connections, and calm short stays before Umrah.',
                'room_description' => 'Transit-friendly rooms with quick check-in, breakfast service, and practical luggage access.',
                'latitude' => '21.6660',
                'longitude' => '39.1782',
            ],
        ];

        foreach ($hotels as $index => $definition) {
            $cityId = $cities[$definition['city']] ?? null;
            if (!$cityId) {
                continue;
            }

            $photo = $photos !== [] ? $photos[$index % count($photos)] : null;

            $hotel = Hotel::query()->updateOrCreate(
                ['name' => $definition['name']],
                [
                    'city_id' => $cityId,
                    'address' => $definition['address'],
                    'longitude' => $definition['longitude'],
                    'latitude' => $definition['latitude'],
                    'room_description' => $definition['room_description'],
                    'description' => $definition['description'],
                    'amenities' => json_encode($this->resolveAmenities($definition['tier']), JSON_UNESCAPED_UNICODE),
                    'base_image' => $photo,
                ]
            );

            $hotel->facilities()->sync($this->resolveFacilitySet($facilityIds, $definition['tier']));
        }
    }

    private function resolveAmenities(string $tier): array
    {
        return match ($tier) {
            'premium' => ['Free Wi-Fi', 'Near Haram', '24-hour reception', 'Room service', 'Very good breakfast', 'Family rooms'],
            'comfort' => ['Free Wi-Fi', 'Breakfast included', '24-hour reception', 'Family rooms', 'Near prayer shuttle'],
            'standard' => ['Free Wi-Fi', '24-hour reception', 'Family rooms', 'Non-smoking rooms'],
            default => ['Free Wi-Fi', '24-hour reception', 'Air-conditioned rooms'],
        };
    }

    private function resolveFacilitySet($facilityIds, string $tier): array
    {
        $premium = [
            'Parking on site',
            'Family room',
            'Free Wi-Fi',
            'Restaurant',
            'Non-smoking rooms',
            'Room service',
            'Tea/coffee making facilities in all rooms',
            '24-hour reception',
            'Very good breakfast',
        ];

        $comfort = [
            'Family room',
            'Free Wi-Fi',
            'Restaurant',
            'Non-smoking rooms',
            '24-hour reception',
            'Very good breakfast',
        ];

        $standard = [
            'Family room',
            'Free Wi-Fi',
            'Non-smoking rooms',
            '24-hour reception',
        ];

        $economy = [
            'Free Wi-Fi',
            '24-hour reception',
        ];

        $selected = match ($tier) {
            'premium' => $premium,
            'comfort' => $comfort,
            'standard' => $standard,
            default => $economy,
        };

        return collect($selected)
            ->map(fn ($name) => $facilityIds[$name] ?? null)
            ->filter()
            ->values()
            ->all();
    }
}
