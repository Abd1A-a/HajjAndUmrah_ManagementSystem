<?php

namespace App\Http\Controllers;

use App\Http\Requests\Notification\DeleteSelectedNotificationsRequest;
use App\Http\Resources\Notification\UserNotificationResource;
use App\Models\UserNotification;
use App\Services\Notification\UserNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Schema;

class NotificationController extends Controller
{
    public function __construct(
        private readonly UserNotificationService $userNotificationService,
    ) {
    }

    public function index(): JsonResponse
    {
        if (!Schema::hasTable('user_notifications')) {
            return $this->failed(
                'Notifications feature is not ready yet. Please run the latest database migrations.',
                503
            );
        }

        $notifications = $this->userNotificationService->indexForUser(auth()->user());

        return $this->success([
            'items' => UserNotificationResource::collection($notifications),
            'unread_count' => $notifications->where('is_read', false)->count(),
        ]);
    }

    public function update(UserNotification $notification): JsonResponse
    {
        if ($notification->user_id !== auth()->id()) {
            abort(404);
        }

        return $this->success(
            UserNotificationResource::make(
                $this->userNotificationService->markAsRead($notification)
            ),
            'Notification marked as read'
        );
    }

    public function markAllRead(): JsonResponse
    {
        if (!Schema::hasTable('user_notifications')) {
            return $this->failed(
                'Notifications feature is not ready yet. Please run the latest database migrations.',
                503
            );
        }

        $count = $this->userNotificationService->markAllAsRead(auth()->user());

        return $this->success(
            ['updated_count' => $count],
            'All notifications marked as read'
        );
    }

    public function destroy(UserNotification $notification): JsonResponse
    {
        if (!Schema::hasTable('user_notifications')) {
            return $this->failed(
                'Notifications feature is not ready yet. Please run the latest database migrations.',
                503
            );
        }

        if ($notification->user_id !== auth()->id()) {
            abort(404);
        }

        $deletedId = $notification->id;
        $this->userNotificationService->delete($notification);

        return $this->success(
            ['deleted_id' => $deletedId],
            'Notification deleted successfully'
        );
    }

    public function destroySelected(DeleteSelectedNotificationsRequest $request): JsonResponse
    {
        if (!Schema::hasTable('user_notifications')) {
            return $this->failed(
                'Notifications feature is not ready yet. Please run the latest database migrations.',
                503
            );
        }

        $deletedIds = $this->userNotificationService->deleteSelected(
            auth()->user(),
            $request->validated('notification_ids')
        );

        return $this->success(
            [
                'deleted_ids' => $deletedIds,
                'deleted_count' => count($deletedIds),
            ],
            'Selected notifications deleted successfully'
        );
    }

    public function destroyAll(): JsonResponse
    {
        if (!Schema::hasTable('user_notifications')) {
            return $this->failed(
                'Notifications feature is not ready yet. Please run the latest database migrations.',
                503
            );
        }

        $count = $this->userNotificationService->deleteAll(auth()->user());

        return $this->success(
            ['deleted_count' => $count],
            'All notifications deleted successfully'
        );
    }
}
