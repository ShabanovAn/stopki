-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationStatus" ADD VALUE 'viewed';
ALTER TYPE "ApplicationStatus" ADD VALUE 'invited';
ALTER TYPE "ApplicationStatus" ADD VALUE 'rejected';
ALTER TYPE "ApplicationStatus" ADD VALUE 'hired';

-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "cover_letter_id" UUID,
ADD COLUMN     "employer_viewed_at" TIMESTAMP(3),
ADD COLUMN     "redirected_at" TIMESTAMP(3),
ADD COLUMN     "resume_id" UUID,
ADD COLUMN     "source_url" TEXT;

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "contact_telegram" TEXT;

-- CreateTable
CREATE TABLE "cover_letters" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cover_letters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cover_letters_user_id_updated_at_idx" ON "cover_letters"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "applications_job_id_status_idx" ON "applications"("job_id", "status");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "resumes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_cover_letter_id_fkey" FOREIGN KEY ("cover_letter_id") REFERENCES "cover_letters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cover_letters" ADD CONSTRAINT "cover_letters_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
