"use client";

// ویرایشگر مهمانان بیرونی جلسه — افزودن دستی، از دفترچهٔ مخاطبین و از مخاطبین گوشی
//
// • نام الزامی است؛ شمارهٔ موبایل فقط برای ارسال پیامک لازم است
// • از تکرار یک فرد (نام+شماره) در همان جلسه جلوگیری می‌شود
// • افزودن مهمان به معنای ساخت حساب کاربری نیست

import { useState } from "react";
import { Phone, Smartphone, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import type { Contact } from "@/lib/types";
import type { ParticipantRole } from "@/lib/types";
import { PARTICIPANT_ROLE_LABEL } from "@/lib/sms-templates";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";
import { isContactPickerSupported, pickDeviceContacts } from "@/lib/contact-import";
import { AdminButton, AdminInput, AdminSelect } from "../ui";
import { ContactsPickerDialog } from "./ContactsPickerDialog";

export interface GuestRow {
  name: string;
  position: string;
  org: string;
  mobile: string;
  role: ParticipantRole;
  contactId?: string | null;
}

const emptyRow = (): GuestRow => ({ name: "", position: "", org: "", mobile: "", role: "member" });

export function GuestsEditor({
  guests,
  onChange,
}: {
  guests: GuestRow[];
  onChange: (guests: GuestRow[]) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const update = (i: number, patch: Partial<GuestRow>) =>
    onChange(guests.map((g, gi) => (gi === i ? { ...g, ...patch } : g)));

  const remove = (i: number) => onChange(guests.filter((_, gi) => gi !== i));

  const addRow = () => onChange([...guests, emptyRow()]);

  const isDuplicate = (row: GuestRow, index: number) => {
    const key = `${norm(row.name)}::${row.mobile.replace(/[^\d]/g, "")}`;
    return guests.some((g, gi) => gi !== index && `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}` === key);
  };

  const addFromContacts = (contacts: Contact[]) => {
    const existing = new Set(guests.map((g) => `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`));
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
    onChange([...guests, ...fresh]);
  };

  const addFromDevice = async () => {
    if (!isContactPickerSupported()) {
      toast.error("مرورگر فعلی دسترسی به مخاطبین گوشی را پشتیبانی نمی‌کند", {
        description: "جایگزین: انتخاب از دفترچهٔ سازمانی، ورود دستی یا فایل CSV/vCard در تب مخاطبین",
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
      // کاربر اجازه نداد یا خطای دسترسی
      toast.error(error instanceof Error ? error.message : "دسترسی به مخاطبین گوشی انجام نشد");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <AdminButton onClick={addRow}>
          <UserPlus size={13} />
          افزودن دستی
        </AdminButton>
        <AdminButton onClick={() => setPickerOpen(true)}>
          <Users size={13} />
          انتخاب از دفترچهٔ مخاطبین
        </AdminButton>
        {isContactPickerSupported() && (
          <AdminButton onClick={() => void addFromDevice()}>
            <Smartphone size={13} />
            انتخاب از مخاطبین گوشی
          </AdminButton>
        )}
      </div>

      {guests.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
          مهمانی ثبت نشده است — مهمان بیرونی به حساب کاربری نیاز ندارد
        </p>
      ) : (
        <div className="space-y-2">
          {guests.map((g, i) => {
            const dup = isDuplicate(g, i);
            return (
              <div
                key={i}
                className={
                  "rounded-xl border bg-ccard p-2.5 " + (dup ? "border-cdanger/50" : "border-cborder")
                }
              >
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <div className="col-span-2 sm:col-span-1">
                    <AdminInput
                      value={g.name}
                      onChange={(e) => update(i, { name: e.target.value })}
                      placeholder="نام و نام خانوادگی *"
                    />
                  </div>
                  <AdminInput
                    value={g.position}
                    onChange={(e) => update(i, { position: e.target.value })}
                    placeholder="سمت"
                  />
                  <AdminInput
                    value={g.org}
                    onChange={(e) => update(i, { org: e.target.value })}
                    placeholder="سازمان / معاونت"
                  />
                  <AdminInput
                    dir="ltr"
                    className="num text-left"
                    value={g.mobile}
                    onChange={(e) => update(i, { mobile: e.target.value })}
                    placeholder="09xxxxxxxxx"
                  />
                  <div className="flex items-center gap-1.5">
                    <AdminSelect
                      value={g.role}
                      onChange={(e) => update(i, { role: e.target.value as ParticipantRole })}
                      aria-label="نقش در جلسه"
                      className="min-w-0 flex-1"
                    >
                      {(Object.keys(PARTICIPANT_ROLE_LABEL) as ParticipantRole[]).map((r) => (
                        <option key={r} value={r}>
                          {PARTICIPANT_ROLE_LABEL[r]}
                        </option>
                      ))}
                    </AdminSelect>
                    <AdminButton tone="danger" onClick={() => remove(i)} title="حذف مهمان">
                      <Trash2 size={13} />
                    </AdminButton>
                  </div>
                </div>
                {dup && (
                  <p className="mt-1.5 flex items-center gap-1 text-[11.5px] font-bold text-cdanger">
                    <Phone size={11} aria-hidden />
                    این مهمان با نام و شمارهٔ یکسان قبلاً در همین جلسه اضافه شده است
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ContactsPickerDialog
        open={pickerOpen}
        excludeNames={guests.map((g) => g.name)}
        onClose={() => setPickerOpen(false)}
        onPick={addFromContacts}
      />
    </div>
  );
}
