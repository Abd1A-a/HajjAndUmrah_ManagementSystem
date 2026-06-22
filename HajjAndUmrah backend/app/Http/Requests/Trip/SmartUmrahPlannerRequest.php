<?php

namespace App\Http\Requests\Trip;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SmartUmrahPlannerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'budget' => ['required', 'numeric', 'min:1'],
            'days' => ['required', 'integer', 'min:1', 'max:60'],
            'hotel_level' => ['required', 'string', Rule::in(['basic', 'economy', 'standard', 'comfort', 'premium'])],
            'preference' => ['nullable', 'string', Rule::in(['cheap', 'comfort', 'best_value'])],
            'city_preference' => ['nullable', 'string', 'exists:cities,name'],
        ];
    }
}
