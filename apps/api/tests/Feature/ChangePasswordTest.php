<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ChangePasswordTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $password = 'password'): User
    {
        $user = User::factory()->create();
        $user->forceFill(['password' => Hash::make($password)])->save();

        return $user;
    }

    public function test_user_can_change_password(): void
    {
        $user = $this->makeUser('password');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'password',
                'password' => 'PasswordBaru123',
                'password_confirmation' => 'PasswordBaru123',
            ]);

        $response->assertOk()
            ->assertJson(['message' => 'Password berhasil diubah.']);

        $this->assertTrue(Hash::check('PasswordBaru123', $user->fresh()->password));
    }

    public function test_change_password_is_recorded_in_audit_log(): void
    {
        $user = $this->makeUser('password');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'password',
                'password' => 'PasswordBaru123',
                'password_confirmation' => 'PasswordBaru123',
            ])
            ->assertOk();

        $log = AuditLog::where('action', 'change_password')->latest('id')->first();

        $this->assertNotNull($log);
        $this->assertEquals($user->id, $log->user_id);
        $this->assertStringContainsString($user->name, $log->description);
    }

    public function test_change_password_fails_when_current_password_is_wrong(): void
    {
        $user = $this->makeUser('password');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'salah',
                'password' => 'PasswordBaru123',
                'password_confirmation' => 'PasswordBaru123',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['current_password'])
            ->assertJsonPath('errors.current_password.0', 'Password lama tidak sesuai.');

        $this->assertTrue(Hash::check('password', $user->fresh()->password));
        $this->assertDatabaseMissing('audit_logs', [
            'action' => 'change_password',
            'user_id' => $user->id,
        ]);
    }

    public function test_change_password_requires_all_fields(): void
    {
        $user = $this->makeUser();

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['current_password', 'password']);
    }

    public function test_new_password_must_be_at_least_eight_characters(): void
    {
        $user = $this->makeUser('password');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'password',
                'password' => 'pendek',
                'password_confirmation' => 'pendek',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password'])
            ->assertJsonPath('errors.password.0', 'Password baru minimal 8 karakter.');
    }

    public function test_new_password_must_match_confirmation(): void
    {
        $user = $this->makeUser('password');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'password',
                'password' => 'PasswordBaru123',
                'password_confirmation' => 'PasswordLain123',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    public function test_new_password_must_differ_from_current_password(): void
    {
        $user = $this->makeUser('password');

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/change-password', [
                'current_password' => 'password',
                'password' => 'password',
                'password_confirmation' => 'password',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password'])
            ->assertJsonPath('errors.password.0', 'Password baru harus berbeda dari password lama.');
    }

    public function test_guest_cannot_change_password(): void
    {
        $this->postJson('/api/auth/change-password', [
            'current_password' => 'password',
            'password' => 'PasswordBaru123',
            'password_confirmation' => 'PasswordBaru123',
        ])->assertUnauthorized();
    }
}
