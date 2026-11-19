-- CreateEnum
CREATE TYPE "StatisticsFieldKind" AS ENUM ('number', 'text');

-- CreateTable
CREATE TABLE "statistics_templates" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "unitLabel" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "publishedById" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statistics_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statistics_template_nodes" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "parentId" TEXT,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "introducedInVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_template_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statistics_template_fields" (
    "id" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "StatisticsFieldKind" NOT NULL DEFAULT 'number',
    "required" BOOLEAN NOT NULL DEFAULT true,
    "hint" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_template_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statistics_entries" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "period" TEXT NOT NULL,
    "pathTitles" JSONB NOT NULL,
    "values" JSONB NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statistics_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statistics_entry_batches" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_entry_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "statistics_templates_id_unitId_key" ON "statistics_templates"("id", "unitId");

-- CreateIndex
CREATE INDEX "statistics_templates_unitId_updatedAt_idx" ON "statistics_templates"("unitId", "updatedAt");

-- CreateIndex
CREATE INDEX "statistics_template_nodes_templateId_parentId_position_idx" ON "statistics_template_nodes"("templateId", "parentId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "statistics_template_fields_nodeId_key_key" ON "statistics_template_fields"("nodeId", "key");

-- CreateIndex
CREATE INDEX "statistics_template_fields_nodeId_position_idx" ON "statistics_template_fields"("nodeId", "position");

-- CreateIndex
CREATE INDEX "statistics_entries_templateId_period_idx" ON "statistics_entries"("templateId", "period");

-- CreateIndex
CREATE INDEX "statistics_entries_unitId_period_idx" ON "statistics_entries"("unitId", "period");

-- CreateIndex
CREATE INDEX "statistics_entries_nodeId_period_idx" ON "statistics_entries"("nodeId", "period");

-- CreateIndex
CREATE UNIQUE INDEX "statistics_entry_batches_actorId_requestKey_key" ON "statistics_entry_batches"("actorId", "requestKey");

-- CreateIndex
CREATE INDEX "statistics_entry_batches_templateId_period_idx" ON "statistics_entry_batches"("templateId", "period");

-- AddForeignKey
ALTER TABLE "statistics_templates" ADD CONSTRAINT "statistics_templates_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_templates" ADD CONSTRAINT "statistics_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_templates" ADD CONSTRAINT "statistics_templates_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_template_nodes" ADD CONSTRAINT "statistics_template_nodes_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "statistics_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_template_nodes" ADD CONSTRAINT "statistics_template_nodes_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "statistics_template_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_template_fields" ADD CONSTRAINT "statistics_template_fields_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "statistics_template_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_entries" ADD CONSTRAINT "statistics_entries_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "statistics_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_entries" ADD CONSTRAINT "statistics_entries_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_entries" ADD CONSTRAINT "statistics_entries_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "statistics_template_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_entries" ADD CONSTRAINT "statistics_entries_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_entry_batches" ADD CONSTRAINT "statistics_entry_batches_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
