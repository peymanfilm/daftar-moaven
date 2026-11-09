// سازندهٔ اسکریپت عامل گوشی (Termux) برای «پل دستگاه» پیامک
//
// گوشی اندروید با این اسکریپت صف پیامک‌های سرور را می‌برد و با سیم‌کارت خودش
// می‌فرستد — بدون هیچ پنل پیامکی. متن اسکریپت با آدرس سرور و توکن دستگاه
// از پیش پر می‌شود تا راه‌اندازی فقط کپی/اجرا باشد.

export function buildDeviceAgentScript(serverBase: string, token: string): string {
  const base = serverBase.replace(/\/+$/, "");
  return `#!/data/data/com.termux/files/usr/bin/bash
# ============================================================================
# عامل پیامک «کار ساز» — ارسال با سیم‌کارت همین گوشی، بدون پنل پیامکی
# این اسکریپت صف پیامک‌های سرور را هر چند ثانیه بررسی می‌کند، پیامک‌های
# در انتظار را با termux-sms-send می‌فرستد و نتیجه را به سرور گزارش می‌دهد.
#
# نصب یک‌باره (روی گوشی اندروید):
#   ۱) نصب Termux از F-Droid یا GitHub Releases (نسخهٔ Play Store قدیمی است)
#   ۲) نصب Termux:API از همان منبع
#   ۳) در Termux:
#        pkg update -y && pkg install -y termux-api jq
#      و در تنظیمات اندروید به Termux:API مجوز SMS بدهید
#   ۴) این فایل را در Termux اجرا کنید:
#        chmod +x sms-device-agent.sh
#        ./sms-device-agent.sh
#   ۵) برای روشن ماندن در پس‌زمینه: termux-wake-lock (اسکریپت خودش فعال می‌کند)
#
# نکته: سیم‌کارت پیش‌فرض ارسال پیامک را در تنظیمات خود گوشی انتخاب کنید.
# هزینهٔ هر پیامک طبق تعرفهٔ سیم‌کارت شماست — هیچ سرویس واسطی در کار نیست.
# ============================================================================

SERVER_URL="${base}"
DEVICE_TOKEN="${token}"
POLL_INTERVAL=8          # ثانیه بین هر بررسی صف
BATCH_LIMIT=10           # حداکثر پیامک در هر بررسی
SEND_GAP=3               # ثانیه فاصله بین ارسال هر پیامک (ضد فیلتر اپراتور)

log() { echo "[$(date '+%H:%M:%S')] $*"; }

command -v termux-sms-send >/dev/null 2>&1 || { log "خطا: termux-api نصب نیست (pkg install termux-api)"; exit 1; }
command -v jq >/dev/null 2>&1 || { log "خطا: jq نصب نیست (pkg install jq)"; exit 1; }

log "عامل پیامک آغاز شد — سرور: $SERVER_URL"
termux-wake-lock 2>/dev/null

while true; do
  # ۱) برداشتن صف — سرور وضعیت پیامک‌ها را submitted می‌کند
  resp=\$(curl -s --max-time 20 \\
    -H "Authorization: Bearer \$DEVICE_TOKEN" \\
    "\$SERVER_URL/api/sms/device/pending?limit=\$BATCH_LIMIT" 2>/dev/null)

  count=\$(echo "\$resp" | jq '.data.messages | length' 2>/dev/null || echo 0)

  if [ "\$count" != "0" ] && [ -n "\$count" ]; then
    log "\$count پیامک از صف برداشته شد"
    while IFS= read -r row; do
      [ -z "\$row" ] && continue
      id=\$(echo "\$row" | jq -r '.id')
      phone=\$(echo "\$row" | jq -r '.phone')
      body=\$(echo "\$row" | jq -r '.message')

      log "ارسال به \$phone ..."
      if termux-sms-send -n "\$phone" "\$body"; then
        ok=true;  err=""
        log "  ✔ ارسال شد"
      else
        ok=false; err="ارسال در گوشی ناموفق بود"
        log "  ✘ ناموفق"
      fi

      # ۲) گزارش نتیجه به سرور
      curl -s --max-time 20 -X POST \\
        -H "Authorization: Bearer \$DEVICE_TOKEN" \\
        -H "Content-Type: application/json" \\
        -d "{\\"results\\":[{\\"id\\":\\"\$id\\",\\"ok\\":\$ok,\\"error\\":\\"\$err\\"}]}" \\
        "\$SERVER_URL/api/sms/device/report" >/dev/null

      sleep "\$SEND_GAP"
    done < <(echo "\$resp" | jq -c '.data.messages[]')
  fi

  sleep "\$POLL_INTERVAL"
done
`;
}
