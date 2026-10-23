// ============================================================================
// مدیریت کلاستر PostgreSQL توسعهٔ محلی پروژه (بدون نیاز به رمز / ادمین)
//   npm run db:dev:start | db:dev:stop | db:dev:status
//
// این کلاستر در پوشهٔ .pgdata کنار پروژه ساخته شده و روی پورت 55432 اجرا می‌شود
// تا با PostgreSQL سیستمی (5432) تعارض نداشته باشد. .pgdata در .gitignore است.
// ============================================================================

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = join(ROOT, ".pgdata");
const LOG_FILE = join(DATA_DIR, "server.log");
const PORT = "55432";

// پیدا کردن پوشهٔ نصب PostgreSQL (نسخه‌های ۱۵ تا ۱۸)
function findPgBin() {
  for (const major of ["18", "17", "16", "15"]) {
    const dir = `C:\\Program Files\\PostgreSQL\\${major}\\bin`;
    if (existsSync(join(dir, "pg_ctl.exe"))) return dir;
  }
  return null;
}

const PG_BIN = findPgBin();
if (!PG_BIN) {
  console.error("✖ نصب PostgreSQL پیدا نشد. لطفاً PostgreSQL را نصب کنید.");
  process.exit(1);
}

if (!existsSync(DATA_DIR)) {
  console.error(`✖ کلاستر توسعهٔ محلی پیدا نشد: ${DATA_DIR}`);
  console.error("  برای ساخت مجدد:  initdb -D .pgdata -U postgres --auth=trust");
  process.exit(1);
}

const action = process.argv[2] ?? "status";
const pgCtl = join(PG_BIN, "pg_ctl.exe");
const pgIsReady = join(PG_BIN, "pg_isready.exe");

/** خواندن پورت واقعی از postgresql.conf (اگر تغییر کرده باشد) */
function configuredPort() {
  try {
    const conf = readFileSync(join(DATA_DIR, "postgresql.conf"), "utf8");
    const m = conf.match(/^\s*port\s*=\s*(\d+)/m);
    return m ? m[1] : PORT;
  } catch {
    return PORT;
  }
}

const activePort = configuredPort();

function isRunning() {
  const r = spawnSync(pgIsReady, ["-h", "localhost", "-p", activePort], { encoding: "utf8" });
  return r.status === 0;
}

/** خواب همگام بدون بلاک‌کردن CPU (چون این اسکریپت کوتاه‌عمر است) */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

switch (action) {
  case "start": {
    if (isRunning()) {
      console.log(`✔ کلاستر توسعه از قبل در حال اجراست (پورت ${activePort}).`);
      break;
    }
    // detached تا شل را بلاک نکند (pg_ctl روی ویندوز تا خروج سرور منتظر می‌ماند)
    const child = spawn(
      pgCtl,
      ["-D", DATA_DIR, "-o", `-p ${activePort}`, "-l", LOG_FILE, "start"],
      { detached: true, stdio: "ignore" },
    );
    child.unref();

    // انتظار کوتاه تا آماده‌شدن
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (isRunning()) break;
      sleepSync(400);
    }
    console.log(
      isRunning()
        ? `✔ کلاستر توسعه روی پورت ${activePort} اجرا شد.`
        : `✖ اجرا نشد — لاگ را ببینید: ${LOG_FILE}`,
    );
    process.exit(isRunning() ? 0 : 1);
    break;
  }
  case "stop": {
    if (!isRunning()) {
      console.log("ℹ کلاستر توسعه در حال اجرا نیست.");
      break;
    }
    const r = spawnSync(pgCtl, ["-D", DATA_DIR, "stop", "-m", "fast"], { encoding: "utf8" });
    console.log(r.status === 0 ? "✔ کلاستر توسعه متوقف شد." : `✖ توقف ناموفق:\n${r.stderr}`);
    process.exit(r.status === 0 ? 0 : 1);
    break;
  }
  case "status": {
    console.log(
      isRunning()
        ? `✔ کلاستر توسعه در حال اجراست (پورت ${activePort}).`
        : "ℹ کلاستر توسعه متوقف است.",
    );
    break;
  }
  default:
    console.error("استفاده: node scripts/dev-db.mjs <start|stop|status>");
    process.exit(1);
}
