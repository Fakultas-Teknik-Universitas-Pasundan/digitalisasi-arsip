<?php

namespace Tests\Feature;

use App\Models\Backup;
use App\Models\User;
use App\Services\BackupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BackupVerificationApiTest extends TestCase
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

    public function test_manager_can_verify_latest_backup(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        User::factory()->count(2)->create();
        $backup = $this->createBackup();

        $response = $this->actingAs($manager, 'sanctum')
            ->postJson('/api/backups/verify');

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'passed')
            ->assertJsonPath('data.backup.id', $backup->id)
            ->assertJsonPath('data.row_counts.users.source', $response->json('data.row_counts.users.restored'));

        $this->assertDatabaseHas('backup_verifications', [
            'backup_id' => $backup->id,
            'status' => 'passed',
            'triggered_by' => $manager->id,
        ]);
    }

    public function test_latest_verification_endpoint_returns_last_result(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        $this->createBackup();

        $this->actingAs($manager, 'sanctum')->postJson('/api/backups/verify')->assertStatus(200);

        $response = $this->actingAs($manager, 'sanctum')
            ->getJson('/api/backups/verifications/latest');

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'passed')
            ->assertJsonPath('data.backup.filename', Backup::query()->firstOrFail()->filename)
            ->assertJsonPath('data.triggered_by.id', $manager->id);
    }

    public function test_latest_verification_endpoint_returns_null_when_never_verified(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager, 'sanctum')
            ->getJson('/api/backups/verifications/latest')
            ->assertStatus(200)
            ->assertJsonPath('data', null);
    }

    public function test_failed_verification_is_recorded_and_returned(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);
        $backup = $this->createBackup();

        Storage::disk('r2_backup')->put($backup->path, 'arsip-rusak');

        $response = $this->actingAs($manager, 'sanctum')
            ->postJson('/api/backups/verify');

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'failed')
            ->assertJsonPath('data.backup.id', $backup->id);

        $this->assertStringContainsString('Checksum', (string) $response->json('data.message'));

        $this->assertDatabaseHas('backup_verifications', [
            'backup_id' => $backup->id,
            'status' => 'failed',
        ]);

        $this->actingAs($manager, 'sanctum')
            ->getJson('/api/backups/verifications/latest')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'failed');
    }

    public function test_verification_requires_a_completed_backup(): void
    {
        $manager = User::factory()->create(['role' => 'manager']);

        $this->actingAs($manager, 'sanctum')
            ->postJson('/api/backups/verify')
            ->assertStatus(422);
    }

    public function test_non_manager_cannot_verify_backup(): void
    {
        $qc = User::factory()->create(['role' => 'qc']);
        $this->createBackup();

        $this->actingAs($qc, 'sanctum')
            ->postJson('/api/backups/verify')
            ->assertStatus(403);

        $this->actingAs($qc, 'sanctum')
            ->getJson('/api/backups/verifications/latest')
            ->assertStatus(403);
    }
}
