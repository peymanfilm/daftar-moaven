#!/bin/bash
# Watchdog: keeps the preview server alive (checks every 20s)
while true; do
  if ! curl -s -o /dev/null --max-time 4 http://localhost:3000/; then
    cd /home/z/my-project
    # rebuild static export if it was wiped by an environment rebuild
    if [ ! -f out/index.html ]; then
      npm run build:static >/tmp/watchdog-build.log 2>&1
    fi
    nohup node scripts/preview-server.mjs >> /tmp/preview.log 2>&1 &
  fi
  sleep 20
done
