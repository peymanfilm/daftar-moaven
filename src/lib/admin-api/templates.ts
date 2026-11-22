// الگوهای رویداد پرتکرار — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { MeetingTemplate } from "../types";

// ---------------- الگوهای رویداد پرتکرار (ثبت سریع با تاریخ نامنظم) ----------------

export async function fetchMeetingTemplates(q?: string): Promise<MeetingTemplate[]> {
  const data = await apiGet<{ templates: MeetingTemplate[] }>(
    "/api/meetings/templates" + (q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""),
  );
  return data.templates;
}

export type MeetingTemplateInput = Omit<
  MeetingTemplate,
  "id" | "createdById" | "createdByName" | "lastUsedAt" | "createdAt" | "participants" | "guests"
> & {
  participants?: { userId: string; role?: MeetingTemplate["participants"][number]["role"] }[];
  guests?: Array<Omit<MeetingTemplate["guests"][number], "id"> & { id?: string }>;
};

export async function createMeetingTemplate(input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPost<{ template: MeetingTemplate }>("/api/meetings/templates", input);
  return data.template;
}

export async function updateMeetingTemplate(id: string, input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPatch<{ template: MeetingTemplate }>(`/api/meetings/templates/${id}`, input);
  return data.template;
}

export async function deleteMeetingTemplate(id: string): Promise<void> {
  await apiDelete(`/api/meetings/templates/${id}`);
}

/** ثبت استفاده از الگو — برای مرتب‌سازی فهرست بر اساس کاربرد واقعی (بی‌صدا) */
export async function touchMeetingTemplate(id: string): Promise<void> {
  try {
    await apiPost(`/api/meetings/templates/${id}/touch`, {});
  } catch {
    /* ثبت استفاده بحرانی نیست */
  }
}

