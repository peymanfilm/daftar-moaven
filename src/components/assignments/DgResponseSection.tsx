"use client";

import type { Dispatch, SetStateAction } from "react";
import { CalendarClock, Hourglass } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment } from "@/lib/types";

export function DgResponseSection({
  a,
  actions,
  slider,
  setSlider,
  lastActionDraft,
  setLastActionDraft,
  canEditProgress,
  canDeclareEnd,
  submitProgress,
  openExtSheet,
  declareEnd,
}: {
  a: Assignment;
  actions: Assignment["actions"];
  slider: number;
  setSlider: Dispatch<SetStateAction<number>>;
  lastActionDraft: string;
  setLastActionDraft: Dispatch<SetStateAction<string>>;
  canEditProgress: boolean;
  canDeclareEnd: boolean;
  submitProgress: () => void;
  openExtSheet: () => void;
  declareEnd: () => void;
}) {
  return (
          <section>
            <h3 className="mb-2 mt-1 text-xs font-bold text-cmuted">بخش مدیر اجرایی</h3>
            <div className="space-y-3">
              {/* کنترل درصد پیشرفت */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
                <div className="num text-center text-[27px] font-extrabold leading-none text-ctext">
                  ٪{toFa(slider)}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={slider}
                  disabled={!canEditProgress}
                  onChange={(e) => setSlider(Number(e.target.value))}
                  className="mt-3 w-full accent-cprimary disabled:opacity-50"
                  aria-label="درصد پیشرفت اقدام"
                />
                <div className="num mt-1 flex justify-between text-[11px] text-cmuted">
                  <span>٪۰</span>
                  <span>٪۱۰۰</span>
                </div>
                <div className="mt-2.5 flex justify-center">
                  <button
                    onClick={submitProgress}
                    disabled={!canEditProgress}
                    className="rounded-lg bg-cprimary-soft px-3 py-1.5 text-[13.5px] font-extrabold text-cprimary transition-transform active:scale-95 disabled:opacity-50"
                  >
                    ثبت پیشرفت
                  </button>
                </div>
              </div>

              {/* خلاصه آخرین اقدام */}
              <div>
                <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  خلاصه آخرین اقدام انجام‌شده:
                </label>
                <textarea
                  value={lastActionDraft}
                  onChange={(e) => setLastActionDraft(e.target.value)}
                  disabled={!canEditProgress}
                  className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60 disabled:opacity-60"
                  placeholder="خلاصه اقدام انجام‌شده را ثبت کنید..."
                />
              </div>

              {/* اعلان انتظار بررسی تمدید */}
              {a.status === "awaiting_ext" && (
                <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3.5 py-2.5 text-[13.5px] font-bold text-cwarn">
                  درخواست تمدید شما در انتظار بررسی است
                </div>
              )}

              {/* درخواست تمدید مهلت — مجوز extensions.request (مجری یا دفتر) */}
              {(actions?.canRequestExtension ?? false) && (
                <button
                  onClick={openExtSheet}
                  disabled={a.status === "awaiting_ext" || a.status === "archived"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-cwarn py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  <CalendarClock size={16} aria-hidden />
                  درخواست تمدید مهلت
                </button>
              )}

              {/* اعلام پایان و ارسال جهت تایید اختتام */}
              <button
                onClick={declareEnd}
                disabled={!canDeclareEnd}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-csuccess py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Hourglass size={16} aria-hidden />
                اعلام پایان اقدام و ارسال جهت تایید اختتام
              </button>
              {!canDeclareEnd && (
                <p className="-mt-1.5 text-center text-[12px] text-cmuted">
                  برای اعلام پایان، پیشرفت را ٪۱۰۰ کنید
                </p>
              )}
            </div>
          </section>
  );
}
