<?php

namespace App\Services\Ai;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class OpenAiChatService
{
    public function __construct(
        private readonly PromptBuilderService $promptBuilder,
    ) {
    }

    public function respond(string $message, array $history = []): array
    {
        if (!$this->isConfigured()) {
            return $this->fallback('AI assistant microservice is not configured yet.');
        }

        $response = Http::acceptJson()
            ->timeout((int) config('services.ai_assistant.timeout', 20))
            ->post(rtrim((string) config('services.ai_assistant.base_url', 'http://127.0.0.1:8001'), '/') . '/chatbot/generate', [
                'message' => trim($message),
                'history' => $this->buildConversationInput($history),
                'context' => $this->promptBuilder->buildContext(),
                'language' => $this->detectLanguage($message, $history),
            ]);

        if ($response->failed()) {
            Log::warning('AI assistant microservice request failed.', [
                'status' => $response->status(),
                'body' => $response->json() ?? $response->body(),
            ]);

            return $this->fallback('AI assistant is temporarily unavailable.');
        }

        $payload = $response->json();
        $answer = trim((string) ($payload['answer'] ?? ''));

        if ($answer === '') {
            Log::warning('AI assistant microservice response did not contain usable text.', [
                'payload' => $payload,
            ]);

            return $this->fallback('AI assistant returned an empty response.');
        }

        return [
            'mode' => 'assistant',
            'fallback_required' => false,
            'answer' => $answer,
            'model' => $payload['model'] ?? 'python-microservice',
            'message' => null,
        ];
    }

    private function isConfigured(): bool
    {
        $baseUrl = trim((string) config('services.ai_assistant.base_url'));

        return $baseUrl !== '';
    }

    private function buildConversationInput(array $history): array
    {
        return collect($history)
            ->map(function (array $item): ?array {
                $role = $item['role'] ?? null;
                $content = trim((string) ($item['content'] ?? ''));

                if (!in_array($role, ['user', 'assistant'], true) || $content === '') {
                    return null;
                }

                return [
                    'role' => $role,
                    'content' => $content,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    private function detectLanguage(string $message, array $history): string
    {
        $combinedText = trim(
            collect($history)
                ->pluck('content')
                ->push($message)
                ->implode(' ')
        );

        if ($combinedText === '') {
            return 'auto';
        }

        if (preg_match('/\p{Arabic}/u', $combinedText) === 1) {
            return 'ar';
        }

        if (preg_match('/[A-Za-z]/', $combinedText) === 1) {
            return 'en';
        }

        return 'auto';
    }

    private function fallback(string $message): array
    {
        return [
            'mode' => 'local_fallback',
            'fallback_required' => true,
            'answer' => null,
            'model' => null,
            'message' => $message,
        ];
    }
}
