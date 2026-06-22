<?php

namespace App\Http\Requests\Trip;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FilterTripRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'search' => $this->filled('search') ? trim((string) $this->input('search')) : null,
            'city' => $this->filled('city') ? trim((string) $this->input('city')) : null,
            'hotel_level' => $this->filled('hotel_level') ? trim((string) $this->input('hotel_level')) : null,
            'sort' => $this->filled('sort') ? trim((string) $this->input('sort')) : null,
            'date_from' => $this->filled('date_from') ? trim((string) $this->input('date_from')) : null,
            'date_to' => $this->filled('date_to') ? trim((string) $this->input('date_to')) : null,
        ]);
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:255'],
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0', 'gte:min_price'],
            'days' => ['nullable', 'integer', 'min:1', 'max:60'],
            'hotel_level' => ['nullable', Rule::in(['basic', 'economy', 'standard', 'comfort', 'premium'])],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'sort' => ['nullable', Rule::in([
                'newest',
                'price_asc',
                'price_desc',
                'duration',
                'best_match',
            ])],
        ];
    }
}
