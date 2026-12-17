<?php

namespace Tests\Feature;

use App\Models\Backup;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BackupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'filesystems.disks.r2_backup' => [
                'driver' => 's3',
                'key' => 'test-key',
                'secret' => 'test-secret',
                'region' => 'auto',
                'bucket' => 'arsip-backup-test',
                'endpoint' => 'https://example.r2.cloudflarestorage.com',
                'use_path_style' => true,
            ],
            'backup.disk' => 'r2_backup',
            'backup.source_disk' => 'r2',
            'backup.path_prefix' => 'backups',
            'backup.include_files' => true,
            'backup.include_env' => false,
            'backup.retention_days' => 14,
        ]);

        Storage::fake('r2');
        Storage::fake('r2_backup');
    }

    public function test_manager_can_create_backup_with_database_and_new_files(): void
    {
        Storage::disk('r2')->put('archives/nilai/2026/11/contoh.pdf', 'PDF-CONTENT');

        $manager = User::factory()->create(['role' => 'manager']);

        $response = $this->actingAs($manager)->postJson('/api/backups');

        $response->assertStatus(201)
            ->assertJsonPath('data.status', Backup::STATUS_COMPLETED)
            ->assertJsonPath('data.file_count', 1)
            ->assertJsonPath('data.has_config_backup', false)
            ->assertJsonPath('data.metadata.storage_mode', 'dedicated_bucket');

        $backup = Backup::query()->firstOrFail();

        Storage::disk('r2_backup')->assertExists($backup->path);
        Storage::disk('r2_backup')->assertExists('archives/nilai/2026/11/contoh.pdf');

        $dump = Storage::disk('r2_backup')->get($backup->path);
        $this->assertIsString($dump);

        $sql = gzdecode($dump);
        $this->assertIsString($sql);
        $this->assertMatchesRegularExpression('/create table[^;]*documents/is', $sql);

        $this->assertNotEmpty($backup->checksum);
        $this->assertGreaterThan(0, $backup->size_bytes);
    }

    public function test_second_backup_does_not_copy_existing_files_again(): void
    {
        Storage::disk('r2')->put('archives/nilai/a.pdf', 'PDF-A');

        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $second = $this->actingAs($manager)->postJson('/api/backups');

        $second->assertStatus(201)
            ->assertJsonPath('data.file_count', 0)
            ->assertJsonPath('data.files_skipped', 1);
    }

    public function test_manager_can_list_backup_history_and_settings(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $this->actingAs($manager)->getJson('/api/backups')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('settings.retention_days', 14)
            ->assertJsonPath('settings.disk', 'r2_backup')
            ->assertJsonPath('settings.disk_configured', true)
            ->assertJsonPath('settings.fallback_mode', false)
            ->assertJsonPath('settings.backup_bucket', 'arsip-backup-test');
    }

    public function test_manager_can_download_backup_file(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $backup = Backup::query()->firstOrFail();

        $response = $this->actingAs($manager)->get("/api/backups/{$backup->id}/download");

        $response->assertStatus(200);
        $response->assertHeader('content-disposition');
    }

    public function test_backup_fails_gracefully_when_disk_is_not_configured(): void
    {
        config([
            'filesystems.disks.r2_backup' => [
                'driver' => 's3',
                'key' => null,
                'secret' => null,
                'bucket' => null,
                'endpoint' => null,
            ],
        ]);

        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')
            ->assertStatus(500)
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'belum dikonfigurasi'));
    }

    public function test_prune_removes_expired_backups_only(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $old = Backup::query()->firstOrFail();
        $old->forceFill(['created_at' => now()->subDays(20)])->save();

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $this->artisan('backup:prune')->assertExitCode(0);

        $this->assertDatabaseMissing('backups', ['id' => $old->id]);
        $this->assertDatabaseCount('backups', 1);
        Storage::disk('r2_backup')->assertMissing($old->path);
    }

    public function test_backup_run_command_creates_backup(): void
    {
        $this->artisan('backup:run')->assertExitCode(0);

        $this->assertDatabaseCount('backups', 1);
        $this->assertSame(Backup::STATUS_COMPLETED, Backup::query()->firstOrFail()->status);
    }

    public function test_non_manager_cannot_access_backups(): void
    {
        $uploader = User::factory()->create(['role' => 'uploader']);

        $this->actingAs($uploader)->getJson('/api/backups')->assertStatus(403);
        $this->actingAs($uploader)->postJson('/api/backups')->assertStatus(403);
    }

    public function test_backups_in_the_same_second_get_unique_paths(): void
    {
        $this->travelTo(now()->startOfSecond());

        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);
        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $paths = Backup::query()->orderBy('id')->pluck('path');

        $this->assertCount(2, $paths);
        $this->assertNotSame($paths[0], $paths[1]);

        foreach ($paths as $path) {
            Storage::disk('r2_backup')->assertExists($path);
        }
    }

    public function test_backup_is_rejected_while_another_run_is_in_progress(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $lock = Cache::lock('backup:run', 3600);
        $this->assertTrue($lock->get());

        try {
            $this->actingAs($manager)->postJson('/api/backups')
                ->assertStatus(409)
                ->assertJsonPath(
                    'message',
                    fn (string $message) => str_contains($message, 'sedang berjalan')
                );
        } finally {
            $lock->release();
        }

        $this->assertDatabaseCount('backups', 0);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);
    }

    public function test_orphaned_running_backups_are_marked_failed_when_lock_is_acquired(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $old = Backup::create([
            'filename' => 'backup-2026-01-01-020000',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-020000.sql.gz',
            'status' => Backup::STATUS_RUNNING,
            'started_at' => now()->subHours(3),
        ]);

        $recent = Backup::create([
            'filename' => 'backup-2026-01-01-020500',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-020500.sql.gz',
            'status' => Backup::STATUS_RUNNING,
            'started_at' => now()->subMinutes(5),
        ]);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        foreach ([$old, $recent] as $orphan) {
            $orphan->refresh();

            $this->assertSame(Backup::STATUS_FAILED, $orphan->status);
            $this->assertNotNull($orphan->finished_at);
            $this->assertNotNull($orphan->error_message);
        }
    }

    public function test_active_run_is_not_marked_failed_when_its_lock_expired(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        // Simulasi backup besar: lock sudah kedaluwarsa, tetapi heartbeat
        // menunjukkan prosesnya masih hidup.
        Cache::put('backup:run:heartbeat', 'owner-proses-lain', 3600);

        $active = Backup::create([
            'filename' => 'backup-2026-01-01-040000',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-040000.sql.gz',
            'status' => Backup::STATUS_RUNNING,
            'started_at' => now()->subMinutes(90),
        ]);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(409);

        $this->assertSame(Backup::STATUS_RUNNING, $active->refresh()->status);
    }

    public function test_heartbeat_is_cleared_after_successful_run(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(201);

        $this->assertFalse(Cache::has('backup:run:heartbeat'));
    }

    public function test_running_row_is_untouched_while_another_run_holds_the_lock(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $active = Backup::create([
            'filename' => 'backup-2026-01-01-030000',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-030000.sql.gz',
            'status' => Backup::STATUS_RUNNING,
            'started_at' => now(),
        ]);

        $lock = Cache::lock('backup:run', 3600);
        $this->assertTrue($lock->get());

        try {
            $this->actingAs($manager)->postJson('/api/backups')->assertStatus(409);
        } finally {
            $lock->release();
        }

        $this->assertSame(Backup::STATUS_RUNNING, $active->refresh()->status);
    }

    public function test_failed_backup_notifies_managers(): void
    {
        config(['backup.source_disk' => 'disk-tidak-ada']);

        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager)->postJson('/api/backups')->assertStatus(500);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Backup Gagal',
            'type' => 'danger',
            'action_url' => '/system-settings?tab=system',
        ]);
    }

    public function test_health_check_fails_and_notifies_when_no_successful_backup(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->artisan('backup:health')->assertExitCode(1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Backup Harian Terlewat',
            'type' => 'warning',
        ]);
    }

    public function test_health_check_passes_with_recent_successful_backup(): void
    {
        User::factory()->create(['role' => 'manager']);

        Backup::create([
            'filename' => 'backup-2026-01-01-020000',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-020000.sql.gz',
            'status' => Backup::STATUS_COMPLETED,
            'started_at' => now()->subMinutes(10),
            'finished_at' => now()->subMinutes(9),
        ]);

        $this->artisan('backup:health')->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_health_check_respects_notification_cooldown(): void
    {
        User::factory()->create(['role' => 'manager']);

        $this->artisan('backup:health')->assertExitCode(1);
        $this->artisan('backup:health')->assertExitCode(1);

        $this->assertDatabaseCount('notifications', 1);
    }

    public function test_health_check_honours_max_age_option(): void
    {
        User::factory()->create(['role' => 'manager']);

        Backup::create([
            'filename' => 'backup-2026-01-01-030000',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2026/01/backup-2026-01-01-030000.sql.gz',
            'status' => Backup::STATUS_COMPLETED,
            'started_at' => now()->subHours(5),
            'finished_at' => now()->subHours(5),
        ]);

        $this->artisan('backup:health')->assertExitCode(0);
        $this->artisan('backup:health', ['--max-age' => 4])->assertExitCode(1);
    }

    public function test_health_check_can_skip_notifications(): void
    {
        User::factory()->create(['role' => 'manager']);

        $this->artisan('backup:health', ['--no-notify' => true])->assertExitCode(1);

        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_backup_encrypts_env_file_when_password_is_configured(): void
    {
        $envPath = tempnam(sys_get_temp_dir(), 'arsip-env-');
        $this->assertNotFalse($envPath);
        file_put_contents($envPath, "APP_KEY=base64:rahasia-app\nDB_PASSWORD=sangat-rahasia\n");

        config([
            'backup.include_env' => true,
            'backup.archive_password' => 'kata-sandi-uji',
            'backup.env_path' => $envPath,
        ]);

        $manager = User::factory()->create(['role' => 'manager']);

        try {
            $this->actingAs($manager)->postJson('/api/backups')
                ->assertStatus(201)
                ->assertJsonPath('data.has_config_backup', true);

            $backup = Backup::query()->firstOrFail();

            $this->assertNotNull($backup->config_path);
            Storage::disk('r2_backup')->assertExists($backup->config_path);

            $raw = (string) Storage::disk('r2_backup')->get($backup->config_path);
            $this->assertStringNotContainsString('sangat-rahasia', $raw);

            $payload = json_decode($raw, true);
            $this->assertIsArray($payload);
            $this->assertSame('aes-256-gcm', $payload['cipher']);

            $decrypt = fn (string $password): string|false => openssl_decrypt(
                base64_decode($payload['data']),
                'aes-256-gcm',
                hash('sha256', $password, true),
                OPENSSL_RAW_DATA,
                base64_decode($payload['iv']),
                base64_decode($payload['tag'])
            );

            $this->assertSame(
                "APP_KEY=base64:rahasia-app\nDB_PASSWORD=sangat-rahasia\n",
                $decrypt('kata-sandi-uji')
            );
            $this->assertFalse($decrypt('kata-sandi-salah'));
        } finally {
            @unlink($envPath);
        }
    }
}
