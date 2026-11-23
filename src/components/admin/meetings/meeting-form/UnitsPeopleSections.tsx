"use client";

// مرحله‌های «واحد برگزارکننده»، «شرکت‌کنندگان داخلی» و «مهمانان بیرونی»
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲) — بازطراحی ۱۴۰۴:
// واحد فقط یک ورودی تایپی (کمبوباکس با ثبت واحد جدید)، شرکت‌کنندگان داخلی
// با نقش هر فرد و آواتار رنگی از مجموعه معاونت.

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { BookUser, Check, ChevronDown, Network, Plus, Search, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";
import { PARTICIPANT_ROLE_LABEL } from "@/lib/sms-templates";
import type { ParticipantRole } from "@/lib/types";
import type { OrgUnit } from "@/lib/admin-api";
import type { ServerUser } from "@/lib/endpoints";
import { AdminInput } from "../../ui";
import { Section } from "./form-fields";
import { ContactsPeoplePicker, type ContactsPeopleResult } from "./ContactsPeoplePicker";
import { GuestsEditor, type GuestRow } from "../GuestsEditor";

/** ترتیب نقش‌ها در انتخاب‌گر — عضو پیش‌فرض است */
const ROLE_ORDER: ParticipantRole[] = ["chair", "secretary", "member", "guest"];

/**
 * کمبوباکس واحد سازمانی — الگوی LocationCombobox:
 * باز کردن فهرست همهٔ واحد‌ها را نشان می‌دهد؛ با تایپ، پیشنهادها نرمال‌سازی‌شده
 * فیلتر می‌شوند؛ اگر نام مطابق هیچ واحدی نبود، «ثبت واحد جدید» در همان فهرست
 * پیشنهاد می‌شود و با Enter/کلیک ساخته و انتخاب می‌شود.
 */
export function UnitCombobox({
  units,
  valueId,
  onPick,
  onCreate,
}: {
  units: OrgUnit[];
  valueId: string;
  onPick: (id: string) => void;
  onCreate: (name: string) => Promise<OrgUnit | null>;
}) {
  const [open, setOpen] = useState(false);
  // null = کاربر در این باز شدن هنوز چیزی تایپ نکرده — نام واحد انتخابی نشان داده می‌شود
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selected = units.find((u) => u.id === valueId);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(null);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query === null ? "" : norm(query.trim());
    if (!q) return units;
    return units.filter((u) => norm(u.name).includes(q));
  }, [units, query]);

  // نام تایپ‌شده با هیچ واحدی یکی نیست → گزینهٔ «ثبت واحد جدید» فعال می‌شود
  const createName = query?.trim() ?? "";
  const canCreate = createName.length >= 2 && !units.some((u) => norm(u.name) === norm(createName));

  const openList = () => {
    setActive(0);
    setOpen(true);
  };
  const closeList = () => {
    setOpen(false);
    setQuery(null);
  };
  const pick = (id: string) => {
    onPick(id);
    closeList();
  };
  const create = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const unit = await onCreate(createName);
      if (unit) pick(unit.id);
      else closeList();
    } finally {
      setCreating(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const max = (canCreate ? filtered.length : filtered.length - 1) || 0;
      if (!open) openList();
      else setActive((i) => Math.min(max, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (active < filtered.length && filtered[active]) pick(filtered[active].id);
      else if (canCreate) void create();
    } else if (e.key === "Escape" && open) {
      // فقط فهرست بسته شود — بازشدگی Esc به دیالوگ اصلی نشت نمی‌کند
      e.preventDefault();
      e.stopPropagation();
      closeList();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <input
          value={query ?? selected?.name ?? ""}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onFocus={openList}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-controls="meeting-unit-options"
          aria-autocomplete="list"
          aria-label="واحد برگزارکننده"
          placeholder="نام واحد — از فهرست انتخاب کنید یا بنویسید"
          className="w-full rounded-xl border border-cborder bg-ccard2 pe-16 ps-9 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors placeholder:text-cmuted/70 focus:border-cprimary/60"
        />
        <Network
          size={15}
          className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-cmuted"
          aria-hidden
        />
        <button
          type="button"
          onClick={() => (open ? closeList() : openList())}
          aria-label={open ? "بستن فهرست واحدها" : "نمایش فهرست واحدها"}
          className="absolute top-1/2 end-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:text-ctext"
        >
          <ChevronDown size={15} className={"transition-transform " + (open ? "rotate-180" : "")} aria-hidden />
        </button>
        {selected && query === null && (
          <button
            type="button"
            onClick={() => onPick("")}
            aria-label="حذف واحد انتخاب‌شده"
            className="absolute top-1/2 end-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
          >
            <X size={14} aria-hidden />
          </button>
        )}
      </div>

      {open && (
        <div
          id="meeting-unit-options"
          role="listbox"
          aria-label="واحدهای سازمانی"
          className="slim-scroll absolute inset-x-0 top-full z-10 mt-1.5 max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-cborder bg-ccard-solid p-1.5 shadow-lg"
        >
          {filtered.map((u, i) => {
            const isSelected = u.id === valueId;
            return (
              <button
                key={u.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                // mousedown تا پیش از blur شدن input، انتخاب ثبت شود
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(u.id);
                }}
                onMouseEnter={() => setActive(i)}
                className={
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-[13px] font-bold transition-colors " +
                  (i === active ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2")
                }
              >
                <Network size={13} className="shrink-0 opacity-70" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{u.name}</span>
                {isSelected && <Check size={13} className="shrink-0" aria-hidden />}
              </button>
            );
          })}
          {canCreate && (
            <button
              type="button"
              role="option"
              aria-selected={active >= filtered.length}
              onMouseDown={(e) => {
                e.preventDefault();
                void create();
              }}
              onMouseEnter={() => setActive(filtered.length)}
              className={
                "flex w-full items-center gap-2 rounded-lg border border-dashed px-2.5 py-2 text-right text-[13px] font-bold transition-colors " +
                (active >= filtered.length
                  ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                  : "border-cborder text-csoft hover:bg-ccard2")
              }
            >
              <Plus size={13} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                ثبت واحد جدید: «{createName}»
              </span>
              {creating && <span className="num shrink-0 text-[11px] text-cmuted">…</span>}
            </button>
          )}
          {filtered.length === 0 && !canCreate && (
            <p className="px-2.5 py-2 text-[12px] font-semibold text-cmuted">
              {createName.length > 0
                ? "نام واحد حداقل ۲ حرف باید باشد."
                : "هنوز واحدی ثبت نشده — نام واحد را بنویسید."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** واحدهای سازمانی — فقط یک واحد (برگزارکننده) با انتخاب تایپی و ثبت واحد جدید */
export function UnitsSection({
  step,
  units,
  organizerUnitId,
  setOrganizerUnitId,
  createUnit,
}: {
  step: number;
  units: OrgUnit[];
  organizerUnitId: string;
  setOrganizerUnitId: (id: string) => void;
  createUnit: (name: string) => Promise<OrgUnit | null>;
}) {
  const selected = units.find((u) => u.id === organizerUnitId);
  return (
    <Section
      id="units"
      open={step === 3}
      tone="neutral"
      icon={<Network size={15} />}
      title="واحد برگزارکننده"
      hint="یک واحد از مجموعه معاونت — از فهرست انتخاب یا نام جدید ثبت کنید"
      status={selected?.name}
    >
      <UnitCombobox
        units={units}
        valueId={organizerUnitId}
        onPick={setOrganizerUnitId}
        onCreate={createUnit}
      />
      {selected && (
        <p className="text-[11.5px] font-semibold leading-5 text-cmuted">
          این واحد به‌عنوان برگزارکنندهٔ رویداد ثبت می‌شود.
        </p>
      )}
    </Section>
  );
}

/** حرف اول نام برای آواتار متنی */
const initialOf = (name: string) => name.trim().charAt(0) || "؟";

/** شرکت‌کنندگان داخلی — انتخاب از مجموعه معاونت یا دفترچهٔ مخاطبین برنامه + تعیین نقش هر فرد */
export function PeopleSection({
  step,
  activeUsers,
  participants,
  setParticipants,
  roles,
  setRoles,
  userQuery,
  setUserQuery,
  toggle,
  setGuests,
  guests,
}: {
  step: number;
  activeUsers: ServerUser[];
  participants: string[];
  setParticipants: (fn: (prev: string[]) => string[]) => void;
  roles: Record<string, ParticipantRole>;
  setRoles: (fn: (prev: Record<string, ParticipantRole>) => Record<string, ParticipantRole>) => void;
  userQuery: string;
  setUserQuery: (v: string) => void;
  toggle: (list: string[], id: string) => string[];
  setGuests: Dispatch<SetStateAction<GuestRow[]>>;
  /** مهمان‌های فعلی — برای حذف تکراری‌ها از انتخاب پیکر مخاطبین */
  guests: GuestRow[];
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const q = norm(userQuery.trim());
  const filtered = useMemo(
    () => (q ? activeUsers.filter((u) => norm(u.name).includes(q)) : activeUsers),
    [activeUsers, q],
  );
  const selectedUsers = useMemo(
    () => participants.map((id) => activeUsers.find((u) => u.id === id)).filter(Boolean) as ServerUser[],
    [participants, activeUsers],
  );

  /** افزودن نتایج پیکر مخاطبین — تطبیق‌شده‌ها به شرکت‌کنندگان و بقیه به مهمانان بیرونی */
  const addFromContacts = ({ users, guests }: ContactsPeopleResult) => {
    if (users.length > 0) {
      setParticipants((prev) => {
        const next = [...prev];
        for (const u of users) if (!next.includes(u.id)) next.push(u.id);
        return next;
      });
    }
    if (guests.length > 0) {
      setGuests((prev) => {
        const existingNames = new Set(prev.map((g) => norm(g.name)));
        const next = [...prev];
        for (const g of guests) if (!existingNames.has(norm(g.name))) next.push(g);
        return next;
      });
    }
    const added = users.length + guests.length;
    toast.success(
      users.length > 0 && guests.length > 0
        ? `${toFa(users.length)} شرکت‌کنندهٔ داخلی و ${toFa(guests.length)} مهمان از مخاطبین اضافه شد`
        : users.length > 0
          ? `${toFa(added)} شرکت‌کننده از مخاطبین اضافه شد`
          : `${toFa(added)} مهمان از مخاطبین اضافه شد`,
    );
  };

  return (
    <Section
      id="people"
      open={step === 2}
      tone="success"
      icon={<Users size={15} />}
      title="شرکت‌کنندگان داخلی"
      hint="از مجموعه معاونت یا دفترچهٔ مخاطبین برنامه انتخاب کنید — نقش هر فرد را مشخص کنید"
      status={participants.length ? `${toFa(participants.length)} نفر` : undefined}
    >
      {/* جست‌وجو + انتخاب از مخاطبین + انتخاب همه */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-cmuted"
            aria-hidden
          />
          <AdminInput
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="جست‌وجوی نام در مجموعه معاونت…"
            className="ps-9"
            aria-label="جست‌وجوی شرکت‌کننده"
          />
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          title="افزودن از دفترچهٔ مخاطبین برنامه — تطبیق‌شده‌ها داخلی و بقیه مهمان می‌شوند"
          className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 text-[12.5px] font-bold text-csoft transition-colors hover:border-csuccess/50 hover:text-csuccess"
        >
          <BookUser size={14} aria-hidden />
          از مخاطبین
        </button>
        <button
          type="button"
          onClick={() => {
            const allOn = activeUsers.length > 0 && participants.length === activeUsers.length;
            setParticipants(() => (allOn ? [] : activeUsers.map((u) => u.id)));
          }}
          aria-pressed={activeUsers.length > 0 && participants.length === activeUsers.length}
          className={
            "flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition-colors " +
            (activeUsers.length > 0 && participants.length === activeUsers.length
              ? "border-cprimary bg-cprimary text-white"
              : "border-cborder bg-ccard text-csoft hover:border-cprimary/50 hover:text-cprimary")
          }
        >
          <Check size={13} aria-hidden />
          {activeUsers.length > 0 && participants.length === activeUsers.length ? "لغو همه" : "همه"}
        </button>
      </div>

      {/* برگزیدگان — ردیف نقش‌دار */}
      {selectedUsers.length > 0 && (
        <div className="space-y-1.5">
          {selectedUsers.map((u) => {
            const role = roles[u.id] ?? "member";
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-csuccess/30 bg-csuccess/[0.06] px-2.5 py-2"
              >
                {u.photo ? (
                  <img
                    src={u.photo}
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white"
                    style={{ background: u.color || "var(--primary)" }}
                    aria-hidden
                  >
                    {initialOf(u.name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-extrabold text-ctext">{u.name}</p>
                  {u.roleTitle && (
                    <p className="truncate text-[10.5px] font-semibold text-cmuted">{u.roleTitle}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {ROLE_ORDER.map((r) => {
                    const on = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoles((prev) => ({ ...prev, [u.id]: r }))}
                        aria-pressed={on}
                        title={PARTICIPANT_ROLE_LABEL[r]}
                        className={
                          "min-h-[28px] rounded-full border px-2.5 text-[11px] font-bold transition-colors " +
                          (on
                            ? "border-csuccess bg-csuccess text-white"
                            : "border-cborder bg-ccard text-cmuted hover:border-csuccess/50 hover:text-csuccess")
                        }
                      >
                        {PARTICIPANT_ROLE_LABEL[r]}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                  aria-label={`حذف ${u.name}`}
                >
                  <X size={14} aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* چیدمان انتخاب — افرادی که هنوز انتخاب نشده‌اند */}
      {filtered.some((u) => !participants.includes(u.id)) && (
        <div className="flex flex-wrap gap-1.5">
          {filtered
            .filter((u) => !participants.includes(u.id))
            .map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                title={u.roleTitle}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-cborder bg-ccard px-3 text-[12.5px] font-bold text-csoft transition-colors hover:border-csuccess/40 hover:text-csuccess"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: u.color || "var(--muted)" }}
                  aria-hidden
                />
                {u.name}
              </button>
            ))}
        </div>
      )}
      {filtered.length === 0 && (
        <p className="text-[12px] font-semibold text-cmuted">
          {userQuery.trim() ? "فردی با این نام در مجموعه پیدا نشد." : "فهرست مجموعه خالی است."}
        </p>
      )}

      {/* افزودن از دفترچهٔ مخاطبین برنامه — تطبیق‌شده‌ها داخلی، بقیه مهمان بیرونی */}
      <ContactsPeoplePicker
        open={pickerOpen}
        activeUsers={activeUsers}
        participantIds={participants}
        guestNames={guests.map((g) => g.name)}
        onClose={() => setPickerOpen(false)}
        onConfirm={addFromContacts}
      />
    </Section>
  );
}

/** مهمانان بیرونی — بدون حساب کاربری، با ویرایشگر مهمان‌ها */
export function GuestsSection({
  step,
  guests,
  setGuests,
}: {
  step: number;
  guests: GuestRow[];
  setGuests: Dispatch<SetStateAction<GuestRow[]>>;
}) {
  return (
    <Section
      id="guests"
      open={step === 2}
      tone="warn"
      icon={<UserPlus size={15} />}
      title="مهمانان بیرونی"
      hint="بدون حساب کاربری — نام الزامی؛ شماره فقط برای پیامک"
      status={guests.length ? `${toFa(guests.length)} مهمان` : undefined}
    >
      <GuestsEditor guests={guests} onChange={setGuests} />
    </Section>
  );
}
