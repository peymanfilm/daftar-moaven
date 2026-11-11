-- CreateTable
CREATE TABLE "meeting_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "MeetingType" NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "location" TEXT NOT NULL,
    "locationAddress" TEXT,
    "locationNotes" TEXT,
    "agenda" TEXT,
    "mealEnabled" BOOLEAN NOT NULL DEFAULT false,
    "mealType" "MealType",
    "mealNotes" TEXT,
    "term" TEXT,
    "courseName" TEXT,
    "participants" JSONB NOT NULL DEFAULT '[]',
    "guests" JSONB NOT NULL DEFAULT '[]',
    "organizerUnitId" TEXT,
    "hostUnitId" TEXT,
    "relatedUnitIds" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "meeting_templates_createdById_idx" ON "meeting_templates"("createdById");

-- AddForeignKey
ALTER TABLE "meeting_templates" ADD CONSTRAINT "meeting_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

