#!/usr/bin/env node
// If prebuilt.tar.gz exists (pre-built output from CI), instead of the heavy Next.js build,
// it is extracted in place. This is for weak PaaS platforms (like the 0.5GB Chabokan service)
// that cannot handle the build (on that platform the TypeScript stage would hang for 45+ minutes).
//
// tarball content: .next/standalone/** + .next/static/** — extracted at project root.
// If the tarball does not exist (local/CI), it exits with code 1 so that the || chain
// runs the real build.
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";

if (existsSync("prebuilt.tar.gz")) {
  console.log(
    "[prebuilt] prebuilt.tar.gz found — extracting it instead of building…",
  );
  execSync("mkdir -p .next && tar xzf prebuilt.tar.gz -C .", {
    stdio: "inherit",
  });
  console.log("[prebuilt] extraction done — .next/standalone ready.");
  process.exit(0);
}
process.exit(1);
