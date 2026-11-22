"use client";

import type { Dispatch, SetStateAction } from "react";
import { ArrowLeft, Check, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { toFa } from "@/lib/format";
import { jD } from "@/lib/persian";
import { ReopenButton } from "@/components/shared/ReopenButton";
import type { Assignment, Person } from "@/lib/types";

export function OfficeDecisionSection({
  a,
  executors,
  isDecisionMaker,
  isExtensionDecider,
  onEditAssignment,
  approveExt,
  rejectExt,
  approveClosure,
  setDefectNote,
  setDefectOpen,
  terminate,
  sendReminder,
  reopenAssignment,
}: {
  a: Assignment;
  executors: Person[];
  isDecisionMaker: boolean;
  isExtensionDecider: boolean;
  onEditAssignment?: (id: string) => void;
  approveExt: () => void;
  rejectExt: () => void;
  approveClosure: () => void;
  setDefectNote: Dispatch<SetStateAction<string>>;
  setDefectOpen: Dispatch<SetStateAction<boolean>>;
  terminate: () => void;
  sendReminder: (id: string) => void;
  reopenAssignment: (id: string) => void;
}) {
  return (
          <section>
            <h3 className="mb-2 mt-1 text-xs font-bold text-cmuted">مدیریت دفتر و کنترل عالی</h3>
            <div className="space-y-2.5">
              {/* ویرایش اصل تکلیف — همان فرم بازطراحی‌شدهٔ ثبت با مقداردهی از تکلیف موجود */}
              {isDecisionMaker && onEditAssignment && (
                <button
                  onClick={() => onEditAssignment(a.id)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cprimary/50 bg-cprimary-soft py-2.5 text-[14.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
                >
                  <Pencil size={15} aria-hidden />
                  ویرایش تکلیف با فرم ثبت
                </button>
              )}

              {/* تذکر فوری به مدیرکل */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                <button
                  onClick={() => {
                    sendReminder(a.id);
                    toast.success("تذکر فوری برای مدیرکل ارسال شد");
                  }}
                  disabled={a.status !== "active"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cdanger/50 py-2.5 text-[14.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  <Send size={15} className="-scale-x-100" aria-hidden />
                  ارسال تذکر فوری به مدیرکل
                </button>
                <p className="num mt-1.5 text-center text-[12.5px] text-cmuted">
                  تذکرهای ارسال‌شده: {toFa(a.remindersSent)}
                </p>
              </div>

              {/* کارت درخواست تمدید در انتظار تصمیم */}
              {a.status === "awaiting_ext" && a.extRequest && (
                <div className="rounded-2xl border border-cwarn/40 bg-cwarn/10 p-3.5">
                  <p className="text-[14px] font-extrabold text-cwarn">
              {isExtensionDecider ? "درخواست تمدید مهلت مدیرکل مجری" : "درخواست تمدید در انتظار تصمیم معاون"}
            </p>
                  <div className="mt-2 space-y-1 text-[13px] text-csoft">
                    <p>
                      درخواست‌کننده: <span className="font-semibold">{executors[0]?.name ?? "—"}</span>
                    </p>
                    <p className="num">
                      مهلت فعلی: {jD(a.deadlineDateKey)}
                      {/* RTL: فلش پیشروی به سمت چپ (مطابق طرح) */}
                      <ArrowLeft size={12} aria-hidden className="mx-0.5 inline-block align-middle text-cmuted" />{" "}
                      مهلت درخواستی:{" "}
                      <span className="font-bold text-cwarn">{jD(a.extRequest.newDateKey)}</span>
                    </p>
                    <p>علت: {a.extRequest.reason}</p>
                  </div>
                  {isExtensionDecider ? (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        onClick={approveExt}
                        className="flex-1 rounded-xl bg-csuccess py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.97]"
                      >
                        تایید تمدید
                      </button>
                      <button
                        onClick={rejectExt}
                        className="rounded-xl border border-cdanger px-5 py-2.5 text-[14px] font-extrabold text-cdanger transition-transform active:scale-[0.97]"
                      >
                        رد
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12.5px] text-cmuted">
                      تصمیم دربارهٔ تمدید فقط با معاون است؛ این درخواست برای پیگیری به ایشان ارجاع داده شده است.
                    </p>
                  )}
                </div>
              )}

              {/* ردیف تصمیم اختتام */}
              {a.status === "awaiting_closure" && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={approveClosure}
                    className="flex-1 rounded-xl bg-csuccess py-3 text-[14.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
                  >
                    تایید و بایگانی نهایی
                  </button>
                  <button
                    onClick={() => {
                      setDefectNote("");
                      setDefectOpen(true);
                    }}
                    className="rounded-xl border border-cdanger px-4 py-3 text-[13.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98]"
                  >
                    رد و بازگشت به چرخه
                  </button>
                </div>
              )}

              {/* خاتمه و بایگانی مستقیم توسط دفتر */}
              <button
                onClick={terminate}
                disabled={a.status === "archived"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Check size={16} aria-hidden />
                تایید نهایی، اختتام و خروج از گردش
              </button>

              {/* بازگشایی تکلیف بایگانی‌شده (دو-مرحله‌ای) */}
              {a.status === "archived" && (
                <ReopenButton
                  onConfirm={() => {
                    reopenAssignment(a.id);
                    toast.success("تکلیف به چرخه اقدام بازگشت");
                  }}
                />
              )}
            </div>
          </section>
  );
}
