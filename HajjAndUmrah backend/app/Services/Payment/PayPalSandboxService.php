<?php

namespace App\Services\Payment;

use App\Models\Payment;
use App\Models\Reservation;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class PayPalSandboxService
{
    public function isConfigured(): bool
    {
        return filled(config('services.paypal.client_id'))
            && filled(config('services.paypal.client_secret'));
    }

    public function createOrder(Payment $payment, Reservation $reservation): array
    {
        $reservation->loadMissing('trip');
        $logContext = $this->buildLogContext($payment, $reservation);

        Log::info('PayPal Sandbox order creation started.', $logContext);

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->post($this->apiBaseUrl() . '/v2/checkout/orders', [
                'intent' => 'CAPTURE',
                'purchase_units' => [
                    [
                        'reference_id' => (string) $payment->id,
                        'description' => $reservation->trip?->name ?? 'Umrah Reservation',
                        'amount' => [
                            'currency_code' => config('services.paypal.currency', 'USD'),
                            'value' => number_format((float) $payment->amount, 2, '.', ''),
                        ],
                    ],
                ],
                'payment_source' => [
                    'paypal' => [
                        'experience_context' => [
                            'brand_name' => config('services.paypal.brand_name', 'Islamic Cultural Tourism'),
                            'landing_page' => 'LOGIN',
                            'shipping_preference' => 'NO_SHIPPING',
                            'user_action' => 'PAY_NOW',
                            'return_url' => $this->buildReturnUrl($payment),
                            'cancel_url' => $this->buildCancelUrl($payment),
                        ],
                    ],
                ],
            ]);

        Log::info('PayPal Sandbox order creation response received.', [
            ...$logContext,
            'paypal_response_status' => $response->status(),
        ]);

        if ($response->failed()) {
            Log::error('PayPal Sandbox order creation failed.', [
                ...$logContext,
                'paypal_response_status' => $response->status(),
                'paypal_error_body' => $this->extractResponseBody($response),
            ]);

            throw new RuntimeException(
                $response->json('message')
                ?: $response->json('details.0.description')
                ?: 'Unable to create a PayPal Sandbox order right now.'
            );
        }

        $payload = $response->json();
        $approvalUrl = collect(Arr::get($payload, 'links', []))
            ->first(fn (array $link) => in_array($link['rel'] ?? null, ['approve', 'payer-action'], true))['href'] ?? null;

        if (!$approvalUrl || !isset($payload['id'])) {
            Log::error('PayPal Sandbox order payload did not include an approval link.', [
                ...$logContext,
                'paypal_response_status' => $response->status(),
                'paypal_order_id_present' => isset($payload['id']),
                'paypal_link_rels' => collect(Arr::get($payload, 'links', []))
                    ->pluck('rel')
                    ->filter()
                    ->values()
                    ->all(),
                'paypal_error_body' => $this->extractResponseBody($response),
            ]);

            throw new RuntimeException('PayPal Sandbox did not return a valid approval link.');
        }

        return [
            'order_id' => $payload['id'],
            'approval_url' => $approvalUrl,
            'status' => $payload['status'] ?? 'CREATED',
        ];
    }

    public function captureOrder(string $orderId): array
    {
        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->post($this->apiBaseUrl() . "/v2/checkout/orders/{$orderId}/capture", []);

        Log::info('PayPal Sandbox capture response received.', [
            'paypal_mode' => config('services.paypal.mode', 'sandbox'),
            'paypal_response_status' => $response->status(),
            'paypal_order_id' => $orderId,
        ]);

        if ($response->failed()) {
            Log::error('PayPal Sandbox capture failed.', [
                'paypal_mode' => config('services.paypal.mode', 'sandbox'),
                'paypal_response_status' => $response->status(),
                'paypal_order_id' => $orderId,
                'paypal_error_body' => $this->extractResponseBody($response),
            ]);

            throw new RuntimeException(
                $response->json('message')
                ?: $response->json('details.0.description')
                ?: 'Unable to capture the PayPal Sandbox order.'
            );
        }

        return $response->json();
    }

    private function getAccessToken(): string
    {
        $response = Http::asForm()
            ->withBasicAuth(
                config('services.paypal.client_id'),
                config('services.paypal.client_secret')
            )
            ->acceptJson()
            ->post($this->apiBaseUrl() . '/v1/oauth2/token', [
                'grant_type' => 'client_credentials',
            ]);

        Log::info('PayPal Sandbox access token response received.', [
            'paypal_mode' => config('services.paypal.mode', 'sandbox'),
            'paypal_client_id_present' => filled(config('services.paypal.client_id')),
            'paypal_client_secret_present' => filled(config('services.paypal.client_secret')),
            'paypal_response_status' => $response->status(),
        ]);

        if ($response->failed() || !$response->json('access_token')) {
            Log::error('PayPal Sandbox authentication failed.', [
                'paypal_mode' => config('services.paypal.mode', 'sandbox'),
                'paypal_client_id_present' => filled(config('services.paypal.client_id')),
                'paypal_client_secret_present' => filled(config('services.paypal.client_secret')),
                'paypal_response_status' => $response->status(),
                'paypal_error_body' => $this->extractResponseBody($response),
            ]);

            throw new RuntimeException('Unable to authenticate with PayPal Sandbox.');
        }

        return $response->json('access_token');
    }

    private function buildLogContext(Payment $payment, Reservation $reservation): array
    {
        return [
            'paypal_mode' => config('services.paypal.mode', 'sandbox'),
            'paypal_client_id_present' => filled(config('services.paypal.client_id')),
            'paypal_client_secret_present' => filled(config('services.paypal.client_secret')),
            'payment_id' => $payment->id,
            'reservation_id' => $reservation->id,
            'user_id' => $payment->user_id,
        ];
    }

    private function extractResponseBody($response): array|string|null
    {
        $jsonBody = $response->json();

        if (is_array($jsonBody)) {
            return $jsonBody;
        }

        return $response->body();
    }

    private function apiBaseUrl(): string
    {
        return config('services.paypal.mode', 'sandbox') === 'live'
            ? 'https://api-m.paypal.com'
            : 'https://api-m.sandbox.paypal.com';
    }

    private function buildReturnUrl(Payment $payment): string
    {
        return rtrim(config('services.paypal.frontend_url', 'http://localhost:5173'), '/')
            . '/payment/success?payment_id=' . $payment->id;
    }

    private function buildCancelUrl(Payment $payment): string
    {
        return rtrim(config('services.paypal.frontend_url', 'http://localhost:5173'), '/')
            . '/payment/cancelled?payment_id=' . $payment->id;
    }
}
