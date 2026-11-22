// اعتبارسنجی متنی طراح قالب — از StatisticsTemplateDesigner جدا شده (طرح تقسیم).
import { hasDuplicateSibling, type TemplateNode } from "@/lib/statistics-template";
import type { DraftNode } from "./meta";

/** پیام نخست عنوان تکراری در یک سطح — رشتهٔ خالی یعنی مشکلی نیست */
export function findDuplicateTitleMessage(nodes: DraftNode[]): string {
  for (const node of nodes) {
    if (hasDuplicateSibling(nodes as TemplateNode[], node.parentId, node.title, node.id)) {
      return `عنوان «${node.title}» در همین سطح تکراری است`;
    }
  }
  return "";
}
