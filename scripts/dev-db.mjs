#!/usr/bin/env node
/**
 * Dev-cluster manager for the embedded PostgreSQL (port 55432, no password).
 * Minimal recreation: manages a cluster in /tmp/pgembed using the native
 * binaries shipped by @embedded-postgres/linux-x64. Usage: start|stop|status
 *
 * Package resolution order:
 *   1. project node_modules   (npm i --no-save @embedded-postgres/linux-x64)
 *   2. scratch install        (/tmp/pgsetup: npm i embedded-postgres @embedded-postgres/linux-x64)
 */
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { existsSync } from 'node:fs';

const DATA_DIR = '/tmp/pgembed';
const PORT = 55432;
const DB_NAME = 'daftar_moaven';
const USER = 'postgres';
const LOG_FILE = path.join(DATA_DIR, 'dev-db.log');

function resolveWithFallback(id) {
  for (const base of [process.cwd(), '/tmp/pgsetup']) {
    try {
      return createRequire(path.join(base, 'package.json')).resolve(id);
    } catch {
      /* try next base */
    }
  }
  throw new Error(
    `Cannot resolve "${id}". Install it first: npm i --no-save @embedded-postgres @embedded-postgres/linux-x64`
  );
}

function pgBinDir() {
  const entry = resolveWithFallback('@embedded-postgres/linux-x64');
  return path.join(path.dirname(entry), '..', 'native', 'bin');
}

function portOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host, timeout: 1000 });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => { socket.destroy(); resolve(false); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
  });
}

function run(bin, args) {
  return spawnSync(bin, args, { stdio: 'inherit' });
}

async function start() {
  if (await portOpen(PORT)) {
    console.log(`[dev-db] already running on port ${PORT}`);
    return;
  }
  const binDir = pgBinDir();
  if (!existsSync(path.join(DATA_DIR, 'PG_VERSION'))) {
    console.log(`[dev-db] initialising new cluster in ${DATA_DIR}`);
    const r = run(path.join(binDir, 'initdb'), ['-D', DATA_DIR, '-U', USER, '-A', 'trust', '-E', 'UTF8']);
    if (r.status !== 0) throw new Error('initdb failed');
  }
  console.log(`[dev-db] starting postgres on port ${PORT}`);
  const r = run(path.join(binDir, 'pg_ctl'), [
    '-D', DATA_DIR,
    '-l', LOG_FILE,
    '-w', '-t', '60',
    '-o', `-p ${PORT} -c listen_addresses=127.0.0.1`,
    'start',
  ]);
  if (r.status !== 0) throw new Error(`pg_ctl start failed (see ${LOG_FILE})`);
  for (let i = 0; i < 30 && !(await portOpen(PORT)); i++) {
    await new Promise((res) => setTimeout(res, 500));
  }
  if (!(await portOpen(PORT))) throw new Error(`postgres did not open port ${PORT}`);

  const pgMod = await import(resolveWithFallback('pg'));
  const Client = pgMod.default?.Client ?? pgMod.Client;
  const client = new Client({ host: '127.0.0.1', port: PORT, user: USER, database: 'postgres' });
  await client.connect();
  const { rows } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  if (rows.length === 0) {
    await client.query(`CREATE DATABASE "${DB_NAME}"`);
    console.log(`[dev-db] created database ${DB_NAME}`);
  } else {
    console.log(`[dev-db] database ${DB_NAME} exists`);
  }
  await client.end();
  console.log(`[dev-db] ready: postgresql://${USER}@localhost:${PORT}/${DB_NAME}?schema=public`);
}

function stop() {
  if (!existsSync(path.join(DATA_DIR, 'PG_VERSION'))) {
    console.log('[dev-db] no cluster to stop');
    return;
  }
  const r = run(path.join(pgBinDir(), 'pg_ctl'), ['-D', DATA_DIR, '-m', 'fast', 'stop']);
  if (r.status !== 0) console.log('[dev-db] stop returned non-zero (was it running?)');
  else console.log('[dev-db] stopped');
}

async function status() {
  const up = await portOpen(PORT);
  console.log(`[dev-db] port ${PORT}: ${up ? 'UP' : 'DOWN'}`);
  if (!up) process.exitCode = 1;
}

const cmd = process.argv[2] || 'status';
if (cmd === 'start') await start();
else if (cmd === 'stop') stop();
else if (cmd === 'status') await status();
else {
  console.error('usage: node scripts/dev-db.mjs start|stop|status');
  process.exitCode = 1;
}
