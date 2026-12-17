<?php

namespace Tests\Feature;

use App\Models\Backup;
use App\Models\Notification;
use App\Models\User;
use App\Services\BackupService;
use App\Services\BackupVerificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BackupVerificationTest extends TestCase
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
            'backup.include_files' => false,
            'backup.include_env' => false,
            'backup.verify_tables' => ['users', 'documents', 'notifications'],
        ]);

        Storage::fake('r2');
        Storage::fake('r2_backup');
    }

    private function createBackup(): Backup
    {
        return app(BackupService::class)->run();
    }

    public function test_verify_restores_latest_backup_and_compares_row_counts(): void
    {
        User::factory()->count(3)->create();
        $this->createBackup();

        $this->artisan('backup:verify')->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 0);
        $this->assertDatabaseHas('backup_verifications', [
            'status' => 'passed',
            'triggered_by' => null,
        ]);
    }

    public function test_verify_uses_explicit_backup_option(): void
    {
        User::factory()->create();

        $staleBackup = Backup::create([
            'filename' => 'backup-lama',
            'disk' => 'r2_backup',
            'path' => 'backups/db/2020/01/backup-lama.sql.gz',
            'status' => Backup::STATUS_COMPLETED,
            'checksum' => str_repeat('a', 64),
            'started_at' => now()->subDay(),
            'finished_at' => now()->subDay(),
        ]);

        $this->createBackup();

        // Default memakai backup sukses terbaru; --backup memakai baris lama
        // yang objeknya tidak ada sehingga harus gagal.
        $this->artisan('backup:verify')->assertExitCode(0);
        $this->artisan('backup:verify', ['--backup' => $staleBackup->id])->assertExitCode(1);
    }

    public function test_verify_fails_and_notifies_when_checksum_does_not_match(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        $backup = $this->createBackup();

        Storage::disk('r2_backup')->put($backup->path, 'arsip-rusak');

        $this->artisan('backup:verify')->assertExitCode(1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Verifikasi Backup Gagal',
            'type' => 'danger',
        ]);

        $this->assertDatabaseHas('backup_verifications', [
            'backup_id' => $backup->id,
            'status' => 'failed',
        ]);
    }

    public function test_verify_fails_when_backup_object_is_missing(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        $backup = $this->createBackup();

        Storage::disk('r2_backup')->delete($backup->path);

        $this->artisan('backup:verify')->assertExitCode(1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Verifikasi Backup Gagal',
        ]);
    }

    public function test_verify_fails_when_no_successful_backup_exists(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->artisan('backup:verify')->assertExitCode(1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Verifikasi Backup Gagal',
            'type' => 'danger',
        ]);
    }

    public function test_verify_detects_row_count_mismatch_against_current_database(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        $this->createBackup();

        // Data bertambah setelah backup dibuat: hasil restore harus terdeteksi
        // berbeda dari database aktif.
        User::factory()->create();

        $this->artisan('backup:verify')->assertExitCode(1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $manager->id,
            'title' => 'Verifikasi Backup Gagal',
        ]);

        $notification = Notification::query()
            ->where('title', 'Verifikasi Backup Gagal')
            ->firstOrFail();

        $this->assertStringContainsString('users', $notification->message);
    }

    public function test_verify_can_skip_notifications(): void
    {
        User::factory()->create(['role' => 'manager']);
        $backup = $this->createBackup();

        Storage::disk('r2_backup')->put($backup->path, 'arsip-rusak');

        $this->artisan('backup:verify', ['--no-notify' => true])->assertExitCode(1);

        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_split_statements_keeps_semicolons_inside_strings(): void
    {
        $service = app(BackupVerificationService::class);

        $statements = $service->splitStatements(
            "INSERT INTO \"t\" VALUES ('a;b');\n-- komentar; diabaikan\nINSERT INTO \"t\" VALUES ('it''s');\nCREATE TABLE \"t\" (\"id\" integer);"
        );

        $this->assertCount(3, $statements);
        $this->assertSame("INSERT INTO \"t\" VALUES ('a;b')", $statements[0]);
        $this->assertSame("INSERT INTO \"t\" VALUES ('it''s')", $statements[1]);
        $this->assertSame('CREATE TABLE "t" ("id" integer)', $statements[2]);
    }
}
