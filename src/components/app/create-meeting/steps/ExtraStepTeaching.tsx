"use client";

// بخش «مشخصات آموزشی» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { GraduationCap } from "lucide-react";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";

export function ExtraStepTeaching({ c }: { c: WizardCtl }) {
  return (
    <>
      {/* مشخصات آموزشی — فقط انواع تدریس */}
      {c.isTeaching && (
        <Section icon={GraduationCap} title="مشخصات آموزشی">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meeting-term" className="mb-1 block text-[11.5px] text-cmuted">
                ترم
              </label>
              <input
                id="meeting-term"
                value={c.term}
                onChange={(e) => c.setTerm(e.target.value)}
                placeholder="مثال: ۱۴۰۴-۲"
                className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
            <div>
              <label htmlFor="meeting-course" className="mb-1 block text-[11.5px] text-cmuted">
                نام درس
              </label>
              <input
                id="meeting-course"
                value={c.courseName}
                onChange={(e) => c.setCourseName(e.target.value)}
                placeholder="مثال: ریاضی ۲"
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
          </div>
        </Section>
      )}
    </>
  );
}
