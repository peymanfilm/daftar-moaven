"use client";

// شیت «افزودن از دفترچهٔ مخاطبین» برای بخش حاضرین داخلی فرم رویداد (موبایل) —
// هم‌تراز با ContactsPeoplePicker نسخهٔ وب (src/components/admin/meetings/meeting-form).
//
// هر مخاطب بر اساس تطبیق نام یا سمت سازمانی با حساب‌های کاربری طبقه‌بندی می‌شود:
//   • تطبیق → «حاضر داخلی» — شناسهٔ کاربر به فهرست حاضرین اضافه می‌شود
//   • بدون تطبیق → «مهمان بیرونی» — ردیف مهمان با نام/سمت/سازمان/شماره ساخته می‌شود

import { useEffect, useMemo, useState } from "react";
import { BookUser, Building2, Check, Phone, UserRoundCheck, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "../../Avatar";
import { Sheet } from "../../Pickers";
import { fetchContacts, type Contact } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { norm } from "@/lib/persian";
import { usePeople } from "@/hooks/use-people";
import type { Person } from "@/lib/types";
import type { GuestRow } from "../useCreateMeeting";

export interface ContactsPeopleResult {
  /** حساب‌های کاربری تطبیق‌شده — به حاضرین داخلی اضافه می‌شوند */
  users: Person[];
  /** مخاطبین بدون حساب — به‌عنوان مهمان بیرونی اضافه می‌شوند */
  guests: GuestRow[];
}

/** تطبیق مخاطب با حساب کاربری — اول نام دقیق، بعد سمت سازمانی دقیق */
function matchPerson(contact: Contact, people: Person[]): Person | null {
  const name = norm(contact.name);
  if (!name) return null;
  const byName = people.find((p) => norm(p.name) === name);
  if (byName) return byName;
  const position = norm(contact.position ?? "");
  if (!position) return null;
  return people.find((p) => norm(p.role) === position) ?? null;
}

const initialOf = (name: string) => name.trim().charAt(0) || "؟";

export function ContactsPeopleSheet({
  open,
  onClose,
  participants,
  guests,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  /** شناسه‌های حاضر داخلی فعلی — تکراری‌ها از انتخاب حذف می‌شوند */
  participants: string[];
  /** مهمان‌های فعلی — تکراری‌ها از انتخاب حذف می‌شوند */
  guests: GuestRow[];
  onConfirm: (result: ContactsPeopleResult) => void;
}) {
  const people = usePeople();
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
    const internal: { contact: Contact; person: Person }[] = [];
    const external: Contact[] = [];
    for (const c of contacts) {
      const person = matchPerson(c, people);
      if (person) internal.push({ contact: c, person });
      else external.push(c);
    }
    return { internal, external };
  }, [contacts, people]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return classified;
    const hit = (s?: string | null) => norm(s ?? "").includes(q);
    return {
      internal: classified.internal.filter(({ contact, person }) =>
        hit(contact.name) || hit(contact.position) || hit(contact.org) || hit(person.name) || hit(person.role)),
      external: classified.external.filter((c) => hit(c.name) || hit(c.position) || hit(c.org) || hit(c.mobile)),
    };
  }, [classified, query]);

  /** وضعیت هر مخاطب — از پیش افزوده‌شده‌ها قابل انتخاب نیستند */
  const alreadyInternal = useMemo(() => new Set(participants), [participants]);
  const alreadyGuest = useMemo(() => new Set(guests.map((g) => norm(g.name))), [guests]);
  const isAdded = (c: Contact) => alreadyGuest.has(norm(c.name));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** انتخاب همهٔ داخلی‌های فیلترشدهٔ جدید — افزوده‌شده‌ها کنار می‌مانند */
  const selectAllInternal = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const { contact, person } of filtered.internal) {
        if (!alreadyInternal.has(person.id) && !isAdded(contact)) next.add(contact.id);
      }
      return next;
    });

  const confirm = () => {
    const picked = contacts.filter((c) => selected.has(c.id));
    const users: Person[] = [];
    const newGuests: GuestRow[] = [];
    for (const c of picked) {
      const person = matchPerson(c, people);
      if (person) {
        if (!alreadyInternal.has(person.id) && !users.some((u) => u.id === person.id)) users.push(person);
      } else if (!isAdded(c)) {
        newGuests.push({
          name: c.name,
          position: c.position ?? "",
          org: c.org ?? "",
          mobile: c.mobile ?? "",
          role: "member",
          contactId: c.id,
        });
      }
    }
    if (users.length === 0 && newGuests.length === 0) {
      toast.error("مخاطب جدیدی برای افزودن انتخاب نشده است");
      return;
    }
    onConfirm({ users, guests: newGuests });
    onClose();
  };

  const selectedCount = selected.size;
  const selectedInternal = contacts.filter((c) => selected.has(c.id) && matchPerson(c, people)).length;
  const selectedExternal = selectedCount - selectedInternal;

  return (
    <Sheet open={open} onClose={onClose} title="افزودن از دفترچهٔ مخاطبین">
      {/* جست‌وجو */}
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="جست‌وجوی نام، سمت یا سازمان…"
        aria-label="جست‌وجو در مخاطبین"
        className="mb-2 w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
      />

      {loadError && (
        <p role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-[13px] font-bold text-cdanger">
          دریافت مخاطبین ناموفق بود: {loadError}
        </p>
      )}

      {loading ? (
        <p className="py-6 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری مخاطبین…</p>
      ) : contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cborder px-3 py-8 text-center text-[13px] font-bold text-cmuted">
          دفترچهٔ مخاطبین خالی است — از ماژول «مخاطبین» آن را پر کنید
        </p>
      ) : (
        <div className="slim-scroll max-h-[46dvh] space-y-4 overflow-y-auto pb-2">
          {/* داخلی — تطبیق با حساب‌های معاونت */}
          {filtered.internal.length > 0 && (
            <section>
              <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-csuccess">
                <UserRoundCheck size={13} aria-hidden />
                حاضر داخلی ({toFa(filtered.internal.length)})
                <button
                  type="button"
                  onClick={selectAllInternal}
                  className="mr-auto rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11px] font-bold text-cmuted transition-colors hover:border-csuccess/50 hover:text-csuccess"
                >
                  انتخاب همه
                </button>
              </p>
              <div className="space-y-1">
                {filtered.internal.map(({ contact, person }) => {
                  const added = alreadyInternal.has(person.id);
                  const on = !added && selected.has(contact.id);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      disabled={added}
                      aria-pressed={on}
                      aria-label={`افزودن ${contact.name} به حاضرین`}
                      onClick={() => toggle(contact.id)}
                      className={
                        "flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-right transition-colors " +
                        (added
                          ? "border-dashed border-cborder bg-ccard/40 opacity-60"
                          : on
                            ? "border-csuccess/50 bg-csuccess/[0.07]"
                            : "border-cborder bg-ccard2 hover:border-csuccess/40")
                      }
                    >
                      <Avatar name={person.name} color={person.color} src={person.photo} size={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-extrabold text-ctext">{person.name}</span>
                        <span className="block truncate text-[11px] font-semibold text-cmuted">
                          {person.role || contact.position}
                          {contact.org ? ` · ${contact.org}` : ""}
                        </span>
                      </span>
                      {added ? (
                        <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[10px] font-bold text-cmuted">افزوده‌شده</span>
                      ) : (
                        <span
                          className={
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                            (on ? "border-csuccess bg-csuccess text-white" : "border-cmuted/40 text-transparent")
                          }
                          aria-hidden
                        >
                          <Check size={13} strokeWidth={3} />
                        </span>
                      )}
                    </button>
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
                    <button
                      key={c.id}
                      type="button"
                      disabled={added}
                      aria-pressed={on}
                      aria-label={`افزودن ${c.name} به مهمانان`}
                      onClick={() => toggle(c.id)}
                      className={
                        "flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-right transition-colors " +
                        (added
                          ? "border-dashed border-cborder bg-ccard/40 opacity-60"
                          : on
                            ? "border-cwarn/50 bg-cwarn/[0.07]"
                            : "border-cborder bg-ccard2 hover:border-cwarn/40")
                      }
                    >
                      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-ccard2 text-[12px] font-black text-cmuted" aria-hidden>
                        {initialOf(c.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-extrabold text-ctext">{c.name}</span>
                        <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-cmuted">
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
                      {added ? (
                        <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[10px] font-bold text-cmuted">افزوده‌شده</span>
                      ) : (
                        <span
                          className={
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                            (on ? "border-cwarn bg-cwarn text-white" : "border-cmuted/40 text-transparent")
                          }
                          aria-hidden
                        >
                          <Check size={13} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {filtered.internal.length === 0 && filtered.external.length === 0 && (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-6 text-center text-[13px] font-bold text-cmuted">
              مخاطبی با این جست‌وجو پیدا نشد
            </p>
          )}
        </div>
      )}

      {/* نوار کنش — خلاصهٔ انتخاب + تأیید */}
      <div className="mt-3 border-t border-cborder pt-3">
        <p className="mb-2 text-[12px] font-bold text-cmuted">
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
            "تطبیق‌شده‌ها به حاضرین داخلی و بقیه به مهمانان بیرونی اضافه می‌شوند"
          )}
        </p>
        <button
          type="button"
          disabled={loading || selectedCount === 0}
          onClick={confirm}
          className={
            "flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl text-[15px] font-bold text-white transition-transform active:scale-[0.98] " +
            (selectedCount ? "bg-cprimary" : "bg-cmuted/40")
          }
        >
          <BookUser size={15} aria-hidden />
          افزودن <span className="num">{toFa(selectedCount)}</span> مخاطب
        </button>
      </div>
    </Sheet>
  );
}
