-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "premium" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "sources" ADD COLUMN     "config" JSONB,
ADD COLUMN     "premium" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "schedule_minutes" INTEGER,
ADD COLUMN     "trusted" BOOLEAN NOT NULL DEFAULT false;
