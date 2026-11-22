// مخاطبین و اتصال گوگل — از endpoints.ts جدا شده (طرح تقسیم، ردیف ۱۵)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { Contact } from "../types";
// ---------------- مخاطبین ----------------

export async function fetchContacts(q?: string): Promise<Contact[]> {
  const data = await apiGet<{ contacts: Contact[] }>("/api/contacts", {
    query: q ? { q } : undefined,
  });
  return data.contacts;
}

export type ContactInput = {
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
};

export async function createContact(input: ContactInput): Promise<Contact> {
  const data = await apiPost<{ contact: Contact }>("/api/contacts", input);
  return data.contact;
}

export async function updateContact(id: string, patch: Partial<ContactInput>): Promise<Contact> {
  const data = await apiPatch<{ contact: Contact }>(`/api/contacts/${id}`, patch);
  return data.contact;
}

export async function deleteContact(id: string): Promise<void> {
  await apiDelete(`/api/contacts/${id}`);
}

export interface ImportPreviewItem extends ContactInput {
  duplicateOf?: string | null;
}

export async function previewContactImport(
  items: ContactInput[],
): Promise<{ items: ImportPreviewItem[] }> {
  return apiPost("/api/contacts/import", { mode: "preview", items });
}

export async function commitContactImport(
  items: (ContactInput & { selected?: boolean })[],
  opts?: { skipDuplicates?: boolean },
): Promise<{ created: number; updated: number; skipped: number }> {
  return apiPost("/api/contacts/import", {
    mode: "commit",
    items,
    ...(opts?.skipDuplicates !== undefined ? { skipDuplicates: opts.skipDuplicates } : {}),
  });
}

// ---------------- اتصال گوگل (اختیاری) ----------------

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  notConfiguredMessage: string | null;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  return apiGet<GoogleStatus>("/api/contacts/google");
}

export async function googleConnectUrl(origin: string): Promise<{ url: string }> {
  return apiPost("/api/contacts/google", { action: "connect-url", origin });
}

export async function googlePreview(): Promise<{ items: ContactInput[]; count: number }> {
  return apiPost("/api/contacts/google", { action: "preview" });
}

export async function googleDisconnect(): Promise<void> {
  await apiPost("/api/contacts/google", { action: "disconnect" });
}

