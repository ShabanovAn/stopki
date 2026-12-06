-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "jobs_published_at_idx" ON "jobs"("published_at");
