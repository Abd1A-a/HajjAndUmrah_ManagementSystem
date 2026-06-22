<?php

namespace App\Enums;

use App\Traits\HasValues;

enum PaymentStatus: string
{
    use HasValues;

    case PENDING = 'pending';
    case PAID = 'paid';
    case FAILED = 'failed';
    case CANCELLED = 'cancelled';
}
