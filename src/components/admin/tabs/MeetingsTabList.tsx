"use client";

// بدنهٔ فهرست رویدادها — حالت بارگذاری/خالی، شمار نتایج جست‌وجو، گروه‌های روزی
// و صفحه‌بندی. استخراج‌شده به‌صورت مکانیکی از MeetingsTab.

import type { Dispatch, SetStateAction } from "react";
import { CalendarDays, Search, X } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { toFa } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, EmptyState } from "../ui";
import { Pagination } from "../meetings/MeetingsUi";
import { MeetingsTabDayGroup } from "./MeetingsTabDayGroup";

export function MeetingsTabList({
	loading,
	filtered,
	query,
	pageGroups,
	closedDays,
	setClosedDays,
	todayKey,
	nowMin,
	nowMs,
	users,
	me,
	page,
	PAGE_SIZE,
	setPage,
	markDone,
	restore,
	setDetail,
	setEditTarget,
	setDuplicateTarget,
	setFormOpen,
	setCancelTarget,
	resetFilters,
}: {
	loading: boolean;
	filtered: Meeting[];
	query: string;
	pageGroups: { key: string; items: Meeting[] }[];
	closedDays: Record<string, boolean>;
	setClosedDays: Dispatch<SetStateAction<Record<string, boolean>>>;
	todayKey: string;
	nowMin: number;
	nowMs: number;
	users: ServerUser[];
	me: ServerUser;
	page: number;
	PAGE_SIZE: number;
	setPage: Dispatch<SetStateAction<number>>;
	markDone: (m: Meeting) => Promise<void>;
	restore: (m: Meeting) => Promise<void>;
	setDetail: Dispatch<SetStateAction<Meeting | null>>;
	setEditTarget: Dispatch<SetStateAction<Meeting | null>>;
	setDuplicateTarget: Dispatch<SetStateAction<Meeting | null>>;
	setFormOpen: Dispatch<SetStateAction<boolean>>;
	setCancelTarget: Dispatch<SetStateAction<Meeting | null>>;
	resetFilters: () => void;
}) {
	return loading ? (
		<EmptyState icon={<CalendarDays size={20} />} title="در حال بارگذاری رویدادها..." />
	) : filtered.length === 0 ? (
		<div>
			<EmptyState
				icon={<Search size={20} />}
				title={query.trim() ? "نتیجه‌ای برای این جست‌وجو پیدا نشد" : "رویدادی با این فیلترها پیدا نشد"}
				hint={
					query.trim()
						? "جست‌وجو در عنوان، دستور جلسه، مکان، نوع و نام اعضا/مهمانان انجام می‌شود"
						: "بازهٔ زمانی یا فیلترها را تغییر دهید"
				}
			/>
			<div className="flex justify-center pb-4">
				<AdminButton onClick={resetFilters}>
					<X size={13} />
					پاک‌کردن جست‌وجو و فیلترها
				</AdminButton>
			</div>
		</div>
	) : (
		<>
			{query.trim() && (
				<p className="px-4 pt-3 text-[12.5px] font-bold text-cmuted">
					<span className="num">{toFa(filtered.length)}</span> نتیجه برای «{query.trim()}»
				</p>
			)}
			<div className="space-y-4 bg-cbg px-3 py-4 sm:px-4">
				{pageGroups.map((g) => (
					<MeetingsTabDayGroup
						key={g.key}
						g={g}
						closedDays={closedDays}
						setClosedDays={setClosedDays}
						todayKey={todayKey}
						nowMin={nowMin}
						nowMs={nowMs}
						users={users}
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
			<Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
		</>
	);
}
