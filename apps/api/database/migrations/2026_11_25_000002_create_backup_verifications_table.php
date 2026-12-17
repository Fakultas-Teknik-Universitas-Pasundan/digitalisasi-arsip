<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('backup_verifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('backup_id')->constrained('backups')->cascadeOnDelete();
            $table->string('status');
            $table->text('message')->nullable();
            $table->json('row_counts')->nullable();
            $table->decimal('duration_seconds', 8, 2)->nullable();
            $table->foreignId('triggered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['backup_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('backup_verifications');
    }
};
