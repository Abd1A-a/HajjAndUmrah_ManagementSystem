<?php

namespace App\Http\Requests\Review;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'trip_id' => ['nullable', 'integer', Rule::exists('trips', 'id')],
            'hotel_id' => ['nullable', 'integer', Rule::exists('hotels', 'id')],
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['required', 'string', 'min:5', 'max:1500'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $tripId = $this->input('trip_id');
            $hotelId = $this->input('hotel_id');

            if (!$tripId && !$hotelId) {
                $validator->errors()->add('target', 'A trip or hotel review target is required.');
            }

            if ($tripId && $hotelId) {
                $validator->errors()->add('target', 'Review submission must target either a trip or a hotel, not both.');
            }
        });
    }
}
