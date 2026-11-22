"use client";

// دیالوگ‌های تب رویدادها — فرم ثبت/ویرایش، جزئیات، تقویم‌های بازه/روز و لغو با علت.
// استخراج‌شده به‌صورت مکانیکی از MeetingsTab (state و handlers در MeetingsTab می‌مانند).

import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import type { AdminLocation } from "@/lib/admin-api";
import {
	type Meeting,
	type MeetingTemplate,
	type Mission,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { fmtJDateLong } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";
import { CancelMeetingDialog } from "../meetings/CancelMeetingDialog";
import type { Scope } from "./MeetingsTabToolbar";

export function MeetingsTabDialogs({
	formOpen,
	setFormOpen,
	editTarget,
	setEditTarget,
	duplicateTarget,
	setDuplicateTarget,
	templateToUse,
	setTemplateToUse,
	users,
	locations,
	missions,
	meetings,
	load,
	matchesFilters,
	resetFilters,
	detail,
	setDetail,
	pickFrom,
	setPickFrom,
	pickTo,
	setPickTo,
	pickDay,
	setPickDay,
	advFrom,
	setAdvFrom,
	advTo,
	setAdvTo,
	selectedDate,
	setSelectedDate,
	setScope,
	todayKey,
	cancelTarget,
	setCancelTarget,
}: {
	formOpen: boolean;
	setFormOpen: Dispatch<SetStateAction<boolean>>;
	editTarget: Meeting | null;
	setEditTarget: Dispatch<SetStateAction<Meeting | null>>;
	duplicateTarget: Meeting | null;
	setDuplicateTarget: Dispatch<SetStateAction<Meeting | null>>;
	templateToUse: MeetingTemplate | null;
	setTemplateToUse: Dispatch<SetStateAction<MeetingTemplate | null>>;
	users: ServerUser[];
	locations: AdminLocation[];
	missions: Mission[];
	meetings: Meeting[];
	load: () => Promise<void>;
	matchesFilters: (m: Meeting) => boolean;
	resetFilters: () => void;
	detail: Meeting | null;
	setDetail: Dispatch<SetStateAction<Meeting | null>>;
	pickFrom: boolean;
	setPickFrom: Dispatch<SetStateAction<boolean>>;
	pickTo: boolean;
	setPickTo: Dispatch<SetStateAction<boolean>>;
	pickDay: boolean;
	setPickDay: Dispatch<SetStateAction<boolean>>;
	advFrom: string;
	setAdvFrom: Dispatch<SetStateAction<string>>;
	advTo: string;
	setAdvTo: Dispatch<SetStateAction<string>>;
	selectedDate: string;
	setSelectedDate: Dispatch<SetStateAction<string>>;
	setScope: Dispatch<SetStateAction<Scope>>;
	todayKey: string;
	cancelTarget: Meeting | null;
	setCancelTarget: Dispatch<SetStateAction<Meeting | null>>;
}) {
	return (
		<>
			{(formOpen || editTarget) && (
				<MeetingFormDialog
					meeting={editTarget}
					fromMeeting={duplicateTarget}
					initialTemplate={templateToUse}
					users={users}
					locations={locations}
					missions={missions}
					meetings={meetings}
					onClose={() => {
						setFormOpen(false);
						setEditTarget(null);
						setDuplicateTarget(null);
						setTemplateToUse(null);
					}}
					onDone={(created) => {
						// ویرایش یا ثبت — هر دو فهرست را بلافاصله تازه می‌کنند
						setFormOpen(false);
						setEditTarget(null);
						setDuplicateTarget(null);
						setTemplateToUse(null);
						void load();
						if (!editTarget && created && !matchesFilters(created)) {
							toast.info("رویداد با فیلترهای فعلی نمایش داده نمی‌شود", {
								description: `${created.title} — ${fmtJDateLong(created.dateKey)}`,
								action: { label: "نمایش رویداد", onClick: resetFilters },
								duration: 8000,
							});
						}
					}}
				/>
			)}

			{detail && (
				<MeetingDetailDialog
					meeting={detail}
					users={users}
					onClose={() => setDetail(null)}
					onEdit={(m) => {
						setDetail(null);
						setEditTarget(m);
					}}
					onDuplicate={(m) => {
						setDetail(null);
						setDuplicateTarget(m);
						setFormOpen(true);
					}}
					onChanged={() => {
						setDetail(null);
						void load();
					}}
				/>
			)}

			<JalaliDatePicker open={pickFrom} onClose={() => setPickFrom(false)} value={advFrom || todayKey} onChange={(date) => { setAdvFrom(date); setScope("all"); }} />
			<JalaliDatePicker open={pickTo} onClose={() => setPickTo(false)} value={advTo || todayKey} onChange={(date) => { setAdvTo(date); setScope("all"); }} />
			<JalaliDatePicker open={pickDay} onClose={() => setPickDay(false)} value={selectedDate} onChange={(date) => { setSelectedDate(date); setScope("day"); setAdvFrom(""); setAdvTo(""); }} />

			{cancelTarget && (
				<CancelMeetingDialog
					meeting={cancelTarget}
					onClose={() => setCancelTarget(null)}
					onDone={() => {
						setCancelTarget(null);
						void load();
					}}
				/>
			)}
		</>
	);
}
