-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "classification_source" TEXT,
ADD COLUMN     "industry_confidence" DOUBLE PRECISION,
ADD COLUMN     "industry_id" TEXT,
ADD COLUMN     "profession_confidence" DOUBLE PRECISION,
ADD COLUMN     "profession_id" TEXT;

-- CreateTable
CREATE TABLE "professions" (
    "id" TEXT NOT NULL,
    "name_ru" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "professions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "industries" (
    "id" TEXT NOT NULL,
    "name_ru" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "industries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "jobs_profession_id_idx" ON "jobs"("profession_id");

-- CreateIndex
CREATE INDEX "jobs_industry_id_idx" ON "jobs"("industry_id");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "professions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_industry_id_fkey" FOREIGN KEY ("industry_id") REFERENCES "industries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
