<?php

namespace App\Policies;

use App\Models\Backup;
use App\Models\User;

class BackupPolicy
{
    /**
     * Determine whether the user can view the backup history.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasRole('manager');
    }

    /**
     * Determine whether the user can view (download) a backup.
     */
    public function view(User $user, Backup $backup): bool
    {
        return $user->hasRole('manager');
    }

    /**
     * Determine whether the user can trigger a new backup.
     */
    public function create(User $user): bool
    {
        return $user->hasRole('manager');
    }
}
