-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('api', 'rss', 'telegram', 'website', 'manual', 'partner');

-- CreateEnum
CREATE TYPE "SourceStatus" AS ENUM ('draft', 'active', 'paused', 'degraded', 'blocked', 'retired');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('draft', 'pending_moderation', 'active', 'stale', 'closed', 'removed', 'under_review');

-- CreateEnum
CREATE TYPE "JobOwnerType" AS ENUM ('platform', 'external');

-- CreateEnum
CREATE TYPE "WorkMode" AS ENUM ('office', 'hybrid', 'remote');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('full_time', 'part_time', 'contract', 'internship', 'freelance');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('intern', 'junior', 'middle', 'senior', 'lead', 'executive');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "desired_titles" TEXT[],
    "skills" TEXT[],
    "city" TEXT,
    "country_code" CHAR(2),
    "work_modes" "WorkMode"[],
    "salary_min" INTEGER,
    "salary_max" INTEGER,
    "salary_currency" CHAR(3) NOT NULL DEFAULT 'RUB',
    "experience_years" DECIMAL(4,1),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sources" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL,
    "status" "SourceStatus" NOT NULL DEFAULT 'draft',
    "url" TEXT,
    "access_basis" TEXT,
    "trust_score" DECIMAL(3,2) NOT NULL DEFAULT 0.5,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "owner_type" "JobOwnerType" NOT NULL DEFAULT 'external',
    "title" TEXT NOT NULL,
    "title_normalized" TEXT NOT NULL,
    "company_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "salary_min" INTEGER,
    "salary_max" INTEGER,
    "salary_currency" CHAR(3),
    "is_salary_negotiable" BOOLEAN NOT NULL DEFAULT false,
    "location_city" TEXT,
    "country_code" CHAR(2),
    "work_mode" "WorkMode",
    "employment_type" "EmploymentType",
    "experience_level" "ExperienceLevel",
    "skills" TEXT[],
    "published_at" TIMESTAMP(3),
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_checked_at" TIMESTAMP(3),
    "status" "JobStatus" NOT NULL DEFAULT 'active',
    "quality_score" DECIMAL(4,3) NOT NULL DEFAULT 0.7,
    "data_origin" TEXT NOT NULL DEFAULT 'live',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_sources" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "external_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sources_slug_key" ON "sources"("slug");

-- CreateIndex
CREATE INDEX "jobs_status_published_at_idx" ON "jobs"("status", "published_at");

-- CreateIndex
CREATE INDEX "job_sources_job_id_idx" ON "job_sources"("job_id");

-- CreateIndex
CREATE UNIQUE INDEX "job_sources_source_id_external_id_key" ON "job_sources"("source_id", "external_id");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_sources" ADD CONSTRAINT "job_sources_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_sources" ADD CONSTRAINT "job_sources_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
