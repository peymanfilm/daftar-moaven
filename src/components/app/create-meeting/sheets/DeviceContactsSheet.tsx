"use client";

// برگهٔ انتخاب مخاطبین گوشی — فقط نسخهٔ بومی (APK اندروید).
// در WebView کاپَسیتور Contact Picker API مرورگر در دسترس نیست (خطای
// «unable to open a contact selector»)؛ به جای آن فهرست کامل مخاطبین با
// پلاگین بومی @capacitor-community/contacts خوانده می‌شود و کاربر با
// جستجو و انتخاب چندتایی، مهمانان را اضافه می‌کند.
// فقط نام/شماره/سمت/سازمان مخاطبینِ «انتخاب‌شده» استفاده می‌شود.

import { useEffect, useMemo, useState } from "react";
import { Check, RefreshCw, Search, Users, X } from "lucide-react";
import { Sheet } from "../../Pickers";
import { listDeviceContacts } from "@/lib/contact-import";
import { errorMessage } from "@/lib/api";
import type { ContactInput } from "@/lib/types-extra";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";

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
  const [selected, setSelected] = useState<Set<number>>(new Set());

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

  const filtered = useMemo(() => {
    if (!contacts) return [];
    const q = norm(query.trim());
    if (!q) return contacts;
    return contacts.filter((c) => norm(c.name).includes(q) || (c.mobile ?? "").replace(/[^\d]/g, "").includes(q));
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

  return (
    <Sheet open={open} onClose={onClose} title="افزودن از مخاطبین گوشی">
      {/* جستجو */}
      <div className="relative mb-2">
        <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجوی نام یا شماره…"
          className="h-10 w-full rounded-xl border border-cborder bg-ccard2 pr-9 pl-3 text-[13px] outline-none placeholder:text-cmuted focus:border-csoft"
          aria-label="جستجوی مخاطبین گوشی"
        />
      </div>

      {loading && (
        <div className="flex h-32 flex-col items-center justify-center gap-2 text-[13px] text-cmuted" role="status">
          <RefreshCw size={20} className="animate-spin" aria-hidden />
          <span>خواندن مخاطبین گوشی…</span>
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-cborder bg-ccard2 p-4 text-center">
          <X size={20} className="text-red-400" aria-hidden />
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
              {filtered.map((c) => {
                const idx = contacts.indexOf(c);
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

          <button
            type="button"
            onClick={confirm}
            disabled={selected.size === 0}
            className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-csoft text-[14px] font-black text-black transition-opacity disabled:opacity-40"
          >
            <Check size={16} strokeWidth={3} aria-hidden />
            افزودن {selected.size > 0 ? `${toFa(selected.size)} نفر` : ""}
          </button>
        </>
      )}
    </Sheet>
  );
}
