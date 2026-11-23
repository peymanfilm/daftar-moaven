"use client";

// انتخاب شرکت‌کننده از دفترچهٔ مخاطبین برنامه — برای بخش «شرکت‌کنندگان داخلی» فرم رویداد
//
// هر مخاطب بر اساس تطبیق نام (یا سمت سازمانی) با حساب‌های کاربری طبقه‌بندی می‌شود:
//   • تطبیق → «شرکت‌کنندهٔ داخلی» — با تأیید، شناسهٔ کاربر به فهرست شرکت‌کنندگان اضافه می‌شود
//   • بدون تطبیق → «مهمان بیرونی» — با تأیید، ردیف مهمان با نام/سمت/سازمان/شماره ساخته می‌شود
// تطبیق با سمتِ سازمانی هم پذیرفته می‌شود تا مخاطب ثبت‌شده با عنوان سمت (مثل «مدیرکل پژوهش») داخلی شمرده شود.

import { useEffect, useMemo, useState } from "react";
import { BookUser, Building2, Check, Loader2, Phone, Search, UserRoundCheck, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { fetchContacts } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";
import type { Contact } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, AdminDialog } from "../../ui";
import type { GuestRow } from "../GuestsEditor";

export interface ContactsPeopleResult {
  /** حساب‌های کاربری تطبیق‌شده — به شرکت‌کنندگان داخلی اضافه می‌شوند */
  users: ServerUser[];
  /** مخاطبین بدون حساب — به‌عنوان مهمان بیرونی اضافه می‌شوند */
  guests: GuestRow[];
}

/** حرف اول نام برای آواتار متنی */
const initialOf = (name: string) => name.trim().charAt(0) || "؟";

/** تطبیق مخاطب با حساب کاربری — اول نام دقیق، بعد سمت سازمانی دقیق */
function matchUser(contact: Contact, users: ServerUser[]): ServerUser | null {
  const name = norm(contact.name);
  if (!name) return null;
  const byName = users.find((u) => norm(u.name) === name);
  if (byName) return byName;
  const position = norm(contact.position ?? "");
  if (!position) return null;
  return users.find((u) => norm(u.roleTitle) === position) ?? null;
}

