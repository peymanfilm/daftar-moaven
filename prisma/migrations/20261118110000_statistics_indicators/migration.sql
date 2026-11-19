CREATE UNIQUE INDEX "statistics_topics_id_unitId_key" ON "statistics_topics"("id", "unitId");
CREATE TABLE "statistics_indicators" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "definition" TEXT NOT NULL,
  "unitLabel" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "statistics_topic_indicators" (
  "topicId" TEXT NOT NULL PRIMARY KEY,
  "unitId" TEXT NOT NULL,
  "indicatorId" TEXT NOT NULL,
  CONSTRAINT "statistics_topic_indicators_topicId_unitId_fkey" FOREIGN KEY ("topicId", "unitId") REFERENCES "statistics_topics"("id", "unitId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "statistics_topic_indicators_indicatorId_fkey" FOREIGN KEY ("indicatorId") REFERENCES "statistics_indicators"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "statistics_topic_indicators_indicatorId_unitId_key" ON "statistics_topic_indicators"("indicatorId", "unitId");
CREATE UNIQUE INDEX "statistics_topic_indicators_topicId_unitId_key" ON "statistics_topic_indicators"("topicId", "unitId");
