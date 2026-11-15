"use client";

// کارت «نسخهٔ اپ موبایل» در تب تنظیمات — انتشار نسخهٔ جدید و اجبار به‌روزرسانی
//
// هر بار APK جدید تولید شد (versionName در android/app/build.gradle)، دفتر
// همین‌جا همان نسخه را با لینک دانلود منتشر می‌کند؛ انتشار جدید، نسخهٔ قبلی
// را غیرفعال می‌کند و اپ‌های قدیمی هنگام اجرا گیت به‌روزرسانی می‌گیرند.
// قواعد گیت: قدیمی‌تر از «حداقل نسخهٔ مجاز» بلاک اجباری است؛ اگر «اجبار کامل»
// روشن باشد، هر نسخهٔ قدیمی‌تر از نسخهٔ جدید هم بلاک می‌شود (نه فقط هشدار).

import { useCallback, useEffect, useState } from "react";
import { Loader2, Rocket, Smartphone } from "lucide-react";
import { toast } from "sonner";
import {
  fetchAppReleaseState,
  publishAppRelease,
  type AppReleaseCurrent,
  type AppReleaseHistoryItem,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { AdminButton, AdminCard, AdminInput, AdminTextarea, Badge, CardHeader, EmptyState, Field } from "../ui";
import { Switch } from "@/components/shared/Switch";

const SEMVER = /^\d+\.\d+\.\d+$/;

export function AppReleaseCard() {
  const [current, setCurrent] = useState<AppReleaseCurrent | null>(null);
  const [history, setHistory] = useState<AppReleaseHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // فرم انتشار
  const [version, setVersion] = useState("");
  const [minVersion, setMinVersion] = useState("");
  const [apkUrl, setApkUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [force, setForce] = useState(true);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const data = await fetchAppReleaseState();
      setCurrent(data.current);
      setHistory(data.history);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const publish = async () => {
    const next: Record<string, string> = {};
    if (!SEMVER.test(version.trim())) next.version = "قالب نسخه: سه عدد با نقطه (مثال: 1.9.0)";
    if (!SEMVER.test(minVersion.trim())) next.minVersion = "قالب نسخه: سه عدد با نقطه (مثال: 1.8.0)";
    if (SEMVER.test(minVersion.trim()) && SEMVER.test(version.trim()) && minVersion.trim() > version.trim())
      next.minVersion = "حداقل نسخهٔ مجاز نمی‌تواند از نسخهٔ جدید بالاتر باشد";
    if (!/^https:\/\/\S+$/.test(apkUrl.trim())) next.apkUrl = "لینک مستقیم دانلود با https وارد کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSending(true);
    try {
      const data = await publishAppRelease({
        version: version.trim(),
        minVersion: minVersion.trim(),
        apkUrl: apkUrl.trim(),
        notes: notes.trim(),
        force,
      });
      setCurrent(data.current);
      setVersion("");
      setMinVersion("");
      setApkUrl("");
      setNotes("");
      toast.success(`نسخهٔ ${data.current.version} منتشر شد؛ اپ‌های قدیمی هنگام اجرا گیت به‌روزرسانی می‌گیرند`);
      void load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <AdminCard>
      <CardHeader
        title="نسخهٔ اپ موبایل"
        subtitle="انتشار نسخهٔ جدید و اجبار به‌روزرسانی از داخل برنامه"
        action={<Smartphone size={18} className="text-cprimary" aria-hidden />}
      />

      <div className="space-y-4 p-4">
        {/* وضعیت نسخهٔ فعال */}
        {loading ? (
          <p className="flex items-center gap-2 py-3 text-[13px] text-cmuted">
            <Loader2 size={14} className="animate-spin" aria-hidden /> در حال خواندن نسخهٔ فعال…
          </p>
        ) : current ? (
          <div className="rounded-2xl border border-cprimary/40 bg-cprimary-soft px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="num text-[16px] font-extrabold text-cprimary">{current.version}</span>
              <Badge tone={current.force ? "danger" : "warn"}>
                {current.force ? "اجبار کامل فعال است" : "فقط هشدار"}
              </Badge>
              <span className="num text-[11.5px] text-cmuted">
                حداقل مجاز: {current.minVersion} — انتشار: {fmtJDate(dateToKey(new Date(current.publishedAt)))}
              </span>
            </div>
            {current.notes && <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-5 text-ctext">{current.notes}</p>}
          </div>
        ) : (
          <EmptyState
            icon={<Smartphone size={22} />}
            title="هنوز نسخه‌ای منتشر نشده است"
            hint="با انتشار نسخهٔ فعال، اپ‌های قدیمی‌تر از حد مجاز هنگام اجرا گیت به‌روزرسانی می‌گیرند."
          />
        )}

        {/* فرم انتشار نسخهٔ جدید */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="نسخهٔ جدید" hint="همان versionName در android/app/build.gradle">
            <AdminInput
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="مثال: 1.9.0"
              dir="ltr"
              inputMode="text"
              aria-label="نسخهٔ جدید"
            />
            {errors.version && <span className="mt-1 block text-[11.5px] font-bold text-cdanger">{errors.version}</span>}
          </Field>
          <Field label="حداقل نسخهٔ مجاز" hint="قدیمی‌تر از این، بلاک اجباری می‌شود">
            <AdminInput
              value={minVersion}
              onChange={(e) => setMinVersion(e.target.value)}
              placeholder="مثال: 1.8.0"
              dir="ltr"
              aria-label="حداقل نسخهٔ مجاز"
            />
            {errors.minVersion && <span className="mt-1 block text-[11.5px] font-bold text-cdanger">{errors.minVersion}</span>}
          </Field>
          <Field label="لینک دانلود APK" hint="لینک مستقیم فایل — با مرورگر سیستم باز می‌شود" className="sm:col-span-2">
            <AdminInput
              value={apkUrl}
              onChange={(e) => setApkUrl(e.target.value)}
              placeholder="https://ghestet.ir/downloads/karsaz-1.9.0.apk"
              dir="ltr"
              aria-label="لینک دانلود APK"
            />
            {errors.apkUrl && <span className="mt-1 block text-[11.5px] font-bold text-cdanger">{errors.apkUrl}</span>}
          </Field>
          <Field label="شرح تغییرات" hint="در کارت به‌روزرسانی به کاربر نمایش داده می‌شود" className="sm:col-span-2">
            <AdminTextarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: فازبندی طرح در مصوبات + اصلاحات کارتابل"
              aria-label="شرح تغییرات"
            />
          </Field>
        </div>

        {/* سوییچ اجبار کامل */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-cborder bg-ccard2 px-4 py-3.5">
          <div>
            <p className="text-[14px] font-bold">اجبار کامل به‌روزرسانی</p>
            <p className="mt-0.5 text-[12.5px] leading-5 text-cmuted">
              روشن: هر نسخهٔ قدیمی‌تر از نسخهٔ جدید بلاک می‌شود. خاموش: فقط زیر «حداقل نسخهٔ مجاز» بلاک است و بقیه بنر هشدار می‌بینند.
            </p>
          </div>
          <Switch checked={force} onChange={setForce} />
        </div>

        <div className="flex items-center justify-end gap-2">
          <AdminButton tone="primary" onClick={() => void publish()} disabled={sending}>
            <Rocket size={15} aria-hidden />
            {sending ? "در حال انتشار…" : "انتشار نسخهٔ جدید"}
          </AdminButton>
        </div>

        {/* تاریخچهٔ انتشارها */}
        {history.length > 0 && (
          <div>
            <p className="mb-1.5 text-[13px] font-bold text-csoft">تاریخچهٔ انتشارها</p>
            <ul className="space-y-1.5">
              {history.map((r) => (
                <li
                  key={r.version + r.publishedAt}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12.5px]"
                >
                  <span className="num font-extrabold text-ctext">{r.version}</span>
                  {r.active ? <Badge tone="success">فعال</Badge> : <Badge tone="neutral">غیرفعال</Badge>}
                  {r.force && <Badge tone="danger">اجبار کامل</Badge>}
                  <span className="num text-cmuted">حداقل: {r.minVersion}</span>
                  <span className="num text-cmuted">{fmtJDate(dateToKey(new Date(r.publishedAt)))}</span>
                  {r.publishedByName && <span className="text-cmuted">— {r.publishedByName}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </AdminCard>
  );
}
