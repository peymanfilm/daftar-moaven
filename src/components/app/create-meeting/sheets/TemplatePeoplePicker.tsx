"use client";

import type { Dispatch, SetStateAction } from "react";
import { Check } from "lucide-react";
import { Sheet } from "@/components/app/Pickers";
import type { Person } from "@/lib/types";
import type { TemplateFormState } from "./TemplateFormFields";

export function TemplatePeoplePicker({
  people,
  form,
  togglePerson,
  setPeopleOpen,
}: {
  people: Person[];
  form: TemplateFormState;
  togglePerson: (id: string) => void;
  setPeopleOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <Sheet open onClose={() => setPeopleOpen(false)} title="انتخاب اعضای الگو">
          <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pb-4 slim-scroll">
            {people.map((p) => {
              const selected = form.participants.some((x) => x.userId === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePerson(p.id)}
                  className={
                    "flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-right transition-colors " +
                    (selected ? "border-cprimary/60 bg-cprimary-soft" : "border-cborder bg-ccard2")
                  }
                  aria-pressed={selected}
                >
                  <span
                    className={
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border " +
                      (selected ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard")
                    }
                    aria-hidden
                  >
                    {selected && <Check size={12} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold">{p.name}</span>
                    <span className="block truncate text-[11px] text-cmuted">{p.role}</span>
                  </span>
                </button>
              );
            })}
          </div>
    </Sheet>
  );
}