export function ContactsPeoplePicker({
  open,
  activeUsers,
  participantIds,
  guestNames,
  onClose,
  onConfirm,
}: {
  open: boolean;
  activeUsers: ServerUser[];
  /** شناسه‌های شرکت‌کنندهٔ فعلی — تکراری‌ها از انتخاب حذف می‌شوند */
  participantIds: string[];
  /** نام مهمان‌های فعلی — تکراری‌ها از انتخاب حذف می‌شوند */
  guestNames: string[];
  onClose: () => void;
  onConfirm: (result: ContactsPeopleResult) => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setLoading(true);
      setLoadError("");
      setQuery("");
      setSelected(new Set());
      try {
        setContacts(await fetchContacts());
      } catch (err) {
        setLoadError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  /** طبقه‌بندی مخاطبین — داخلی (تطبیق با حساب) و بیرونی (بدون حساب) */
  const classified = useMemo(() => {
    const internal: { contact: Contact; user: ServerUser }[] = [];
    const external: Contact[] = [];
    for (const c of contacts) {
      const user = matchUser(c, activeUsers);
      if (user) internal.push({ contact: c, user });
      else external.push(c);
    }
    return { internal, external };
  }, [contacts, activeUsers]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return classified;
    const hit = (s?: string | null) => norm(s ?? "").includes(q);
    return {
      internal: classified.internal.filter(({ contact, user }) =>
        hit(contact.name) || hit(contact.position) || hit(contact.org) || hit(user.name) || hit(user.roleTitle)),
      external: classified.external.filter((c) => hit(c.name) || hit(c.position) || hit(c.org) || hit(c.mobile)),
    };
  }, [classified, query]);

  /** وضعیت هر مخاطب — از پیش افزوده‌شده‌ها قابل انتخاب نیستند */
  const alreadyInternal = useMemo(() => new Set(participantIds), [participantIds]);
  const alreadyGuest = useMemo(() => new Set(guestNames.map((n) => norm(n))), [guestNames]);
  const isAdded = (c: Contact) => alreadyGuest.has(norm(c.name));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** انتخاب همهٔ داخلی‌های فیلترشدهٔ جدید — افزوده‌شده‌ها و انتخاب‌شده‌های فعلی کنار می‌مانند */
  const selectAllInternal = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const { contact, user } of filtered.internal) {
        if (!alreadyInternal.has(user.id) && !isAdded(contact)) next.add(contact.id);
      }
      return next;
    });

  const confirm = () => {
    const picked = contacts.filter((c) => selected.has(c.id));
    const users: ServerUser[] = [];
    const guests: GuestRow[] = [];
    for (const c of picked) {
      const user = matchUser(c, activeUsers);
      if (user) {
        if (!alreadyInternal.has(user.id) && !users.some((u) => u.id === user.id)) users.push(user);
      } else if (!isAdded(c)) {
        guests.push({
          name: c.name,
          position: c.position ?? "",
          org: c.org ?? "",
          mobile: c.mobile ?? "",
          role: "member",
          contactId: c.id,
        });
      }
    }
    if (users.length === 0 && guests.length === 0) {
      toast.error("مخاطب جدیدی برای افزودن انتخاب نشده است");
      return;
    }
    onConfirm({ users, guests });
    onClose();
  };

  const selectedCount = selected.size;
  const selectedInternal = contacts.filter((c) => selected.has(c.id) && matchUser(c, activeUsers)).length;
  const selectedExternal = selectedCount - selectedInternal;

  return (
    <AdminDialog open={open} wide onClose={onClose} title="افزودن از دفترچهٔ مخاطبین برنامه">
      <div className="space-y-3">
        {/* جست‌وجو */}
        <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
          <Search size={15} className="shrink-0 text-cmuted" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی نام، سمت، سازمان یا شماره…"
            aria-label="جست‌وجو در مخاطبین"
            className="w-full bg-transparent text-[14px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
          />
        </div>

        {loadError && (
          <p role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-[13px] font-bold text-cdanger">
            دریافت مخاطبین ناموفق بود: {loadError}
          </p>
        )}

        {loading ? (
          <p className="flex items-center justify-center gap-2 py-8 text-[13px] font-bold text-cmuted">
            <Loader2 size={15} className="animate-spin" aria-hidden />
            در حال بارگذاری مخاطبین…
          </p>
        ) : contacts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-8 text-center text-[13px] font-bold text-cmuted">
            دفترچهٔ مخاطبین خالی است — از تب «مخاطبین» برنامه آن را پر کنید
          </p>
        ) : (
          <div className="slim-scroll max-h-[52dvh] space-y-4 overflow-y-auto pe-1">
            {/* داخلی — تطبیق با حساب‌های معاونت */}
            {filtered.internal.length > 0 && (
              <section>
                <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-csuccess">
                  <UserRoundCheck size={13} aria-hidden />
                  شرکت‌کنندهٔ داخلی ({toFa(filtered.internal.length)})
                  <button
                    type="button"
                    onClick={selectAllInternal}
                    className="mr-auto rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11px] font-bold text-cmuted transition-colors hover:border-csuccess/50 hover:text-csuccess"
                  >
                    انتخاب همه
                  </button>
                </p>
                <div className="space-y-1">
                  {filtered.internal.map(({ contact, user }) => {
                    const added = alreadyInternal.has(user.id);
                    const on = !added && selected.has(contact.id);
                    return (
                      <label
                        key={contact.id}
                        className={
                          "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors " +
                          (added
                            ? "border-dashed border-cborder bg-ccard/40 opacity-60"
                            : on
                              ? "border-csuccess/50 bg-csuccess/[0.07]"
                              : "border-cborder bg-ccard hover:border-csuccess/40")
                        }
                      >
                        <input
                          type="checkbox"
                          disabled={added}
                          checked={on}
                          onChange={() => toggle(contact.id)}
                          className="h-4 w-4 shrink-0 accent-[var(--success)]"
                          aria-label={`افزودن ${contact.name} به شرکت‌کنندگان`}
                        />
                        {user.photo ? (
                          <img src={user.photo} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white"
                            style={{ background: user.color || "var(--primary)" }}
                            aria-hidden
                          >
                            {initialOf(user.name)}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-extrabold text-ctext">{user.name}</span>
                          <span className="block truncate text-[10.5px] font-semibold text-cmuted">
                            {user.roleTitle || contact.position}
                            {contact.org ? ` · ${contact.org}` : ""}
                          </span>
                        </span>
                        {added ? (
                          <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[10px] font-bold text-cmuted">افزوده‌شده</span>
                        ) : on ? (
                          <Check size={14} className="shrink-0 text-csuccess" aria-hidden />
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {/* بیرونی — بدون حساب کاربری */}
            {filtered.external.length > 0 && (
              <section>
                <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-cwarn">
                  <UsersRound size={13} aria-hidden />
                  مهمان بیرونی — بدون حساب ({toFa(filtered.external.length)})
                </p>
                <div className="space-y-1">
                  {filtered.external.map((c) => {
                    const added = isAdded(c);
                    const on = !added && selected.has(c.id);
                    return (
                      <label
                        key={c.id}
                        className={
                          "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors " +
                          (added
                            ? "border-dashed border-cborder bg-ccard/40 opacity-60"
                            : on
                              ? "border-cwarn/50 bg-cwarn/[0.07]"
                              : "border-cborder bg-ccard hover:border-cwarn/40")
                        }
                      >
                        <input
                          type="checkbox"
                          disabled={added}
                          checked={on}
                          onChange={() => toggle(c.id)}
                          className="h-4 w-4 shrink-0 accent-[var(--warn)]"
                          aria-label={`افزودن ${c.name} به مهمانان`}
                        />
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ccard2 text-[11px] font-black text-cmuted" aria-hidden>
                          {initialOf(c.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-extrabold text-ctext">{c.name}</span>
                          <span className="flex items-center gap-1.5 truncate text-[10.5px] font-semibold text-cmuted">
                            {c.position && <span className="truncate">{c.position}</span>}
                            {c.org && (
                              <span className="flex shrink-0 items-center gap-0.5">
                                <Building2 size={10} aria-hidden />
                                {c.org}
                              </span>
                            )}
                          </span>
                        </span>
                        {c.mobile && (
                          <span dir="ltr" className="num flex shrink-0 items-center gap-1 text-[11px] font-semibold text-cmuted">
                            <Phone size={10} aria-hidden />
                            {c.mobile}
                          </span>
                        )}
                        {added && <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[10px] font-bold text-cmuted">افزوده‌شده</span>}
                        {!added && on && <Check size={14} className="shrink-0 text-cwarn" aria-hidden />}
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {filtered.internal.length === 0 && filtered.external.length === 0 && (
              <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
                مخاطبی با این جست‌وجو پیدا نشد
              </p>
            )}
          </div>
        )}

        {/* نوار کنش — خلاصهٔ انتخاب */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cborder pt-3">
          <p className="text-[12.5px] font-bold text-cmuted">
            {selectedCount > 0 ? (
              <>
                انتخاب: <span className="num font-extrabold text-csuccess">{toFa(selectedInternal)}</span> داخلی
                {selectedExternal > 0 && (
                  <>
                    {" + "}
                    <span className="num font-extrabold text-cwarn">{toFa(selectedExternal)}</span> مهمان
                  </>
                )}
              </>
            ) : (
              "با انتخاب مخاطب، تطبیق‌شده‌ها به شرکت‌کنندگان و بقیه به مهمانان اضافه می‌شوند"
            )}
          </p>
          <div className="flex gap-2">
            <AdminButton onClick={onClose}>انصراف</AdminButton>
            <AdminButton tone="primary" onClick={confirm} disabled={loading || selectedCount === 0}>
              <BookUser size={13} aria-hidden />
              افزودن
            </AdminButton>
          </div>
        </div>
      </div>
    </AdminDialog>
  );
}
