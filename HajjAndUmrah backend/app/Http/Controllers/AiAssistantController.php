<?php

namespace App\Http\Controllers;

use App\Http\Requests\Ai\AskAssistantRequest;
use App\Services\Ai\OpenAiChatService;
use Illuminate\Http\JsonResponse;

class AiAssistantController extends Controller
{
    public function store(AskAssistantRequest $request, OpenAiChatService $chatService): JsonResponse
    {
        $validated = $request->validated();

        return $this->success(
            $chatService->respond(
                $validated['message'],
                $validated['history'] ?? [],
            ),
            'Assistant request handled successfully'
        );
    }
}
