"use client";

// برگهٔ انتخاب مخاطبین گوشی — فقط نسخهٔ بومی (APK اندروید).
// در WebView کاپَسیتور Contact Picker API مرورگر در دسترس نیست (خطای
// «unable to open a contact selector»)؛ به جای آن فهرست کامل مخاطبین با
// پلاگین بومی @capacitor-community/contacts خوانده می‌شود و کاربر با
// جستجو و انتخاب چندتایی، مهمانان را اضافه می‌کند.
// فقط نام/شماره/سمت/سازمان مخاطبینِ «انتخاب‌شده» استفاده می‌شود.
//
// جستجوی شماره با نرمال‌سازی ایرانی انجام می‌شود (۰۰۹۸/۹۸/+۹۸ → ۰ و حذف
// نویسه‌های غیرعددی) تا «09121234567» مخاطبی را که با «+989121234567» یا
// «00989121234567» ذخیره شده هم پیدا کند. انتخاب‌ها روی ایندکسِ آرایهٔ کامل
// contacts ذخیره می‌شوند و با تغییر/خالی‌کردن جستجو از دست نمی‌روند.

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RefreshCw, Search, Users, X } from "lucide-react";
import { Sheet } from "../../Pickers";
import { listDeviceContacts } from "@/lib/contact-import";
import { errorMessage } from "@/lib/api";
import type { ContactInput } from "@/lib/types-extra";
import { norm } from "@/lib/persian";
import { toEnDigits } from "@/lib/digits";
import { toFa } from "@/lib/format";

/**
 * نرمال‌سازی شمارهٔ تلفن ایران برای جستجو:
 * ۱) ارقام فارسی/عربی → لاتین و حذف همهٔ نویسه‌های غیرعددی (فاصله، خط تیره،
 *    پرانتز و علامت +)
 * ۲) پیش‌شمارهٔ کشور ۰۰۹۸ / ۹۸ (شکلِ +۹۸ بعد از حذفِ + به ۹۸ تبدیل می‌شود) → «۰»
 * نمونه: «+989121234567»، «00989121234567» و «09121234567» همگی → «09121234567»
 */
function normPhone(raw: string): string {
  const digits = toEnDigits(raw).replace(/\D/g, "");
  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98")) return `0${digits.slice(2)}`;
  return digits;
}

// ردیفِ نتیجهٔ فیلتر: مخاطب + ایندکسِ او در آرایهٔ کامل contacts
// (ایندکسِ فهرستِ فیلترشده نیست — این قرارداد پایهٔ پایداری انتخاب‌هاست)
type FilteredRow = { c: ContactInput; idx: number };

