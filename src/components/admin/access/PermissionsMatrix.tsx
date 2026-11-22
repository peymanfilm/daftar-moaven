"use client";

// ستون اصلی پن نقش‌ها — جست‌وجو، پرش گروهی و آکاردئون مجوزها — جداشده از RolesPane (حرکت صرف کد؛ بدون تغییر رفتار)

import type { Dispatch, SetStateAction } from "react";
import {
  ChevronDown,
  Lock,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toFaDigits as toFa } from "@/lib/digits";
import type { AccessOverview } from "@/lib/admin-api";
import { AdminInput, EmptyState } from "../ui";
import { GROUP_ICON, PermBadge, Switch, type PermState } from "./shared";

type PermissionGroup = {
  key: string;
  title: string;
  order: number;
  perms: AccessOverview["permissions"];
};

export function PermissionsMatrix({
  permQuery,
  setPermQuery,
  collapsed,
  setCollapsed,
  isSearching,
  grouped,
  filteredGrouped,
  stateOf,
  toggle,
  setGroupAll,
  toggleGroupOpen,
  staged,
  jumpToGroup,
}: {
  permQuery: string;
  setPermQuery: Dispatch<SetStateAction<string>>;
  collapsed: Set<string>;
  setCollapsed: Dispatch<SetStateAction<Set<string>>>;
  isSearching: boolean;
  grouped: PermissionGroup[];
  filteredGrouped: PermissionGroup[];
  stateOf: (permissionId: string) => PermState | null;
  toggle: (permissionId: string, current: boolean) => void;
  setGroupAll: (perms: AccessOverview["permissions"], enabled: boolean) => void;
  toggleGroupOpen: (key: string) => void;
  staged: Map<string, boolean>;
  jumpToGroup: (key: string) => void;
}) {
  return (
    <>
        {/* ستون اصلی — جست‌وجو، پرش گروهی و آکاردئون مجوزها */}
        <div className="order-1 min-w-0 space-y-3 xl:col-start-2 xl:row-start-1">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted"
              aria-hidden
            />
            <AdminInput
              value={permQuery}
              onChange={(e) => {
                const v = e.target.value;
                setPermQuery(v);
                // آغاز جست‌وجو، همهٔ گروه‌ها را باز می‌کند تا نتیجه همان‌جا دیده شود
                if (v.trim()) setCollapsed(new Set());
              }}
              placeholder="جست‌وجوی مجوز — عنوان یا شرح…"
              aria-label="جست‌وجو در مجوزها"
              className="pr-9"
            />
            {permQuery && (
              <button
                type="button"
                onClick={() => setPermQuery("")}
                aria-label="پاک‌کردن جست‌وجو"
                className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:bg-ccard2 hover:text-ctext focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
              >
                <X size={13} aria-hidden />
              </button>
            )}
          </div>

          {!isSearching && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cmuted">
                <SlidersHorizontal size={11} aria-hidden />
                پرش:
              </span>
              {grouped.map((g) => {
                const Icon = GROUP_ICON[g.key];
                const gOn = g.perms.filter((p) => stateOf(p.id)?.effective).length;
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => jumpToGroup(g.key)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-cborder bg-ccard px-2 text-[11.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
                  >
                    {Icon && <Icon size={11} aria-hidden />}
                    {g.title}
                    <span className="num text-[10px] font-black text-cmuted">
                      {toFa(gOn)}/{toFa(g.perms.length)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredGrouped.length === 0 ? (
            <EmptyState
              icon={<Search size={22} />}
              title="موردی یافت نشد"
              hint="هیچ مجوزی با این عبارت یافت نشد؛ عبارت کوتاه‌تری را امتحان کنید."
            />
          ) : (
            <div className="space-y-2">
              {filteredGrouped.map((g) => {
                const open = !collapsed.has(g.key);
                const gOn = g.perms.filter((p) => stateOf(p.id)?.effective).length;
                const gPct = g.perms.length ? Math.round((gOn / g.perms.length) * 100) : 0;
                const GroupIcon = GROUP_ICON[g.key] ?? SlidersHorizontal;
                const allOn = gOn === g.perms.length;
                return (
                  <section
                    key={g.key}
                    id={`perm-group-${g.key}`}
                    className="scroll-mt-3 overflow-hidden rounded-2xl border border-cborder bg-ccard"
                  >
                    <header className="flex flex-wrap items-center gap-2 border-b border-cborder bg-ccard2/60 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleGroupOpen(g.key)}
                        aria-expanded={open}
                        className="flex min-h-11 min-w-[150px] flex-1 items-center gap-3 rounded-lg px-1 text-right focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ccard text-cprimary">
                          <GroupIcon size={17} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-bold text-ctext">
                          {g.title}
                        </span>
                        <span className="num inline-flex shrink-0 items-center rounded bg-ccard px-1.5 py-0.5 text-[10px] font-black text-csoft">
                          {toFa(gOn)}/{toFa(g.perms.length)}
                        </span>
                        <ChevronDown
                          size={13}
                          className={"shrink-0 text-cmuted transition-transform " + (open ? "rotate-180" : "")}
                          aria-hidden
                        />
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setGroupAll(g.perms, true)}
                          disabled={allOn}
                          aria-label={`فعال‌کردن همهٔ مجوزهای ${g.title}`}
                          className="inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center gap-0.5 rounded-md border border-cborder bg-ccard text-[10.5px] font-black text-csuccess transition-colors hover:border-csuccess/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={9} aria-hidden />
                          همه
                        </button>
                        <button
                          type="button"
                          onClick={() => setGroupAll(g.perms, false)}
                          disabled={gOn === 0}
                          aria-label={`غیرفعال‌کردن همهٔ مجوزهای ${g.title}`}
                          className="inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center gap-0.5 rounded-md border border-cborder bg-ccard text-[10.5px] font-black text-cdanger transition-colors hover:border-cdanger/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus size={9} aria-hidden />
                          هیچ
                        </button>
                      </div>
                    </header>

                    {open && (
                      <>
                        <div className="flex items-center gap-2 px-2.5 py-1">
                          <div className="h-1 flex-1 rounded-full bg-cmuted/15">
                            <div
                              className="h-full rounded-full bg-cprimary transition-all"
                              style={{ width: `${Math.max(gPct, 1)}%` }}
                            />
                          </div>
                          <span className="num shrink-0 text-[10px] font-black text-cmuted">{toFa(gPct)}٪</span>
                        </div>
                        <ul className="divide-y divide-cborder/60">
                          {g.perms.map((p) => {
                            const st = stateOf(p.id);
                            if (!st) return null;
                            const editable = st.kind === "on" || st.kind === "off";
                            const granting = staged.get(p.id) === true;
                            const stagedNow = staged.has(p.id);
                            return (
                              <li
                                key={p.id}
                                className={
                                  "flex items-center gap-3 px-4 py-3 transition-colors " +
                                  (stagedNow
                                    ? granting
                                      ? "bg-csuccess/6"
                                      : "bg-cdanger/6"
                                    : "hover:bg-ccard2/40")
                                }
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span
                                      className="text-sm font-bold text-ctext"
                                      title={p.title}
                                    >
                                      {p.title}
                                    </span>
                                    {/* برچسب فقط برای حالت‌های قفل — در ردیف‌های عادی خود سوییچ گویاست */}
                                    {!editable && <PermBadge state={st} />}
                                    {stagedNow && (
                                      <span
                                        className={
                                          "inline-flex items-center gap-0.5 rounded px-1 py-0 text-[9.5px] font-black " +
                                          (granting
                                            ? "bg-csuccess/15 text-csuccess"
                                            : "bg-cdanger/15 text-cdanger")
                                        }
                                      >
                                        {granting ? <Plus size={8} aria-hidden /> : <Minus size={8} aria-hidden />}
                                        {granting ? "در انتظار اعطا" : "در انتظار سلب"}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 flex min-w-0 flex-wrap items-center gap-1 text-xs leading-5 text-cmuted">
                                    <span title={p.description}>
                                      {p.description}
                                    </span>
                                    <span className="num shrink-0 text-cmuted/70">
                                      · {st.domainLabel ?? "—"}
                                    </span>
                                    {st.kind === "locked_on" && st.reason && (
                                      <span className="inline-flex shrink-0 items-center gap-0.5 text-cprimary">
                                        <Lock size={8} aria-hidden />
                                        ثابت
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <Switch
                                  on={st.effective}
                                  disabled={!editable}
                                  locked={st.kind === "locked_on"}
                                  onChange={() => toggle(p.id, st.effective)}
                                  label={p.title}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          <p className="rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[11px] font-semibold leading-5 text-cmuted">
            هر تغییر پس از ذخیره با دلیل در تاریخچهٔ ممیزی ثبت می‌شود و فوراً روی همهٔ کاربران آن نقش اثر
            می‌گذارد. اعطا یا سلب برای «یک کاربر خاص» از تب «کاربران و نقش‌ها» با دکمهٔ مجوزها انجام می‌شود.
          </p>
        </div>
    </>
  );
}
