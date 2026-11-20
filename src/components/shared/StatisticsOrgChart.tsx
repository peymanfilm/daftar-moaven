"use client";

// نمودار سازمانی آمار — «کل» در رأس، تفکیک‌ها به‌صورت شاخه‌های متصل.
// لمس «کل» شاخه‌ها را با انیمیشن باز می‌کند؛ لمس هر کارت، جزئیات آن و
// زیرشاخه‌هایش را نشان می‌دهد. طبق قواعد پروژه: تخت (بدون سایه/گرادیان)،
// رنگ فقط از توکن‌ها، آیکون lucide، اعداد فارسی با .num، و احترام به
// prefers-reduced-motion.

import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown, GitBranch, Layers, Percent } from "lucide-react";
import { toFa } from "@/lib/format";

export type OrgCategory = { id: string; name: string; value: number | null; exhaustive: boolean; children: OrgCategory[] };
export type OrgDimension = { id: string; name: string; exhaustive: boolean; categories: OrgCategory[] };

const STEP_MS = 70;

/** شمارندهٔ صعودی عدد؛ با «کاهش حرکت» فوراً مقدار نهایی را نشان می‌دهد */
function useCountUp(target: number, run: boolean) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (!run) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 0 : 800;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const progress = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(target * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, run]);
  return run ? current : target;
}

/** باز/بسته شدن نرم با انتقال ارتفاع (grid-template-rows) */
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function percentOf(value: number | null, total: number) {
  return total > 0 && value !== null ? Math.round((value / total) * 100) : null;
}

type NodeProps = {
  node: OrgCategory;
  total: number;
  unitLabel: string;
  trail: string[];
  /** آیا والد باز است (کارت دیده می‌شود)؟ */
  shown: boolean;
  index: number;
};

function OrgNode({ node, total, unitLabel, trail, shown, index }: NodeProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const share = percentOf(node.value, total);
  const path = [...trail, node.name];
  const hasChildren = node.children.length > 0;
  const counted = useCountUp(node.value ?? 0, shown && node.value !== null);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`w-full rounded-xl border p-3 text-right transition-colors duration-200 active:scale-[0.99] motion-reduce:transition-none ${
          open ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary"
        }`}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 text-sm font-bold leading-6 text-ctext">{node.name}</span>
          <ChevronDown
            size={16}
            aria-hidden
            className={`mt-1 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
              open ? "rotate-180 text-cprimary" : "text-cmuted"
            }`}
          />
        </span>
        <span className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <span className="num text-base font-extrabold text-cprimary">
            {node.value === null ? "ثبت نشده" : `${toFa(Math.round(counted))} ${unitLabel}`}
          </span>
          {share !== null && <span className="num text-xs text-cmuted">{toFa(share)}٪ از کل</span>}
        </span>
        <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ccard2">
          <span
            className="block h-full rounded-full bg-cprimary transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{
              width: shown ? `${Math.min(100, share ?? 0)}%` : "0%",
              transitionDelay: shown ? `${index * STEP_MS + 150}ms` : "0ms",
            }}
          />
        </span>
      </button>

      <div id={panelId}>
        <Reveal open={open}>
          <div className="mt-2 space-y-2 rounded-xl border border-cborder bg-ccard2 p-3 text-sm">
            <p className="text-xs leading-5 text-cmuted">مسیر: {path.join(" ← ")}</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-ccard p-2">
                <p className="flex items-center gap-1 text-xs text-cmuted">
                  <Percent size={12} aria-hidden />
                  سهم از کل
                </p>
                <p className="num font-bold">{share === null ? "—" : `${toFa(share)}٪`}</p>
              </div>
              <div className="rounded-lg bg-ccard p-2">
                <p className="flex items-center gap-1 text-xs text-cmuted">
                  <GitBranch size={12} aria-hidden />
                  زیرمجموعه
                </p>
                <p className="num font-bold">{toFa(node.children.length)}</p>
              </div>
            </div>
            {!node.exhaustive && hasChildren && (
              <p className="text-xs text-cwarn">تفکیک این بخش کامل نیست.</p>
            )}
          </div>

          {hasChildren && (
            <ul className="mt-3 space-y-2 border-s-2 border-cprimary/30 ps-4">
              {node.children.map((child, childIndex) => (
                <OrgBranch
                  key={child.id}
                  node={child}
                  total={total}
                  unitLabel={unitLabel}
                  trail={path}
                  index={childIndex}
                  shown={open}
                />
              ))}
            </ul>
          )}
        </Reveal>
      </div>
    </div>
  );
}

/** هر شاخه یک <li> است: خط اتصال افقی + ورود پلکانی (بالا‌به‌پایین) */
function OrgBranch(props: NodeProps) {
  const { shown, index } = props;
  return (
    <li
      className={`relative transition-[opacity,transform] duration-500 ease-out before:absolute before:-start-4 before:top-6 before:h-0.5 before:w-4 before:bg-cprimary/30 motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
      }`}
      style={{ transitionDelay: shown ? `${index * STEP_MS}ms` : "0ms" }}
    >
      <OrgNode {...props} />
    </li>
  );
}

export function StatisticsOrgChart({ total, unitLabel, dimensions, title = "کل" }: {
  total: number;
  unitLabel: string;
  dimensions: OrgDimension[];
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const visible = dimensions.filter((dimension) => dimension.categories.length > 0);
  const counted = useCountUp(total, true);

  return (
    <div className="flex flex-col items-stretch">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`mx-auto w-full max-w-md rounded-2xl border p-4 text-right transition-colors duration-200 active:scale-[0.99] motion-reduce:transition-none ${
          open ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary"
        }`}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-3">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
              {!open && (
                <span
                  aria-hidden
                  className="absolute inset-0 animate-ping rounded-xl border border-cprimary opacity-40 motion-reduce:hidden"
                />
              )}
              <Layers size={20} aria-hidden />
            </span>
            <span>
              <span className="block text-xs font-bold text-cprimary">{title}</span>
              <span className="num block text-2xl font-extrabold text-ctext">
                {toFa(Math.round(counted))} <span className="text-sm font-normal text-csoft">{unitLabel}</span>
              </span>
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden
            className={`shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
              open ? "rotate-180 text-cprimary" : "text-cmuted"
            }`}
          />
        </span>
        <span className="mt-2 block text-xs text-cmuted">
          {open ? "برای بستن، دوباره لمس کنید" : `برای دیدن ${toFa(visible.length)} تفکیک لمس کنید`}
        </span>
      </button>

      <div id={panelId}>
        <Reveal open={open}>
          {visible.length > 0 && <div className="mx-auto h-6 w-0.5 bg-cprimary/40" aria-hidden />}
          <div className="space-y-6 pt-1">
            {visible.map((dimension) => (
              <section key={dimension.id} aria-label={dimension.name}>
                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-cborder" aria-hidden />
                  <span className="rounded-full border border-cborder bg-ccard px-3 py-1 text-xs font-bold text-csoft">
                    {dimension.name}
                    <span className="num ms-2 font-normal text-cmuted">
                      ({dimension.exhaustive ? "تفکیک کامل" : "تفکیک ناقص"} · {toFa(dimension.categories.length)})
                    </span>
                  </span>
                  <span className="h-px flex-1 bg-cborder" aria-hidden />
                </div>
                <ul className="mt-4 grid gap-3 border-s-2 border-cprimary/30 ps-4 sm:grid-cols-2">
                  {dimension.categories.map((category, index) => (
                    <OrgBranch
                      key={category.id}
                      node={category}
                      total={total}
                      unitLabel={unitLabel}
                      trail={[dimension.name]}
                      index={index}
                      shown={open}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
