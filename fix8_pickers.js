const fs = require('fs');
const p = 'c:\\Projects\\daftar-moaven\\src\\components\\app\\Pickers.tsx';
let c = fs.readFileSync(p, 'utf8');
const EOL = '\r\n';

const start = c.indexOf('export function JalaliDatePicker({');
const endMarker = '}\r\n\r\n/** گرد کردن دقیقه';
const end = c.indexOf(endMarker, start);
if (start < 0 || end < 0) { console.error('JalaliDatePicker block not found', start, end); process.exit(1); }
const blockEnd = end + endMarker.length;

const replacement = `// تقویم شمسی درون‌خطی (بدون برگه) — برای regarda شدن در برگه‌های دیگر (مثل تکرار)
export function JalaliCalendar({
  value,
  onChange,
}: {
  value: string; // dateKey
  onChange: (key: string) => void;
}) {
  const todayKey = dateToKey(new Date());
  const init = parseJKey(value);
  const [view, setView] = useState({ jy: init.jy, jm: init.jm });

  const cells = useMemo(() => {
    const len = jalaliMonthLength(view.jy, view.jm);
    const firstDow = jalaliDow(keyToDate(jKey({ jy: view.jy, jm: view.jm, jd: 1 })));
    const arr: (number | null)[] = Array.from({ length: firstDow }, () => null);
    for (let d = 1; d <= len; d++) arr.push(d);
    return arr;
  }, [view]);

  const moveMonth = (delta: number) => {
    let jm = view.jm + delta;
    let jy = view.jy;
    if (jm > 12) { jm = 1; jy += 1; }
    if (jm < 1) { jm = 12; jy -= 1; }
    setView({ jy, jm });
  };

  return (
    <div className="space-y-2">
      <div className="mb-3 flex items-center justify-between rounded-2xl border border-cborder bg-ccard2 px-2 py-2">
        <button
          onClick={() => moveMonth(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه قبل"
        >
          <ChevronRight size={18} />
        </button>
        <div className="text-sm font-bold">{J_MONTHS[view.jm - 1]} {toFa(view.jy)}</div>
        <button
          onClick={() => moveMonth(1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه بعد"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-cmuted">
        {J_WEEKDAYS_SHORT.map((w, i) => (
          <div key={w} className={i === 6 ? "text-cdanger/80" : ""}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, idx) => {
          if (d === null) return <div key={\`e\${idx}\`} />;
          const key = jKey({ jy: view.jy, jm: view.jm, jd: d });
          const isSel = key === value;
          const isToday = key === todayKey;
          const dow = idx % 7;
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              className={
                "num relative flex h-10 items-center justify-center rounded-xl text-[13px] font-semibold transition-all active:scale-90 " +
                (isSel
                  ? "bg-cprimary text-white"
                  : isToday
                    ? "border border-cprimary/60 text-cprimary"
                    : dow === 6
                      ? "text-cdanger/70 hover:bg-ccard2"
                      : "text-csoft hover:bg-ccard2")
              }
            >
              {toFa(d)}
              {isToday && !isSel && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-cprimary" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function JalaliDatePicker({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: string; // dateKey
  onChange: (key: string) => void;
}) {
  const todayKey = dateToKey(new Date());
  return (
    <Sheet open={open} onClose={onClose} title="انتخاب تاریخ (تقویم شمسی)">
      <JalaliCalendar value={value} onChange={(key) => { onChange(key); onClose(); }} />
      <button
        onClick={() => {
          onChange(todayKey);
          onClose();
        }}
        className="mt-4 w-full rounded-xl border border-cborder bg-ccard2 py-2.5 text-xs font-semibold text-csoft transition-colors hover:text-cprimary"
      >
        رفتن به امروز
      </button>
    </Sheet>
  );
}`;

let c2 = c.slice(0, start) + replacement + c.slice(blockEnd);
fs.writeFileSync(p, c2, 'utf8');
console.log('Pickers.tsx: JalaliCalendar extracted + JalaliDatePicker simplified');
