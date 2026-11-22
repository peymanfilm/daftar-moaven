"use client";

// کارت ردیف رویداد در فهرست مدیریت — نوار نوع، ساعت، عنوان و نشان‌ها، متادیتا،
// نشان‌های ویژگی (پذیرایی/جلسهٔ مشترک/تکرار/علت لغو)، شرکت‌کنندگان و عملیات رکوردی.
// استخراج‌شده به‌صورت مکانیکی از MeetingsTab (هر متغیر محلیِ قبلی، prop با همان نام است).

import type { Dispatch, SetStateAction } from "react";
import {
	Ban,
	CheckCircle2,
	Coffee,
	Copy,
	Eye,
	MapPin,
	Network,
	Pencil,
	Repeat,
	RotateCcw,
	Users,
} from "lucide-react";
import { meetingBadgeLabel, type Meeting, type MeetingStatus } from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { hasPerm } from "@/lib/menu-registry";
import { TYPE_STYLE } from "@/lib/constants";
import { startReached } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { MeetingStatusBadge } from "../meetings/MeetingStatusBadge";
import { RowAction } from "../meetings/MeetingsUi";

export function MeetingsTabRowCard({
	m,
	users,
	todayKey,
	nowMin,
	nowMs,
	me,
	markDone,
	restore,
	setDetail,
	setEditTarget,
	setDuplicateTarget,
	setFormOpen,
	setCancelTarget,
}: {
	m: Meeting;
	users: ServerUser[];
	todayKey: string;
	nowMin: number;
	nowMs: number;
	me: ServerUser;
	markDone: (m: Meeting) => Promise<void>;
	restore: (m: Meeting) => Promise<void>;
	setDetail: Dispatch<SetStateAction<Meeting | null>>;
	setEditTarget: Dispatch<SetStateAction<Meeting | null>>;
	setDuplicateTarget: Dispatch<SetStateAction<Meeting | null>>;
	setFormOpen: Dispatch<SetStateAction<boolean>>;
	setCancelTarget: Dispatch<SetStateAction<Meeting | null>>;
}) {
	const st: MeetingStatus = m.status ?? "scheduled";
	const ended = m.dateKey < todayKey || (m.dateKey === todayKey && m.end <= nowMin);
	const typeStyle = TYPE_STYLE[m.type];
	const outcomePending = st === "scheduled" && m.dateKey < todayKey;
	const guests = m.guests ?? [];
	const totalPeople = m.participants.length + guests.length;
	const relatedNames = m.relatedUnitNames ?? [];
	const sharedMeeting =
		relatedNames.length > 0 ||
		Boolean(m.organizerUnitName && m.hostUnitName && m.organizerUnitName !== m.hostUnitName);
	return (
		<div
			role="listitem"
			tabIndex={0}
			onClick={() => setDetail(m)}
			onKeyDown={(e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					setDetail(m);
				}
			}}
			aria-label={`جزئیات رویداد ${m.title}`}
			className={
				/* چیدمان منظم (الگوی Data-Dense): نوار نوع | ساعت | ریل وضعیت | محتوا | عملیات —
				   ستون‌های ثابت بدون شکستن خط؛ هر ردیف متن تک‌خطی و کوتاه‌شده */
				"group relative flex cursor-pointer flex-wrap items-start gap-4 rounded-2xl border border-cborder bg-ccard p-4 transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary sm:p-5 " +
				(ended || st === "cancelled" ? "opacity-70 " : "")
			}
		>
			{/* نوار رنگ نوع رویداد — نشانهٔ بصری در لبهٔ ردیف */}
			<span
				aria-hidden
				className={"absolute inset-y-4 right-0 w-[3px] rounded-full " + typeStyle.text}
				style={{ background: "currentColor" }}
			/>

			{/* ساعت — ستون ثابت، وسط‌چین عمودی */}
			<div className="num flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-2 py-3 text-center sm:w-20">
				<span className="block text-base font-bold leading-5 text-ctext">
					{fmtTime(m.start)}
				</span>
				<span className="block text-[11.5px] font-semibold leading-4 text-cmuted">
					{fmtTime(m.end)}
				</span>
			</div>

			{/* ریل زمانی + نقطهٔ وضعیت: ستون فقرات فهرست — نقطه هم‌تراز وسط ردیف */}

			{/* محتوا — سه ردیف منظم: عنوان، متادیتا، نشان‌های ویژگی */}
			<div className="flex min-w-0 flex-1 flex-col gap-2">
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					{/* عنوان تک‌خطی — کوتاه‌شده با «…»؛ نشان‌ها همیشه کامل دیده می‌شوند */}
					<span
						className={
							"min-w-0 basis-full break-words text-base font-bold leading-7 [overflow-wrap:anywhere] " +
							(st === "cancelled"
								? "text-cmuted line-through decoration-cdanger/50"
								: "text-ctext")
						}
						title={m.title}
					>
						{m.title}
					</span>
					<span
						className={"shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold " + typeStyle.text}
						style={{ background: "color-mix(in srgb, currentColor 12%, transparent)" }}
					>
						{meetingBadgeLabel(m.type)}
					</span>
					{st !== "scheduled" && <MeetingStatusBadge status={st} reason={m.cancelReason} />}
					{outcomePending && (
						<span className="shrink-0 rounded-md border border-cwarn/30 bg-cwarn/10 px-1.5 py-0.5 text-[11px] font-extrabold text-cwarn">
							نتیجه ثبت نشده
						</span>
					)}
				</div>

				{/* متادیتا — یک خط منظم: محل | شمار حاضران | واحد برگزارکننده */}
				<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-csoft">
					<span className="inline-flex min-w-0 items-center gap-1">
						<MapPin size={12} className="shrink-0 text-cmuted" aria-hidden />
						<span className="truncate" title={m.location}>{m.location}</span>
					</span>
					{m.organizerUnitName && (
						<span className="hidden min-w-0 items-center gap-1 truncate text-cmuted md:inline-flex" title={m.organizerUnitName}>
							<span className="truncate">{m.organizerUnitName}</span>
						</span>
					)}
				</div>

				{/* نشان‌های ویژگی — تک‌خطی و کوتاه‌شده */}
				{(m.mealEnabled || sharedMeeting || m.recurring || (st === "cancelled" && m.cancelReason)) && (
					<div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
						{m.mealEnabled && (
							<span
								className="inline-flex shrink-0 items-center gap-1 rounded-md border border-cwarn/35 bg-cwarn/10 px-1.5 py-0.5 text-cwarn"
								title={m.mealNotes || undefined}
							>
								<Coffee size={10} aria-hidden />
								{MEAL_TYPE_LABEL[m.mealType ?? "other"]}
							</span>
						)}
						{sharedMeeting && (
							<span
								className="inline-flex shrink-0 items-center gap-1 rounded-md border border-cprimary/35 bg-cprimary-soft px-1.5 py-0.5 text-cprimary"
								title={[m.organizerUnitName, m.hostUnitName, ...relatedNames]
									.filter(Boolean)
									.join(" • ")}
							>
								<Network size={10} aria-hidden />
								جلسهٔ مشترک
							</span>
						)}
						{m.recurring && (
							<span
								className="inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5"
								style={{
									borderColor: "color-mix(in srgb, var(--indigo) 35%, transparent)",
									background: "color-mix(in srgb, var(--indigo) 10%, transparent)",
									color: "var(--indigo)",
								}}
								title="رویداد تکراری"
							>
								<Repeat size={10} aria-hidden />
								تکراری
							</span>
						)}
						{st === "cancelled" && m.cancelReason && (
							<span className="min-w-0 truncate text-[11.5px] font-semibold text-cdanger" title={m.cancelReason}>
								علت: {m.cancelReason}
							</span>
						)}
					</div>
				)}
			</div>

			{/* عملیات — ستون ثابت در انتهای کارت، هم‌تراز عمودی */}
			<div
				className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-cborder pt-3"
				onClick={(e) => e.stopPropagation()}
				onKeyDown={(e) => e.stopPropagation()}
			>
				<div className="flex min-w-0 items-center gap-2">
					{m.participants.length ? (
						<div className="flex items-center" aria-label="شرکت‌کنندگان">
							{m.participants.slice(0, 5).map((participant, index) => {
								const person = users.find((user) => user.id === participant.personId);
								return <span key={participant.personId} title={person?.name ?? "شرکت‌کننده"} style={{ marginInlineStart: index ? -8 : 0 }}><Avatar name={person?.name ?? "؟"} color={person?.color ?? "var(--muted)"} src={person?.photo ?? undefined} size={32} ring="var(--card)" /></span>;
							})}
						</div>
					) : <Users size={17} className="text-cmuted" aria-hidden />}
					<span className="num text-xs font-medium text-csoft">{toFa(totalPeople)} نفر{guests.length > 0 && ` · ${toFa(guests.length)} مهمان`}</span>
				</div>
				<div className="flex flex-wrap items-center justify-end gap-1">
				{/* اقدام‌های رکوردی — فقط از allowed_actions سرور (fail-closed) */}
				{m.actions?.canUpdate && st === "scheduled" && startReached(m.dateKey, m.start, nowMs) && (
					<RowAction
						label="ثبت انجام شد"
						tone="success"
						onClick={() => void markDone(m)}
					>
						<CheckCircle2 size={15} aria-hidden />
					</RowAction>
				)}
				{m.actions?.canUpdate && (
					<RowAction label="ویرایش رویداد" onClick={() => setEditTarget(m)}>
						<Pencil size={15} aria-hidden />
					</RowAction>
				)}
				{hasPerm(me.permissions, "meetings.create") && (
					<RowAction
						label="ثبت دوباره از این رویداد"
						onClick={() => {
							setDuplicateTarget(m);
							setFormOpen(true);
						}}
					>
						<Copy size={15} aria-hidden />
					</RowAction>
				)}
				<RowAction label="مشاهدهٔ جزئیات" onClick={() => setDetail(m)}>
					<Eye size={15} aria-hidden />
				</RowAction>
				{m.actions?.canUpdate &&
					(st !== "scheduled" ? (
						<RowAction label="احیا" onClick={() => void restore(m)}>
							<RotateCcw size={15} aria-hidden />
						</RowAction>
					) : (
						<RowAction label="لغو رویداد" tone="danger" onClick={() => setCancelTarget(m)}>
							<Ban size={15} aria-hidden />
						</RowAction>
					))}
				</div>
			</div>
		</div>
	);
}
