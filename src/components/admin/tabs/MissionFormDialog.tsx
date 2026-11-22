"use client";

// فرم ثبت/ویرایش ماموریت — جدا از فهرست «تب مدیریت ماموریت‌ها» (MissionsTab)

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  createMission as apiCreateMission,
  updateMission as apiUpdateMission,
  type MissionInput,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Mission } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { clockToMin, minToClock } from "@/lib/format";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { AdminButton, AdminDialog, AdminInput, AdminTextarea, Field } from "../ui";
import { TimeField } from "../TimeField";

export function MissionFormDialog({
  mission,
  users,
  onClose,
  onSaved,
}: {
  mission: Mission | null;
  users: ServerUser[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(mission);
  const today = dateToKey(new Date());
  const [title, setTitle] = useState(mission?.title ?? "");
  const [destination, setDestination] = useState(mission?.destination ?? "");
  const [startKey, setStartKey] = useState(mission?.startDateKey ?? today);
  const [endKey, setEndKey] = useState(mission?.endDateKey ?? today);
  const [note, setNote] = useState(mission?.note ?? "");
  const [companions, setCompanions] = useState<string[]>(mission?.companions ?? []);
  const [contactFrom, setContactFrom] = useState(
    mission?.contactFrom != null ? minToClock(mission.contactFrom) : "",
  );
  const [contactTo, setContactTo] = useState(
    mission?.contactTo != null ? minToClock(mission.contactTo) : "",
  );
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);

  const toggleCompanion = (userId: string) => {
    setCompanions((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const submit = async () => {
    if (title.trim().length < 2) return toast.error("عنوان ماموریت را وارد کنید");
    if (destination.trim().length < 2) return toast.error("مقصد را وارد کنید");
    if (endKey < startKey) return toast.error("تاریخ پایان نمی‌تواند پیش از شروع باشد");

    const cf = contactFrom.trim() ? clockToMin(contactFrom) : undefined;
    const ct = contactTo.trim() ? clockToMin(contactTo) : undefined;
    if (cf !== undefined && ct !== undefined && cf > ct) {
      return toast.error("ساعت پایان نمی‌تواند پیش از شروع باشد");
    }

    const payload: MissionInput = {
      title: title.trim(),
      destination: destination.trim(),
      startDateKey: startKey,
      endDateKey: endKey,
      note: note.trim(),
      companions,
      ...(cf !== undefined ? { contactFrom: cf } : {}),
      ...(ct !== undefined ? { contactTo: ct } : {}),
    };

    setBusy(true);
    try {
      if (isEdit && mission) {
        await apiUpdateMission(mission.id, payload);
        toast.success("ماموریت ویرایش شد");
      } else {
        await apiCreateMission(payload);
        toast.success("ماموریت جدید ثبت شد");
      }
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      wide
      onClose={onClose}
      title={isEdit ? "ویرایش ماموریت" : "ماموریت جدید"}
      subtitle={isEdit ? mission?.title : "ثبت سفر استانی یا خارج از شهر"}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="عنوان ماموریت">
          <AdminInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: سفر استانی اردبیل"
          />
        </Field>
        <Field label="مقصد">
          <AdminInput
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="شهر / استان"
          />
        </Field>
        <Field label="از تاریخ">
          <button type="button" className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors focus:border-cprimary/60" onClick={() => setPickStart(true)}>
            <span className="num">{fmtJDate(startKey)}</span>
          </button>
        </Field>
        <Field label="تا تاریخ">
          <button type="button" className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors focus:border-cprimary/60" onClick={() => setPickEnd(true)}>
            <span className="num">{fmtJDate(endKey)}</span>
          </button>
        </Field>
        <Field label="پنجرهٔ دسترسی — از ساعت (اختیاری)" hint="خالی = بدون تغییر">
          <TimeField value={contactFrom} onChange={setContactFrom} ariaLabel="پنجرهٔ دسترسی از ساعت" allowEmpty />
        </Field>
        <Field label="پنجرهٔ دسترسی — تا ساعت (اختیاری)" hint="خالی = بدون تغییر">
          <TimeField value={contactTo} onChange={setContactTo} ariaLabel="پنجرهٔ دسترسی تا ساعت" allowEmpty />
        </Field>
        <Field label="یادداشت" className="sm:col-span-2">
          <AdminTextarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="هتل، بلیت، نکات هماهنگی..."
          />
        </Field>
        <Field label="همسفران (اختیاری)" hint="از میان کاربران فعال سامانه" className="sm:col-span-2">
          {activeUsers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13.5px] font-bold text-cmuted">
              کاربر فعالی برای انتخاب وجود ندارد
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activeUsers.map((u) => {
                const on = companions.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleCompanion(u.id)}
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors ${
                      on
                        ? "border-cprimary bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                    }`}
                  >
                    {u.name}
                  </button>
                );
              })}
            </div>
          )}
        </Field>
      </div>

      <JalaliDatePicker open={pickStart} onClose={() => setPickStart(false)} value={startKey} onChange={setStartKey} />
      <JalaliDatePicker open={pickEnd} onClose={() => setPickEnd(false)} value={endKey} onChange={setEndKey} />

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          {isEdit ? "ذخیرهٔ تغییرات" : "ثبت ماموریت"}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
