"use client";

// مدیر واحدهای سازمانی (اداره‌های کل)
//
// تنها راه ساخت اداره کل از رابط کاربری. پیش از این POST /api/org-units
// وجود داشت اما هیچ کامپوننتی آن را صدا نمی‌زد؛ نتیجه این بود که فهرست
// اداره‌ها همیشه خالی می‌ماند و بخش آمار عملاً بی‌مصرف. این کامپوننت آن
// شکاف را می‌بندد.
//
// مجوز سرور: settings.manage (ثبت). مشاهده برای دارندهٔ مجوز آمار هم
// ممکن است چون GET /api/org-units فقط نیاز به ورود دارد.

import { useCallback, useEffect, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";

type Unit = { id: string; name: string };

export function OrgUnitsManager({ canCreate }: { canCreate: boolean }) {
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ units: Unit[] }>("/api/org-units", "GET");
      setUnits(data.units);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    const value = name.trim();
    if (value.length < 2) {
      setError("نام اداره را با حداقل دو نویسه وارد کنید.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/org-units", "POST", { body: { name: value } });
      setName("");
      setNotice("اداره ثبت شد.");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const field = "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext";

  return (
    <section className="space-y-4 rounded-2xl border border-cborder bg-ccard p-4 sm:p-5" dir="rtl">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cprimary">
          <Building2 size={18} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-ctext">اداره‌های کل</h2>
          <p className="mt-1 text-sm leading-6 text-cmuted">
            برای ثبت آمار، ابتدا اداره کل باید وجود داشته باشد. نام اداره باید یکتا باشد؛
            ثبت نام تکراری همان اداره را فعال می‌کند.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-sm text-cdanger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-cprimary">
          {notice}
        </p>
      )}

      {canCreate && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex-1 space-y-1 text-sm text-csoft">
            <span>نام اداره کل</span>
            <input
              className={field}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثال: اداره کل پژوهش"
              maxLength={160}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void create()}
            className="mt-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cprimary px-5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Plus size={16} aria-hidden />
            افزودن اداره
          </button>
        </div>
      )}

      {!units ? (
        <button type="button" onClick={() => void load()} className="min-h-12 text-sm text-cprimary">
          {error ? "تلاش دوباره" : "در حال بارگذاری…"}
        </button>
      ) : units.length === 0 ? (
        <p className="rounded-xl border border-cborder bg-ccard2 p-4 text-sm leading-6 text-cmuted">
          هنوز اداره‌ای ثبت نشده است.
          {canCreate ? " نخستین اداره را با فرم بالا اضافه کنید." : " از معاون یا مسئول دفتر بخواهید اداره را ثبت کند."}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {units.map((unit) => (
            <li
              key={unit.id}
              className="rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-sm font-semibold text-ctext"
            >
              {unit.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
