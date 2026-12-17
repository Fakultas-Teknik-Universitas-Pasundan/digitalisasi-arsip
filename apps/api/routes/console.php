<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Backup harian database + file arsip baru, lalu bersihkan yang kedaluwarsa.
Schedule::command('backup:run')
    ->dailyAt((string) config('backup.schedule_at', '02:00'))
    ->withoutOverlapping();

Schedule::command('backup:prune')
    ->dailyAt('03:00')
    ->withoutOverlapping();

// Peringatkan manager bila tidak ada backup sukses dalam 24 jam. Lock overlap
// dibatasi 10 menit: health check cepat, dan pengecekan yang crash tidak boleh
// memblokir peringatan berikutnya sampai 24 jam (default withoutOverlapping).
Schedule::command('backup:health')
    ->hourly()
    ->withoutOverlapping(10);
