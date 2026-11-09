"use client";

// برگهٔ مهمانان بیرونی جلسه (موبایل) — افزودن دستی، از دفترچهٔ مخاطبین،
// از مخاطبین گوشی (با گارد پشتیبانی) و مدیریت دفترچه.
// نام الزامی است؛ شماره فقط برای پیامک؛ تکرار یک فرد جلوگیری می‌شود.

import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Smartphone, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../../Pickers";
import { fetchContacts, type Contact } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { PARTICIPANT_ROLE_LABEL } from "@/lib/sms-templates";
import type { ParticipantRole } from "@/lib/types";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";
import { isContactPickerSupported, pickDeviceContacts } from "@/lib/contact-import";
import { isNative } from "@/lib/native";
import { DeviceContactsSheet } from "./DeviceContactsSheet";
import { ContactsManagerSheet } from "@/components/app/ContactsManagerSheet";
import type { GuestRow } from "../useCreateMeeting";

const ROLES: ParticipantRole[] = ["member", "chair", "secretary", "guest"];

export function GuestsSheet({
  open,
  onClose,
  guests,
  setGuests,
}: {
  open: boolean;
  onClose: () => void;
  guests: GuestRow[];
  setGuests: (guests: GuestRow[]) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  // ویرایش زنده روی وضعیت والد — بدون آینهٔ محلی (ریسک ناهمگامی ندارد)
  const local = guests;

  const duplicateIndex = useMemo(() => {
    const seen = new Set<string>();
    const dups = new Set<number>();
    local.forEach((g, i) => {
      if (!g.name.trim()) return;
      const key = `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`;
      if (seen.has(key)) dups.add(i);
      seen.add(key);
    });
    return dups;
  }, [local]);

  const update = (i: number, patch: Partial<GuestRow>) =>
    setGuests(local.map((g, gi) => (gi === i ? { ...g, ...patch } : g)));

  const remove = (i: number) => setGuests(local.filter((_, gi) => gi !== i));

  const addFromContacts = (contacts: Contact[]) => {
    const existing = new Set(local.map((g) => `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`));
    const fresh: GuestRow[] = contacts
      .map((c) => ({
        name: c.name,
        position: c.position ?? "",
        org: c.org ?? "",
        mobile: c.mobile ?? "",
        role: "member" as ParticipantRole,
        contactId: c.id,
      }))
      .filter((g) => !existing.has(`${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`));
    const skipped = contacts.length - fresh.length;
    if (skipped > 0) toast.info(`${toFa(skipped)} نفر قبلاً اضافه شده بودند`);
    setGuests([...local, ...fresh]);
  };

  const addFromDevice = async () => {
    // نسخهٔ بومی (APK): WebView کاپَسیتور Contact Picker API مرورگر را ندارد و
    // فراخوانی آن با خطای «unable to open a contact selector» رد می‌شود —
    // به جای آن شیت درون‌اپی با پلاگین بومی مخاطبین باز می‌شود
    if (isNative()) {
      setDeviceOpen(true);
      return;
    }
    if (!isContactPickerSupported()) {
      toast.error("مرورگر فعلی دسترسی به مخاطبین گوشی را پشتیبانی نمی‌کند", {
        description: "جایگزین: انتخاب از دفترچهٔ سازمانی یا افزودن دستی",
      });
      return;
    }
    try {
      const picked = await pickDeviceContacts();
      if (!picked) {
        toast.error("انتخاب از مخاطبین گوشی پشتیبانی نمی‌شود");
        return;
      }
      if (picked.length === 0) {
        toast.info("مخاطبی انتخاب نشد");
        return;
      }
      addFromContacts(
        picked.map((p, i) => ({
          id: `device-${i}-${p.name}`,
          name: p.name,
          mobile: p.mobile ?? null,
          position: null,
          org: null,
          notes: null,
          createdAt: 0,
        })),
      );
      toast.success(`${toFa(picked.length)} نفر از مخاطبین گوشی اضافه شد`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "دسترسی به مخاطبین گوشی انجام نشد");
    }
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="مهمانان بیرونی">
        <div className="flex flex-wrap gap-2 px-1 pb-2">
          <button
            type="button"
            onClick={() => setGuests([...local, { name: "", position: "", org: "", mobile: "", role: "member" }])}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft transition-colors active:scale-95"
          >
            <UserPlus size={13} aria-hidden />
            افزودن دستی
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft transition-colors active:scale-95"
          >
            <Users size={13} aria-hidden />
            از دفترچهٔ مخاطبین
          </button>
          {(isNative() || isContactPickerSupported()) && (
            <button
              type="button"
              onClick={() => void addFromDevice()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft transition-colors active:scale-95"
            >
              <Smartphone size={13} aria-hidden />
              از مخاطبین گوشی
            </button>
          )}
          <button
            type="button"
            onClick={() => setManagerOpen(true)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cprimary/40 bg-cprimary-soft px-3.5 text-[13px] font-bold text-cprimary transition-colors active:scale-95"
          >
            <Plus size={13} aria-hidden />
            مدیریت دفترچه
          </button>
        </div>

        <div className="slim-scroll max-h-[46dvh] space-y-2 overflow-y-auto pb-2">
          {local.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] font-bold text-cmuted">
              مهمانی ثبت نشده است — مهمان بیرونی به حساب کاربری نیاز ندارد
            </p>
          ) : (
            local.map((g, i) => (
              <div
                key={i}
                className={
                  "rounded-xl border p-2.5 " +
                  (duplicateIndex.has(i) ? "border-cdanger/50 bg-cdanger/5" : "border-cborder bg-ccard2")
                }
              >
                <div className="flex items-center gap-2">
                  <input
                    value={g.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                    placeholder="نام و نام خانوادگی *"
                    className="min-w-0 flex-1 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-[14px] font-bold outline-none focus:border-cprimary/60"
                  />
                  <select
                    value={g.role}
                    onChange={(e) => update(i, { role: e.target.value as ParticipantRole })}
                    aria-label="نقش در جلسه"
                    className="h-[38px] shrink-0 rounded-lg border border-cborder bg-ccard px-2 text-[12.5px] font-bold text-csoft outline-none"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {PARTICIPANT_ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label={`حذف ${g.name || "مهمان"}`}
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <input
                    value={g.position}
                    onChange={(e) => update(i, { position: e.target.value })}
                    placeholder="سمت"
                    className="min-w-0 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-[12.5px] font-semibold outline-none focus:border-cprimary/60"
                  />
                  <input
                    value={g.org}
                    onChange={(e) => update(i, { org: e.target.value })}
                    placeholder="سازمان"
                    className="min-w-0 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-[12.5px] font-semibold outline-none focus:border-cprimary/60"
                  />
                  <input
                    dir="ltr"
                    value={g.mobile}
                    onChange={(e) => update(i, { mobile: e.target.value })}
                    placeholder="09xxxxxxxxx"
                    className="num min-w-0 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-left text-[12.5px] font-semibold outline-none focus:border-cprimary/60"
                  />
                </div>
                {duplicateIndex.has(i) && (
                  <p className="mt-1.5 text-[11px] font-bold text-cdanger">این مهمان با نام و شمارهٔ یکسان قبلاً اضافه شده است</p>
                )}
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[15px] font-bold text-white transition-transform active:scale-[0.98]"
        >
          <Check size={15} aria-hidden />
          <span className="num ml-1">{local.filter((g) => g.name.trim()).length}</span> مهمان — تأیید
        </button>
      </Sheet>

      {/* انتخاب از دفترچه — ساده: فهرست با جست‌وجو و تیک */}
      {pickerOpen && (
        <ContactsSelectSheet
          open={pickerOpen}
          exclude={local.map((g) => g.name)}
          onClose={() => setPickerOpen(false)}
          onPick={(picked) => {
            addFromContacts(picked);
            setPickerOpen(false);
          }}
          onManage={() => {
            setPickerOpen(false);
            setManagerOpen(true);
          }}
        />
      )}

      <ContactsManagerSheet
        open={managerOpen}
        onClose={() => setManagerOpen(false)}
        onChanged={() => {
          /* فهرست در بازکردن بعدی تازه می‌شود */
        }}
      />

      {/* انتخاب از مخاطبین گوشی — فقط نسخهٔ بومی (APK) */}
      <DeviceContactsSheet
        open={deviceOpen}
        onClose={() => setDeviceOpen(false)}
        onPick={(picked) => {
          addFromContacts(
            picked.map((p, i) => ({
              id: `device-${i}-${p.name}`,
              name: p.name,
              mobile: p.mobile ?? null,
              position: p.position ?? null,
              org: p.org ?? null,
              notes: null,
              createdAt: 0,
            })),
          );
          if (picked.length > 0) {
            toast.success(`${toFa(picked.length)} نفر از مخاطبین گوشی اضافه شد`);
          }
        }}
      />
    </>
  );
}

// ---------------- انتخاب ساده از دفترچه (موبایل) ----------------

function ContactsSelectSheet({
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
