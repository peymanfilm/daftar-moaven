"use client";

// بخش «واحدهای سازمانی (جلسهٔ مشترک)» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { Network, Plus } from "lucide-react";
import { toast } from "sonner";
import { createOrgUnit } from "@/lib/endpoints";
import type { WizardCtl } from "../useCreateMeeting";
import { Collapsible } from "./primitives";

export function ExtraStepUnits({
  c,
  openGroups,
  toggleGroup,
}: {
  c: WizardCtl;
  openGroups: Record<string, boolean>;
  toggleGroup: (k: string) => void;
}) {
  return (
    <>
      {/* واحدهای سازمانی — گروه بازشونده */}
      <Collapsible
        icon={Network}
        title="واحدهای سازمانی (جلسهٔ مشترک)"
        summary={
          c.organizerUnitId || c.hostUnitId
            ? `${c.units.find((u) => u.id === c.organizerUnitId)?.name ?? ""}${c.hostUnitId ? " / " + c.units.find((u) => u.id === c.hostUnitId)?.name : ""}`
            : undefined
        }
        open={openGroups.units}
        onToggle={() => toggleGroup("units")}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="unit-organizer" className="mb-1 block text-[11.5px] text-cmuted">برگزارکننده</label>
            <select
              id="unit-organizer"
              value={c.organizerUnitId}
              onChange={(e) => c.setOrganizerUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="unit-host" className="mb-1 block text-[11.5px] text-cmuted">میزبان</label>
            <select
              id="unit-host"
              value={c.hostUnitId}
              onChange={(e) => c.setHostUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
        {c.units.length > 0 && (
          <div className="mt-2.5">
            <span className="mb-1.5 block text-[11.5px] text-cmuted">سایر واحدهای مرتبط</span>
            <div className="flex flex-wrap gap-1.5">
              {c.units
                .filter((u) => u.id !== c.organizerUnitId && u.id !== c.hostUnitId)
                .map((u) => {
                  const on = c.relatedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        c.setRelatedUnitIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                        )
                      }
                      aria-pressed={on}
                      className={
                        "rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
                        (on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                      }
                    >
                      {u.name}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
        <div className="mt-2.5 flex gap-2">
          <input
            id="new-unit-name"
            placeholder="ثبت واحد جدید — مثال: معاونت برنامه‌ریزی"
            className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const input = e.currentTarget;
                const name = input.value.trim();
                if (name.length < 2) {
                  toast.error("نام واحد را وارد کنید");
                  return;
                }
                void createOrgUnit(name)
                  .then(() => {
                    toast.success(`واحد «${name}» ثبت شد`);
                    input.value = "";
                    c.refreshOrgUnits?.();
                  })
                  .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById("new-unit-name") as HTMLInputElement | null;
              const name = input?.value.trim() ?? "";
              if (name.length < 2) {
                toast.error("نام واحد را وارد کنید");
                return;
              }
              void createOrgUnit(name)
                .then(() => {
                  toast.success(`واحد «${name}» ثبت شد`);
                  if (input) input.value = "";
                  c.refreshOrgUnits?.();
                })
                .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
            }}
            className="flex h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-cprimary px-3.5 text-[13.5px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={14} aria-hidden />
            ثبت
          </button>
        </div>
      </Collapsible>
    </>
  );
}
