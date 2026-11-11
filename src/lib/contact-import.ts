// ابزار ورود مخاطبین از فایل (CSV/vCard) و انتخاب از مخاطبین گوشی
//
// پشتیبانی مرورگر از Contact Picker API فقط در Chrome اندروید (و برخی
// WebViewها) وجود دارد؛ این ماژول تشخیص قابلیت را فراهم می‌کند تا در
// محیط‌های فاقد پشتیبانی، جایگزین‌ها پیشنهاد شود و وعدهٔ دروغ داده نشود.

import type { ContactInput } from "./types-extra";

// ---------------- تشخیص پشتیبانی مرورگر ----------------

interface ContactsManager {
  select: (props: string[], opts?: { multiple?: boolean }) => Promise<Partial<Record<string, (string | undefined)[]>>[]>;
}

/** آیا مرورگر انتخاب مخاطبین گوشی را پشتیبانی می‌کند؟ */
export function isContactPickerSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { contacts?: ContactsManager };
  return Boolean(nav.contacts?.select);
}

// ---------------- مسیر بومی (APK اندروید — Capacitor) ----------------

/**
 * فهرست کامل مخاطبین گوشی — فقط در نسخهٔ بومی (APK).
 * در WebView کاپَسیتور، Contact Picker API مرورگر کار نمی‌کند (خطای
 * «unable to open a contact selector»)؛ به همین دلیل از پلاگین بومی
 * @capacitor-community/contacts استفاده می‌شود و انتخاب چندتایی با
 * شیت درون‌اپی (DeviceContactsSheet) انجام می‌گیرد.
 */
export async function listDeviceContacts(): Promise<ContactInput[]> {
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return [];

  const { Contacts } = await import("@capacitor-community/contacts");
  let perm = await Contacts.checkPermissions();
  if (perm.contacts !== "granted") {
    perm = await Contacts.requestPermissions();
  }
  if (perm.contacts !== "granted") {
    throw new Error("اجازهٔ دسترسی به مخاطبین داده نشد — از تنظیمات اندروید → مجوزها، دسترسی مخاطبین را فعال کنید");
  }

  const { contacts } = await Contacts.getContacts({
    projection: { name: true, phones: true, organization: true },
  });

  const out: ContactInput[] = [];
  for (const c of contacts) {
    const name = c.name?.display?.trim() || [c.name?.given, c.name?.family].filter(Boolean).join(" ").trim();
    if (!name) continue;
    const phone = c.phones?.find((p) => p.isPrimary)?.number ?? c.phones?.[0]?.number ?? null;
    out.push({
      name,
      mobile: phone ? phone.replace(/[^\d+]/g, "") || null : null,
      position: c.organization?.jobTitle?.trim() || null,
      org: c.organization?.company?.trim() || null,
      notes: null,
    });
  }
  return out;
}

/**
 * انتخاب مخاطبین گوشی — فقط با اقدام صریح کاربر و فقط مخاطبین انتخاب‌شده
 * خوانده می‌شوند. اگر پشتیبانی نبود null برمی‌گردد.
 *
 * محدودیت مسیر وب (غیربومی — خارج از کنترل ما، فقط مستند می‌شود): در این
 * مسیر رابط انتخاب و «جستجوی داخل آن» رابط خودِ مرورگر/سیستم‌عامل است
 * (Contact Picker API) و اپلیکیشن هیچ دسترسی‌ای به UI آن ندارد؛ بنابراین
 * جستجوی داخلی‌اش (از جمله تطبیق شماره‌های ایرانی با پیش‌شمارهٔ ۰۰۹۸/۹۸)
 * قابل تغییر یا رفع اشکال نیست و تضمینی برای رفتارش نداریم. بهبود جستجو
 * فقط در مسیر بومی ممکن است — شیت درون‌اپی DeviceContactsSheet.
 */
export async function pickDeviceContacts(): Promise<ContactInput[] | null> {
  const nav = navigator as Navigator & { contacts?: ContactsManager };
  if (!nav.contacts?.select) return null;
  const picked = await nav.contacts.select(["name", "tel"], { multiple: true });
  const out: ContactInput[] = [];
  for (const c of picked) {
    const name = c.name?.[0]?.trim();
    if (!name) continue;
    out.push({
      name,
      mobile: c.tel?.[0] ?? null,
      position: null,
      org: null,
      notes: null,
    });
  }
  return out;
}

// ---------------- CSV ----------------

