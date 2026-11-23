"use client";

// گام ۳ — حاضرین و مهمانان — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
import { BookUser, Plus, Users, X } from "lucide-react";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "../../Avatar";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";
export function PeopleStep({
  c,
  personById,
}: {
  c: WizardCtl;
  personById: ReturnType<typeof usePersonLookup>;
}) {
  return (
    <>
      <Section
        icon={Users}
        title="حاضرین داخلی"
        aside={
          <button
            type="button"
            onClick={() => c.setPickPeople(true)}
            aria-label="افزودن حاضرین"
            className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-3 py-1.5 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary/15"
          >
            <Plus size={12} aria-hidden />
            افزودن
          </button>
        }
      >
        <p className="mb-2 text-[11.5px] text-cmuted">اختیاری — تعیین نقش و حضور اجباری در برگهٔ انتخاب</p>
        {c.participants.length === 0 ? (
          <button
            type="button"
            onClick={() => c.setPickPeople(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
          >
            <Users size={15} aria-hidden />
            هنوز کسی افزوده نشده — انتخاب حاضرین
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {c.participants.map((pid) => {
              const p = personById(pid);
              const required = c.requiredParticipants.includes(pid);
              return (
                <span
                  key={pid}
                  className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-1 pr-2"
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={24} />
                  <span className="text-[13px] font-bold">{p.name}</span>
                  {required && (
                    <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[10px] font-bold text-cwarn">
                      اجباری
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      c.setParticipants((ps) => ps.filter((x) => x !== pid));
                      c.setRequiredParticipants((rs) => rs.filter((x) => x !== pid));
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                    aria-label={`حذف ${p.name}`}
                  >
                    <X size={12} aria-hidden />
                  </button>
                </span>
              );
            })}
          </div>
        )}
        {/* افزودن از دفترچهٔ مخاطبین — هم‌تراز با وب: تطبیق‌شده‌ها داخلی، بقیه مهمان بیرونی */}
        <button
          type="button"
          onClick={() => c.setPickContactsPeople(true)}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13px] font-bold text-csoft transition-colors hover:border-csuccess/50 hover:text-csuccess"
        >
          <BookUser size={14} aria-hidden />
          افزودن از دفترچهٔ مخاطبین
        </button>
      </Section>

      <Section
        icon={Users}
        title="مهمانان بیرونی"
        aside={
          <button
            type="button"
            onClick={() => c.setPickGuests(true)}
            aria-label="افزودن مهمان"
            className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-3 py-1.5 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary/15"
          >
            <Plus size={12} aria-hidden />
            افزودن
          </button>
        }
      >
        {c.guests.length === 0 ? (
          <button
            type="button"
            onClick={() => c.setPickGuests(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
          >
            <Users size={15} aria-hidden />
            مهمانی افزوده نشده — از دفترچه، گوشی یا دستی
          </button>
        ) : (
          <div className="space-y-1.5">
            {c.guests.map((g, i) => (
              <div
                key={i}
                className={
                  "flex items-center justify-between gap-2 rounded-xl border bg-ccard2 px-3 py-2 " +
                  (g.name.trim() ? "border-cborder" : "border-cdanger/50")
                }
              >
                <div className="min-w-0">
                  <p className={"truncate text-[13.5px] font-bold " + (g.name.trim() ? "" : "text-cdanger")}>
                    {g.name.trim() || "نام مهمان خالی است"}
                  </p>
                  <p className="truncate text-[11px] text-cmuted">
                    {[g.position, g.org].filter(Boolean).join(" • ")}
                    {g.mobile ? (g.position || g.org ? " • " : "") + g.mobile : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => c.setGuests((prev) => prev.filter((_, gi) => gi !== i))}
                  aria-label={`حذف ${g.name || "مهمان"}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                >
                  <X size={13} aria-hidden />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => c.setPickGuests(true)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[12.5px] font-bold text-csoft"
            >
              <Plus size={12} aria-hidden />
              ویرایش مهمانان
            </button>
          </div>
        )}
      </Section>
    </>
  );
}

/* ============ مرحلهٔ ۴ — تکمیل و تنظیمات + مرور و ثبت ============ */
