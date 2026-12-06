-- CreateTable
CREATE TABLE "classification_corrections" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "field" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT NOT NULL,
    "corrected_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classification_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "classification_corrections_job_id_created_at_idx" ON "classification_corrections"("job_id", "created_at");