/** پارس سادهٔ CSV با پشتیبانی از نقل‌قول و جداکنندهٔ , یا ؛ */
function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const delimiter = (clean.split("\n")[0]?.match(/;/g)?.length ?? 0) > (clean.split("\n")[0]?.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cur.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i += 1;
      cur.push(field);
      rows.push(cur);
      cur = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** تبدیل ارقام فارسی/عربی به لاتین */
function enDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** پارس فایل CSV مخاطبین — ستون‌ها بر اساس هدر تشخیص داده می‌شوند */
export function parseContactsCsv(text: string): ContactInput[] {
  const rows = parseCsvRows(text);
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => enDigits(h).trim().toLowerCase());
  const idx = (...names: string[]) => header.findIndex((h) => names.some((n) => h === n || h.includes(n)));

  const iName = idx("نام", "name", "fullname", "full name");
  const iMobile = idx("موبایل", "همراه", "تلفن", "mobile", "phone", "tel");
  const iPosition = idx("سمت", "position", "title", "job");
  const iOrg = idx("سازمان", "واحد", "معاونت", "org", "organization", "company");
  const iNotes = idx("توضیح", "یادداشت", "note", "comment");

  const hasHeader = iName !== -1 || iMobile !== -1;
  const out: ContactInput[] = [];
  const dataRows = hasHeader ? rows.slice(1) : rows;
  for (const r of dataRows) {
    const name = (hasHeader && iName !== -1 ? r[iName] : r[0])?.trim();
    if (!name) continue;
    const mobileRaw = enDigits((hasHeader && iMobile !== -1 ? r[iMobile] : r[1]) ?? "");
    out.push({
      name,
      mobile: mobileRaw.trim() ? mobileRaw.replace(/[^\d+]/g, "") : null,
      position: (hasHeader && iPosition !== -1 ? r[iPosition]?.trim() : null) || null,
      org: (hasHeader && iOrg !== -1 ? r[iOrg]?.trim() : null) || null,
      notes: (hasHeader && iNotes !== -1 ? r[iNotes]?.trim() : null) || null,
    });
  }
  return out;
}

// ---------------- vCard ----------------

/** پارس vCard ( نسخه ۲.۱/۳/۴) — FN/N + TEL + ORG + TITLE */
export function parseVCard(text: string): ContactInput[] {
  const clean = text.replace(/^\uFEFF/, "");
  const cards = clean.split(/BEGIN:VCARD/i).slice(1);
  const out: ContactInput[] = [];

  for (const cardRaw of cards) {
    const card = cardRaw.split(/END:VCARD/i)[0] ?? "";
    const lines: { key: string; params: string[]; value: string }[] = [];
    // خطوط fold شده (CRLF + space) ادغام می‌شوند
    const unfolded = card.replace(/\r?\n[ \t]/g, "");
    for (const line of unfolded.split(/\r?\n/)) {
      const colon = line.indexOf(":");
      if (colon === -1) continue;
      const left = line.slice(0, colon);
      const value = line.slice(colon + 1).trim();
      if (!value) continue;
      const [keyPart, ...params] = left.split(";");
      lines.push({ key: keyPart.trim().toUpperCase(), params, value });
    }

    const fn = lines.find((l) => l.key === "FN")?.value;
    const nLine = lines.find((l) => l.key === "N")?.value;
    const name = (fn ?? (nLine ? nLine.split(";").filter(Boolean).reverse().join(" ") : "")).trim();
    if (!name) continue;

    const tel = lines
      .filter((l) => l.key === "TEL" || l.key.startsWith("TEL;") || l.key === "ITEM1.TEL" || l.key.startsWith("ITEM"))
      .map((l) => l.value)[0];
    const org = lines.find((l) => l.key === "ORG")?.value?.split(";")[0]?.trim() ?? null;
    const title = lines.find((l) => l.key === "TITLE")?.value?.trim() ?? null;
    const note = lines.find((l) => l.key === "NOTE")?.value?.trim() ?? null;

    out.push({
      name,
      mobile: tel ? enDigits(tel).replace(/[^\d+]/g, "") || null : null,
      position: title,
      org,
      notes: note,
    });
  }
  return out;
}

/** تشخیص نوع فایل از نام/محتوا و پارس مناسب */
export function parseContactsFile(fileName: string, text: string): ContactInput[] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".vcf") || text.trimStart().toUpperCase().startsWith("BEGIN:VCARD")) {
    return parseVCard(text);
  }
  return parseContactsCsv(text);
}
