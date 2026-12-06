-- CreateTable
CREATE TABLE "classification_mappings" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "source_value" TEXT NOT NULL,
    "profession_id" TEXT,
    "industry_id" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classification_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "classification_mappings_source_idx" ON "classification_mappings"("source");

-- CreateIndex
CREATE UNIQUE INDEX "classification_mappings_source_source_value_key" ON "classification_mappings"("source", "source_value");
