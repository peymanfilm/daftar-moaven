// کاربران پنل و دفترچهٔ مخاطبین + اتصال گوگل — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { ServerRole, ServerUser } from "../endpoints";
import type { Contact } from "../types";

// ---------------- کاربران ----------------

export async function deleteUser(id: string): Promise<{ mode: "deleted" | "archived"; references: number }> {
  return apiDelete<{ mode: "deleted" | "archived"; references: number }>(`/api/users/${id}`);
}

export async function restoreUser(id: string): Promise<ServerUser> {
  const data = await apiPost<{ user: ServerUser }>(`/api/users/${id}/restore`);
  return data.user;
}

export async function fetchAllUsers(includeDeleted = false): Promise<ServerUser[]> {
  const data = await apiGet<{ users: ServerUser[] }>("/api/users", {
    query: { includeInactive: "true", ...(includeDeleted ? { includeDeleted: "true" } : {}) },
  });
  return data.users;
}

export interface UserInput {
  name: string;
  roleTitle: string;
  userRole: ServerRole;
  username: string;
  phone: string;
  color: string;
  photo?: string | null;
  password?: string;
  outOfOffice?: boolean;
  isActive?: boolean;
}

export async function createUser(input: UserInput): Promise<ServerUser> {
  const data = await apiPost<{ user: ServerUser }>("/api/users", input);
  return data.user;
}

export async function updateUser(id: string, patch: Partial<UserInput>): Promise<ServerUser> {
  const data = await apiPatch<{ user: ServerUser }>(`/api/users/${id}`, patch);
  return data.user;
}


// ---------------- مخاطبین (دفترچهٔ سازمانی) ----------------

export async function fetchContacts(q?: string): Promise<Contact[]> {
  const data = await apiGet<{ contacts: Contact[] }>("/api/contacts", {
    query: q ? { q } : undefined,
  });
  return data.contacts;
}

export interface ContactInput {
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
}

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

export async function previewContactImport(items: ContactInput[]): Promise<{ items: ImportPreviewItem[] }> {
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

// ---------------- اتصال گوگل (اختیاری — با پیکربندی سرور فعال می‌شود) ----------------

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  notConfiguredMessage: string | null;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  return apiGet<GoogleStatus>("/api/contacts/google");
}

export async function googleConnectUrl(origin: string): Promise<{ url: string }> {
  return apiPost<{ url: string }>("/api/contacts/google", { action: "connect-url", origin });
}

export async function googlePreview(): Promise<{ items: ContactInput[]; count: number }> {
  return apiPost<{ items: ContactInput[]; count: number }>("/api/contacts/google", { action: "preview" });
}

export async function googleDisconnect(): Promise<void> {
  await apiPost("/api/contacts/google", { action: "disconnect" });
}

