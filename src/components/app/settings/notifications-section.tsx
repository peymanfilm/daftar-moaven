"use client";

// بخش «اعلان‌ها و یادآوری‌ها» — از SettingsScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت و updateSettings در SettingsScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { BellRing, Clock, Info, Sunrise, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { isNative } from "@/lib/native";
import { scheduleNativeReminders, sendTestNotification } from "@/lib/native-reminders";
import { fmtTime, toFa } from "@/lib/format";
import { Switch } from "@/components/shared/Switch";
import { Group, Row, SectionLabel } from "./parts";
import { playChime } from "./chime";
import type { Settings } from "@/lib/types";

export function SettingsNotifications({
  settings,
  updateSettings,
  isOffice,
  setDigestPick,
}: {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  isOffice: boolean;
  setDigestPick: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* ============ اعلان‌ها و یادآوری‌ها ============ */}
      <SectionLabel>اعلان‌ها و یادآوری‌ها</SectionLabel>
      {isOffice ? (
        <Group>
          <Row
            icon={Volume2}
            tone="var(--indigo)"
            title="هشدار صوتی اختصاصی"
            sub="رویدادهای فوق‌العاده و محرمانه (زنگ ویژه)"
            action={
              <Switch
                checked={settings.specialAlert}
                onChange={(v) => {
                  updateSettings({ specialAlert: v });
                  if (v) playChime();
                  toast.success(v ? "هشدار صوتی ویژه فعال شد" : "هشدار صوتی ویژه غیرفعال شد");
                }}
              />
            }
          />

          <div className="px-3.5 py-2.5">
            <div className="flex min-h-[42px] items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: "var(--primary)", background: "color-mix(in srgb, var(--primary) 13%, transparent)" }}
                aria-hidden
              >
                <BellRing size={17} strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-extrabold text-ctext">یادآور اعلان سیستمی</h3>
                <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">
                  حتی وقتی برنامه بسته است (اعلان اندروید)
                </p>
              </div>
              <Switch
                checked={settings.sysReminders}
                onChange={async (v) => {
                  updateSettings({ sysReminders: v });
                  if (!v) {
                    toast.info("یادآور سیستمی خاموش شد", { description: "هیچ اعلانی از این پس نمی‌آید." });
                  } else if (isNative()) {
                    const n = await scheduleNativeReminders().catch(() => -1);
                    if (n === -1) {
                      toast.error("اجازه اعلان داده نشد", { description: "از تنظیمات اندروید، اجازه نوتیفیکیشن را بدهید." });
                    } else {
                      toast.success("یادآور سیستمی فعال شد", { description: `${toFa(n)} اعلان برای رویدادها پیش‌رو زمان‌بندی شد.` });
                    }
                  } else {
                    toast.success("یادآور سیستمی فعال شد", { description: "روی گوشی (APK) اعلان‌های واقعی ارسال می‌شود." });
                  }
                }}
              />
            </div>

            {settings.sysReminders && (
              <>
                <p className="mb-1.5 mt-3 text-[11.5px] font-bold text-cmuted">فاصلهٔ یادآوری قبل از رویداد</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 10, 15, 30].map((mm) => (
                    <button
                      key={mm}
                      onClick={() => {
                        updateSettings({ reminderLead: mm });
                        toast.success(`یادآوری ${toFa(mm)} دقیقه قبل از رویداد`);
                      }}
                      className={
                        "num flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border text-[13.5px] font-extrabold transition-all active:scale-95 " +
                        (settings.reminderLead === mm
                          ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard2 text-cmuted")
                      }
                      aria-pressed={settings.reminderLead === mm}
                    >
                      {toFa(mm)}
                      <span className="mr-1 text-[10px] font-bold">دقیقه</span>
                    </button>
                  ))}
                </div>

                {/* خلاصهٔ صبحگاهی — ردیف فشرده */}
                <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-cborder bg-ccard2/50 px-3 py-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ color: "var(--indigo)", background: "color-mix(in srgb, var(--indigo) 13%, transparent)" }}
                    aria-hidden
                  >
                    <Sunrise size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[13px] font-extrabold text-ctext">خلاصهٔ برنامهٔ صبح</h4>
                    <p className="num mt-0.5 truncate text-[11px] font-semibold text-cmuted">
                      هر روز ساعت {fmtTime(settings.digestMin)} — رویدادها و تکالیف موعددار
                    </p>
                  </div>
                  <Switch
                    checked={settings.morningDigest}
                    onChange={(v) => {
                      updateSettings({ morningDigest: v });
                      toast.success(v ? "خلاصهٔ صبح فعال شد" : "خلاصهٔ صبح خاموش شد");
                    }}
                  />
                </div>
                {settings.morningDigest && (
                  <button
                    onClick={() => setDigestPick(true)}
                    className="num mt-1.5 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-cborder bg-ccard2/50 px-3.5 py-2.5 transition-colors hover:border-cprimary/50"
                  >
                    <span className="text-[12.5px] font-semibold text-cmuted">ساعت ارسال خلاصه</span>
                    <span className="flex items-center gap-1.5 text-[14px] font-extrabold text-ctext">
                      <Clock size={12} className="text-cprimary" />
                      {fmtTime(settings.digestMin)}
                    </span>
                  </button>
                )}

                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] font-semibold leading-[1.45] text-cmuted">
                  <Info size={12} className="mt-0.5 shrink-0 text-cprimary" aria-hidden />
                  {!isNative()
                    ? "در پیش‌نمایش وب بی‌اثر است؛ روی گوشی (APK) اعلان‌های واقعی حتی با بسته بودن برنامه ارسال می‌شوند."
                    : "با هر تغییر رویداد، زمان‌بندی یادآورها خودکار به‌روز می‌شود."}
                </p>

                {/* پیش‌نمایش اعلان واقعی روی گوشی */}
                {isNative() && (
                  <button
                    onClick={async () => {
                      const ok = await sendTestNotification().catch(() => false);
                      if (ok) {
                        toast.success("اعلان آزمایشی ارسال شد", {
                          description: "چند ثانیهٔ دیگر روی گوشی ظاهر می‌شود.",
                        });
                      } else {
                        toast.error("اجازهٔ اعلان داده نشد", {
                          description: "از تنظیمات اندروید، اجازهٔ نوتیفیکیشن برنامه را فعال کنید.",
                        });
                      }
                    }}
                    className="mt-2 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                  >
                    <BellRing size={14} className="text-cprimary" aria-hidden />
                    ارسال اعلان آزمایشی
                  </button>
                )}
              </>
            )}
          </div>
        </Group>
      ) : (
        <Group>
          <Row
            icon={Info}
            tone="var(--primary)"
            title="اعلان‌ها و یادآوری‌ها"
            sub="تنظیمات اعلان‌ها فقط توسط معاون یا مسئول دفتر قابل تغییر است."
            action={
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="num rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[10.5px] font-bold text-csoft">
                  {settings.sysReminders ? `یادآور: ${toFa(settings.reminderLead)} دقیقه` : "یادآور: خاموش"}
                </span>
                <span className="num rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[10.5px] font-bold text-csoft">
                  {settings.morningDigest ? `خلاصهٔ صبح: ${fmtTime(settings.digestMin)}` : "خلاصهٔ صبح: خاموش"}
                </span>
              </div>
            }
          />
        </Group>
      )}
    </>
  );
}
