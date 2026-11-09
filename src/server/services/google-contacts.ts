// اتصال اختیاری به مخاطبین گوگل (People API)
//
// پیش‌نیازها — تا زمان پیکربندی، این قابلیت «غیرعملیاتی» اعلام می‌شود و UI هم
// پیام شفاف نشان می‌دهد (نه شبیه‌سازی اتصال):
//   GOOGLE_CLIENT_ID      — OAuth 2.0 Client ID (Google Cloud Console)
//   GOOGLE_CLIENT_SECRET  — Client Secret
//   Authorized redirect URI در کنسول گوگل باید «{origin}/api/contacts/google/callback» باشد.
//
// اصول: دسترسی فقط با اقدام و رضایت صریح کاربر؛ فقط خواندن (contacts.readonly)؛
// ورود یک‌باره با پیش‌نمایش و انتخاب کاربر — همگام‌سازی دائمی فعال نمی‌شود.

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

const SCOPE = "https://www.googleapis.com/auth/contacts.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const PEOPLE_URL = "https://people.googleapis.com/v1/people/me/connections";

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function googleNotConfiguredError(): string {
  return "اتصال گوگل پیکربندی نشده است — GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET در سرور تنظیم شود";
}

/** توکن ذخیره‌شدهٔ اتصال (AppSetting singleton) */
async function readToken(): Promise<{ refreshToken?: string; state?: string } | null> {
  const row = await prisma.appSetting.findUnique({ where: { id: "global" } });
  const raw = row?.googleContactsToken as { refreshToken?: string; state?: string } | null | undefined;
  return raw ?? null;
}

async function writeToken(data: { refreshToken?: string; state?: string } | null): Promise<void> {
  await prisma.appSetting.update({
    where: { id: "global" },
    data: { googleContactsToken: data === null ? Prisma.JsonNull : (data as Prisma.InputJsonValue) },
  });
}

export async function isConnected(): Promise<boolean> {
  const t = await readToken();
  return Boolean(t?.refreshToken);
}

export async function disconnect(): Promise<void> {
  await writeToken(null);
}

/** URL صفحهٔ رضایت گوگل — state برای محافظت CSRF در دیتابیس ثبت می‌شود */
export async function buildAuthUrl(origin: string): Promise<string> {
  if (!isGoogleConfigured()) throw new Error(googleNotConfiguredError());
  const redirectUri = `${origin}/api/contacts/google/callback`;
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  await writeToken({ ...(await readToken()), state });
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/** تبادل کد authorization با توکن‌ها — refresh token ذخیره می‌شود */
export async function handleCallback(code: string, state: string, origin: string): Promise<void> {
  const stored = await readToken();
  if (!stored?.state || stored.state !== state) {
    throw new Error("state نامعتبر است — درخواست اتصال از این سرور صادر نشده");
  }
  const redirectUri = `${origin}/api/contacts/google/callback`;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error("تبادل توکن با گوگل ناموفق بود");
  const body = (await res.json()) as { refresh_token?: string; access_token?: string };
  if (!body.refresh_token) throw new Error("گوگل refresh token نداد — با prompt=consent دوباره متصل شوید");
  await writeToken({ refreshToken: body.refresh_token });
}

/** access token تازه از refresh token */
async function getAccessToken(): Promise<string> {
  const t = await readToken();
  if (!t?.refreshToken) throw new Error("اتصال گوگل برقرار نیست");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      refresh_token: t.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error("تمدید توکن گوگل ناموفق بود — دوباره متصل شوید");
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error("توکن دسترسی از گوگل دریافت نشد");
  return body.access_token;
}

/** خواندن مخاطبین گوگل — خروجی: اقلام پیش‌نمایش برای انتخاب کاربر */
export async function fetchGoogleContacts(): Promise<
  { name: string; mobile: string | null; position: string | null; org: string | null; notes: string | null }[]
> {
  const token = await getAccessToken();
  const out: { name: string; mobile: string | null; position: string | null; org: string | null; notes: string | null }[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      personFields: "names,phoneNumbers,organizations,biography",
      pageSize: "200",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${PEOPLE_URL}?${params.toString()}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`People API پاسخ ${res.status} داد`);
    const body = (await res.json()) as {
      connections?: {
        names?: { displayName?: string; givenName?: string; familyName?: string }[];
        phoneNumbers?: { value?: string }[];
        organizations?: { name?: string; title?: string }[];
        biography?: { value?: string }[];
      }[];
      nextPageToken?: string;
    };
    for (const c of body.connections ?? []) {
      const name =
        c.names?.[0]?.displayName ??
        [c.names?.[0]?.givenName, c.names?.[0]?.familyName].filter(Boolean).join(" ").trim();
      if (!name) continue;
      out.push({
        name,
        mobile: c.phoneNumbers?.[0]?.value ?? null,
        position: c.organizations?.[0]?.title ?? null,
        org: c.organizations?.[0]?.name ?? null,
        notes: c.biography?.[0]?.value ?? null,
      });
    }
    pageToken = body.nextPageToken;
  } while (pageToken);

  return out;
}
