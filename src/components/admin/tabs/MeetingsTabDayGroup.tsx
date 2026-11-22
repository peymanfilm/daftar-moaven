"use client";

// گروه روزی در فهرست مدیریت رویدادها — سرگروه چسبان (باز/بسته، نوار رنگ روز، چیپ تاریخ)
// و بدنهٔ باز شامل ردیف‌های رویداد همان روز. استخراج‌شده به‌صورت مکانیکی از MeetingsTab.

import type { Dispatch, SetStateAction } from "react";
import { ChevronDown } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { fmtJDateLong, parseJKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
import { MeetingsTabRowCard } from "./MeetingsTabRowCard";

export function MeetingsTabDayGroup({
	g,
	closedDays,
	setClosedDays,
	todayKey,
	nowMin,
	nowMs,
	users,
	me,
	markDone,
	restore,
	setDetail,
	setEditTarget,
	setDuplicateTarget,
	setFormOpen,
	setCancelTarget,
}: {
	g: { key: string; items: Meeting[] };
	closedDays: Record<string, boolean>;
	setClosedDays: Dispatch<SetStateAction<Record<string, boolean>>>;
	todayKey: string;
	nowMin: number;
	nowMs: number;
	users: ServerUser[];
	me: ServerUser;
	markDone: (m: Meeting) => Promise<void>;
	restore: (m: Meeting) => Promise<void>;
	setDetail: Dispatch<SetStateAction<Meeting | null>>;
	setEditTarget: Dispatch<SetStateAction<Meeting | null>>;
	setDuplicateTarget: Dispatch<SetStateAction<Meeting | null>>;
	setFormOpen: Dispatch<SetStateAction<boolean>>;
	setCancelTarget: Dispatch<SetStateAction<Meeting | null>>;
}) {
	const open = !closedDays[g.key];
	const isTodayGroup = g.key === todayKey;
	const isPastGroup = g.key < todayKey;
	return (
		<section
			className={
				"rounded-2xl border bg-ccard focus-within:border-cprimary/40 " +
				(isTodayGroup ? "border-cprimary/35" : isPastGroup ? "border-cborder" : "border-cborder")
			}
			style={
				!isTodayGroup && !isPastGroup
					? { borderColor: "color-mix(in srgb, var(--indigo) 22%, transparent)" }
					: undefined
			}
		>
			{/* سرگروه روز — چسبان تا در فهرست بلند گم نشوید */}
			<button
				type="button"
				onClick={() => setClosedDays((prev) => ({ ...prev, [g.key]: !prev[g.key] }))}
				aria-expanded={open}
				aria-controls={`day-group-${g.key}`}
				className={
					"sticky top-0 z-10 flex w-full items-center gap-2.5 border-b border-cborder px-3 py-2.5 text-right transition-colors hover:bg-ccard2 " +
					(isTodayGroup ? "bg-cprimary-soft " : "bg-ccard2 ") +
					(open ? "rounded-t-2xl" : "rounded-2xl border-b-0")
				}
			>
				{/* نوار رنگ روز — همان منطق رنگ چیپ، برای دیدهشدن از دور */}
				<span
					aria-hidden
					className="h-8 w-[3px] shrink-0 rounded-full"
					style={{
						background: isTodayGroup
							? "var(--primary)"
							: isPastGroup
								? "var(--muted)"
								: "var(--indigo)",
					}}
				/>

				{/* چیپ روز — رنگ = نسبت روز با امروز (گذشته/امروز/آینده) */}
				<span
					className={
						"num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[16px] font-black leading-none " +
						(isTodayGroup
							? "border-cprimary/40 bg-ccard text-cprimary"
							: isPastGroup
								? "border-cborder bg-ccard2 text-muted"
								: "border-cborder bg-ccard text-ctext")
					}
					style={
						!isTodayGroup && !isPastGroup
							? { borderColor: "color-mix(in srgb, var(--indigo) 35%, transparent)", color: "var(--indigo)" }
							: undefined
					}
					aria-hidden
				>
					{toFa(parseJKey(g.key).jd)}
				</span>
				<span className="min-w-0">
					<span
						className={
							"block truncate text-[14px] font-extrabold " +
							(isTodayGroup ? "text-cprimary" : "text-ctext")
						}
					>
						{fmtJDateLong(g.key)}
					</span>
					<span className="num mt-0.5 flex items-center gap-1.5 text-[11.5px] font-bold text-cmuted">
						{toFa(g.items.length)} رویداد
						{g.items.some((x) => x.status === "done") && (
							<span className="rounded-full bg-csuccess/12 px-1.5 text-[10.5px] font-black text-csuccess">
								{toFa(g.items.filter((x) => x.status === "done").length)} انجام شد
							</span>
						)}
						{g.items.some((x) => x.status === "cancelled") && (
							<span className="rounded-full bg-cdanger/12 px-1.5 text-[10.5px] font-black text-cdanger">
								{toFa(g.items.filter((x) => x.status === "cancelled").length)} لغو
							</span>
						)}
					</span>
				</span>
				{isTodayGroup && (
					<span className="shrink-0 rounded-full bg-cprimary px-2 py-0.5 text-[10.5px] font-extrabold text-white">
						امروز
					</span>
				)}
				<ChevronDown
					size={16}
					className={"mr-auto shrink-0 text-cmuted transition-transform " + (open ? "" : "-rotate-90")}
					aria-hidden
				/>
			</button>

			{open && (
				<div id={`day-group-${g.key}`} role="list" className="flex flex-col gap-3 bg-ccard2/40 p-3 sm:p-4">
					{g.items.map((m) => (
						<MeetingsTabRowCard
							key={m.id}
							m={m}
							users={users}
							todayKey={todayKey}
							nowMin={nowMin}
							nowMs={nowMs}
							me={me}
							markDone={markDone}
							restore={restore}
							setDetail={setDetail}
							setEditTarget={setEditTarget}
							setDuplicateTarget={setDuplicateTarget}
							setFormOpen={setFormOpen}
							setCancelTarget={setCancelTarget}
						/>
					))}
				</div>
			)}
		</section>
	);
}
