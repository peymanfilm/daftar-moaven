"use client";

// انتخاب چند مخاطب از دفترچهٔ سازمانی — برای افزودن مهمان به جلسه یا انتخاب در فرم‌ها

import { useEffect, useMemo, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { fetchContacts } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Contact } from "@/lib/types";
import { norm } from "@/lib/persian";
import { AdminButton, AdminDialog, AdminInput } from "../ui";

export function ContactsPickerDialog({
  open,
  excludeNames = [],
  onClose,
  onPick,
}: {
  open: boolean;
  /** نام‌هایی که قبلاً اضافه شده‌اند — از فهرست انتخاب حذف می‌شوند */
  excludeNames?: string[];
  onClose: () => void;
  onPick: (contacts: Contact[]) => void;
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
        const rows = await fetchContacts();
        setContacts(rows);
        setSelected(new Set());
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  const exclude = useMemo(() => new Set(excludeNames.map((n) => norm(n))), [excludeNames]);

  const filtered = useMemo(() => {
    const q = norm(query);
    if (!q) return contacts;
    return contacts.filter((c) =>
      norm([c.name, c.position, c.org, c.mobile].filter(Boolean).join(" ")).includes(q),
    );
  }, [contacts, query]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const confirm = () => {
    const picked = contacts.filter((c) => selected.has(c.id));
    if (picked.length === 0) {
      toast.error("مخاطبی انتخاب نشده است");
      return;
    }
    onPick(picked);
    onClose();
  };

  return (
    <AdminDialog open={open} wide onClose={onClose} title="انتخاب از دفترچهٔ مخاطبین">
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
          <Search size={15} className="shrink-0 text-cmuted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی نام، سمت، سازمان یا شماره..."
            className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
          />
        </div>

        <div className="max-h-80 space-y-1.5 overflow-y-auto pl-1 slim-scroll">
          {loading ? (
            <p className="py-6 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری مخاطبین...</p>
          ) : filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
              مخاطبی یافت نشد — از تب «مخاطبین» دفترچه را پر کنید
            </p>
          ) : (
            filtered.map((c) => {
              const excluded = exclude.has(norm(c.name));
              const on = selected.has(c.id);
              return (
                <label
                  key={c.id}
                  className={
                    "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] font-bold transition-colors " +
                    (excluded
                      ? "border-dashed border-cborder bg-ccard/40 text-cmuted opacity-60"
                      : on
                        ? "border-cprimary/50 bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard text-csoft hover:border-cprimary/40")
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={excluded}
                      checked={on && !excluded}
                      onChange={() => toggle(c.id)}
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                    <span className="truncate">{c.name}</span>
                    {c.position && <span className="truncate text-[11.5px] font-semibold text-cmuted">{c.position}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {c.mobile && <span dir="ltr" className="num text-[11.5px] text-cmuted">{c.mobile}</span>}
                    {excluded && <span className="text-[10.5px]">افزوده‌شده</span>}
                    {on && !excluded && <Check size={13} aria-hidden />}
                  </span>
                </label>
              );
            })
          )}
        </div>

        <div className="flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" onClick={confirm}>
            <UserPlus size={13} />
            افزودن <span className="num">{toFaCount(selected.size)}</span> مخاطب
          </AdminButton>
        </div>
      </div>
    </AdminDialog>
  );
}

function toFaCount(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