export function DeviceContactsSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (picked: ContactInput[]) => void;
}) {
  const [contacts, setContacts] = useState<ContactInput[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  // نکتهٔ ساختاری: «selected» ایندکس‌های آرایهٔ کامل contacts را نگه می‌دارد
  // (نه فهرست فیلترشده را)؛ بنابراین تغییر یا خالی‌کردن عبارت جستجو هیچ
  // انتخابی را از بین نمی‌برد و تیک‌ها هنگام جستجو سر جایشان می‌مانند.
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setContacts(await listDeviceContacts());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  // هر بازشدن — بارگذاری تازه (مخاطبین گوشی ممکن است تغییر کرده باشند)
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelected(new Set());
    setContacts(null);
    setError(null);
    void load();
  }, [open]);

  // فیلتر زندهٔ نام و شماره. تطبیق شماره «شامل بودن» روی رقم‌های نرمال‌شدهٔ
  // دو طرف است (و آن‌جهتی هم بررسی می‌شود تا مخاطبی که بدون صفر ابتدای شماره
  // ذخیره شده، مثل «9121234567»، با جستجوی «09121234567» هم پیدا شود).
  const filtered = useMemo<FilteredRow[]>(() => {
    if (!contacts) return [];
    const q = norm(query.trim());
    const qPhone = normPhone(query);
    if (!q && !qPhone) return contacts.map((c, idx) => ({ c, idx }));
    return contacts.reduce<FilteredRow[]>((acc, c, idx) => {
      const byName = q !== "" && norm(c.name).includes(q);
      const digits = normPhone(c.mobile ?? "");
      const byPhone =
        qPhone !== "" && (digits.includes(qPhone) || (digits !== "" && qPhone.includes(digits)));
      if (byName || byPhone) acc.push({ c, idx });
      return acc;
    }, []);
  }, [contacts, query]);

  const toggle = (i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const confirm = () => {
    if (!contacts) return;
    const picked = [...selected].map((i) => contacts[i]).filter(Boolean);
    if (picked.length === 0) return;
    onPick(picked);
    onClose();
  };

  // دکمهٔ «جستجو» کیبورد موبایل فقط اینپوت را blur می‌کند — فیلتر از قبل
  // به‌صورت زنده حین تایپ انجام شده و فرم هرگز نباید submit/reload شود
  const dismissKeyboard = () => searchRef.current?.blur();

  return (
    <Sheet open={open} onClose={onClose} title="افزودن از مخاطبین گوشی">
      {/* جستجو — فرم فقط برای مهار دکمهٔ «جستجو»/Enter کیبورد موبایل است */}
      <form
        className="relative mb-2"
        onSubmit={(e) => {
          e.preventDefault();
          dismissKeyboard();
        }}
      >
        <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
        <input
          ref={searchRef}
          name="q"
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              dismissKeyboard();
            }
          }}
          placeholder="جستجوی نام یا شماره…"
          className="h-10 w-full rounded-xl border border-cborder bg-ccard2 pr-9 pl-9 text-[13px] outline-none placeholder:text-cmuted focus:border-csoft [&::-webkit-search-cancel-button]:hidden"
          aria-label="جستجوی مخاطبین گوشی"
        />
        {query !== "" && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
            aria-label="پاک کردن عبارت جستجو"
            className="absolute left-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-cmuted transition-colors active:scale-90"
          >
            <X size={14} aria-hidden />
          </button>
        )}
      </form>

      {loading && (
        <div className="flex h-32 flex-col items-center justify-center gap-2 text-[13px] text-cmuted" role="status">
          <RefreshCw size={20} className="animate-spin" aria-hidden />
          <span>خواندن مخاطبین گوشی…</span>
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-cborder bg-ccard2 p-4 text-center">
          <X size={20} className="text-cdanger" aria-hidden />
          <p className="text-[13px] leading-6 text-csoft">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-[40px] rounded-full border border-cborder px-4 text-[13px] font-bold text-csoft transition-colors active:scale-95"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {!loading && !error && contacts && (
        <>
          {contacts.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-2 text-[13px] text-cmuted">
              <Users size={20} aria-hidden />
              <span>مخاطبی در گوشی پیدا نشد</span>
            </div>
          ) : (
            <div className="slim-scroll max-h-[46dvh] space-y-1.5 overflow-y-auto pb-2" role="listbox" aria-label="فهرست مخاطبین گوشی">
              {/* ایندکس‌ها از جفتِ (مخاطب، ایندکس آرایهٔ کامل) می‌آیند — بدون indexOf */}
              {filtered.map(({ c, idx }) => {
                const isSel = selected.has(idx);
                return (
                  <button
                    key={`${c.name}-${idx}`}
                    type="button"
                    onClick={() => toggle(idx)}
                    aria-selected={isSel}
                    role="option"
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition-colors active:scale-[.99] ${
                      isSel ? "border-csoft bg-ccard2" : "border-cborder bg-transparent"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        isSel ? "border-csoft bg-csoft text-black" : "border-cborder text-transparent"
                      }`}
                      aria-hidden
                    >
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-ctext">{c.name}</span>
                      <span className="block truncate text-[11.5px] text-cmuted">
                        {[c.position, c.org, c.mobile].filter(Boolean).join(" • ") || "بدون شماره"}
                      </span>
                    </span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <p className="py-8 text-center text-[13px] text-cmuted">نتیجه‌ای برای جستجو پیدا نشد</p>
              )}
            </div>
          )}

          {/* چیپ شمارش انتخاب‌ها — در کنار دکمهٔ تأیید (خود دکمه هم تعداد را نشان می‌دهد) */}
          {selected.size > 0 && (
            <p className="mt-3 flex items-center justify-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12px] font-bold text-cmuted">
              <Check size={13} className="text-csoft" aria-hidden />
              انتخاب‌شده: {toFa(selected.size)} نفر
            </p>
          )}

          <button
            type="button"
            onClick={confirm}
            disabled={selected.size === 0}
            className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-csoft text-[14px] font-black text-black transition-opacity disabled:opacity-40"
          >
            <Check size={16} strokeWidth={3} aria-hidden />
            افزودن {selected.size > 0 ? `${toFa(selected.size)} نفر` : ""}
          </button>
        </>
      )}
    </Sheet>
  );
}
