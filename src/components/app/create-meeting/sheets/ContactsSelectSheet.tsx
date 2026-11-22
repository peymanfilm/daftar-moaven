"use client";

// شیت «انتخاب از دفترچهٔ مخاطبین» (موبایل) — فهرست با جست‌وجو و تیک
// از GuestsSheet جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.

import { useEffect, useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../../Pickers";
import { fetchContacts, type Contact } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";

// ---------------- انتخاب ساده از دفترچه (موبایل) ----------------

export function ContactsSelectSheet({
  open,
  exclude,
  onClose,
  onPick,
  onManage,
}: {
  open: boolean;
  exclude: string[];
  onClose: () => void;
  onPick: (contacts: Contact[]) => void;
  onManage: () => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setLoading(true);
      try {
        setContacts(await fetchContacts());
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  const excludeSet = useMemo(() => new Set(exclude.map((n) => norm(n))), [exclude]);
  const filtered = useMemo(() => {
    const q = norm(query);
    if (!q) return contacts;
    return contacts.filter((c) => norm([c.name, c.position, c.org, c.mobile].filter(Boolean).join(" ")).includes(q));
  }, [contacts, query]);

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب از دفترچهٔ مخاطبین">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="جست‌وجوی نام، سمت یا سازمان..."
        className="mb-2 w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
      />
      <div className="slim-scroll max-h-[44dvh] space-y-1.5 overflow-y-auto pb-2">
        {loading ? (
          <p className="py-5 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری...</p>
        ) : filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] font-bold text-cmuted">
            مخاطبی یافت نشد
          </p>
        ) : (
          filtered.map((c) => {
            const excluded = excludeSet.has(norm(c.name));
            const sel = selected.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                disabled={excluded}
                onClick={() =>
                  setSelected((prev) => {
                    const next = new Set(prev);
                    if (next.has(c.id)) next.delete(c.id);
                    else next.add(c.id);
                    return next;
                  })
                }
                className={
                  "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-colors " +
                  (excluded
                    ? "border-dashed border-cborder bg-ccard/40 text-cmuted opacity-60"
                    : sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                }
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold">{c.name}</span>
                  <span className="block truncate text-[11.5px] text-cmuted">
                    {[c.position, c.org].filter(Boolean).join(" • ") || "—"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {c.mobile && <span dir="ltr" className="num text-[11px] text-cmuted">{c.mobile}</span>}
                  <span
                    className={
                      "flex h-6 w-6 items-center justify-center rounded-full border-2 " +
                      (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/40 text-transparent")
                    }
                    aria-hidden
                  >
                    <Check size={13} strokeWidth={3} />
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onManage}
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-4 text-[14px] font-bold text-csoft"
        >
          <Plus size={14} aria-hidden />
          مدیریت دفترچه
        </button>
        <button
          type="button"
          disabled={selected.size === 0}
          onClick={() => onPick(contacts.filter((c) => selected.has(c.id)))}
          className={
            "flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[15px] font-bold text-white transition-transform active:scale-[0.98] " +
            (selected.size ? "bg-cprimary" : "bg-cmuted/40")
          }
        >
          <Check size={15} aria-hidden />
          افزودن <span className="num">{toFa(selected.size)}</span> مخاطب
        </button>
      </div>
    </Sheet>
  );
}
