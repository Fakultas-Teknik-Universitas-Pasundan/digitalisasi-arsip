<?php

namespace App\Exceptions;

use RuntimeException;

class BackupInProgressException extends RuntimeException
{
    public function __construct(
        string $message = 'Backup lain sedang berjalan. Tunggu hingga proses sebelumnya selesai.'
    ) {
        parent::__construct($message);
    }
}
