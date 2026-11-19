CREATE TABLE "statistics_template_revisions" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "unitLabel" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT NOT NULL,

    CONSTRAINT "statistics_template_revisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "statistics_template_revisions_templateId_version_key"
    ON "statistics_template_revisions"("templateId", "version");
CREATE INDEX "statistics_template_revisions_templateId_publishedAt_idx"
    ON "statistics_template_revisions"("templateId", "publishedAt");

ALTER TABLE "statistics_template_revisions"
    ADD CONSTRAINT "statistics_template_revisions_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "statistics_templates"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "statistics_template_revisions"
    ADD CONSTRAINT "statistics_template_revisions_publishedById_fkey"
    FOREIGN KEY ("publishedById") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "statistics_template_revisions" (
    "id", "templateId", "version", "title", "unitLabel", "description", "snapshot", "publishedAt", "publishedById"
)
SELECT
    'str_' || md5(t."id" || ':' || t."version"),
    t."id",
    t."version",
    t."title",
    t."unitLabel",
    t."description",
    jsonb_build_object(
      'nodes', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', n."id", 'parentId', n."parentId", 'title', n."title", 'position', n."position",
          'fields', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'key', f."key", 'label', f."label", 'kind', f."kind", 'required', f."required",
              'hint', f."hint", 'position', f."position"
            ) ORDER BY f."position", f."createdAt")
            FROM "statistics_template_fields" f WHERE f."nodeId" = n."id"
          ), '[]'::jsonb)
        ) ORDER BY n."position", n."createdAt")
        FROM "statistics_template_nodes" n WHERE n."templateId" = t."id"
      ), '[]'::jsonb)
    ),
    COALESCE(t."publishedAt", t."updatedAt"),
    COALESCE(t."publishedById", t."createdById")
FROM "statistics_templates" t
WHERE t."version" > 0;
