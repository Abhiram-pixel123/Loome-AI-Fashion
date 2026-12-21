-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "attachment_file_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mfa_backup_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "mfa_enabled_at" TIMESTAMP(3),
ADD COLUMN     "mfa_last_step" INTEGER,
ADD COLUMN     "mfa_pending_secret_enc" TEXT;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_attachment_file_id_fkey" FOREIGN KEY ("attachment_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

