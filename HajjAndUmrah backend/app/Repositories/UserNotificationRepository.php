<?php

namespace App\Repositories;

use App\Models\UserNotification;
use Illuminate\Database\Eloquent\Collection;

class UserNotificationRepository
{
    public function create(array $data): UserNotification
    {
        return UserNotification::query()->create($data);
    }

    public function indexForUser(int $userId): Collection
    {
        return UserNotification::query()
            ->where('user_id', $userId)
            ->with('related')
            ->latest()
            ->get();
    }

    public function markAsRead(UserNotification $notification): UserNotification
    {
        if (!$notification->is_read) {
            $notification->update([
                'is_read' => true,
                'read_at' => now(),
            ]);
        }

        return $notification->refresh();
    }

    public function markAllAsRead(int $userId): int
    {
        return UserNotification::query()
            ->where('user_id', $userId)
            ->where('is_read', false)
            ->update([
                'is_read' => true,
                'read_at' => now(),
            ]);
    }

    public function delete(UserNotification $notification): void
    {
        $notification->delete();
    }

    public function deleteSelected(int $userId, array $notificationIds): array
    {
        $matchedIds = UserNotification::query()
            ->where('user_id', $userId)
            ->whereIn('id', $notificationIds)
            ->pluck('id')
            ->all();

        if (!empty($matchedIds)) {
            UserNotification::query()
                ->where('user_id', $userId)
                ->whereIn('id', $matchedIds)
                ->delete();
        }

        return $matchedIds;
    }

    public function deleteAll(int $userId): int
    {
        return UserNotification::query()
            ->where('user_id', $userId)
            ->delete();
    }
}
