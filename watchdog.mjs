#!/usr/bin/env node
// GS3D Attendance — Self-Healing Watchdog v3
// Starts the production server, monitors health, auto-restarts on failure,
// and takes periodic DB snapshots (every 6h, keeps last 10).
//
// SECURITY: No secrets embedded. All env values are read from .env
// (gitignored). If .env is missing, the watchdog refuses to start —
// it will never fabricate credentials.
//
// START:   node /home/z/my-project/watchdog.mjs &
// RECOVER: bash /home/z/my-project/recover.sh

import { spawn } from 'child_process';
import { writeFileSync, appendFileSync, existsSync, copyFileSync, mkdirSync, readdirSync, unlinkSync, statSync } from 'fs';
import { join } from 'path';

const PROJECT = '/home/z/my-project';
const LOG = `${PROJECT}/watchdog.log`;
const BUILD_DIR = `${PROJECT}/.next/standalone`;
const DB_PATH = `${PROJECT}/db/custom.db`;
const BACKUP_DIR = `${PROJECT}/db/backups`;
const HEALTH_URL = 'http://localhost:3020/api';
const CHECK_INTERVAL = 20_000;     // 20s between health checks
const SNAPSHOT_INTERVAL = 6 * 3600_000; // 6h between DB snapshots
const STARTUP_TIMEOUT = 45_000;    // 45s to become healthy
const FAIL_COOLDOWN = 5_000;       // 5s between restart attempts
const MAX_FAILS = 10;              // after 10 consecutive fails, pause 60s
const MAX_BACKUPS = 10;            // keep last N snapshots

// ── Helpers ──
function log(msg) {
  const ts = new Date().toISOString();
  const line = `[${ts}] ${msg}\n`;
  try { appendFileSync(LOG, line); } catch (_) { /* log dir may be gone — never crash the watchdog over logging */ }
  try { process.stdout.write(line); } catch {}
}

// ── Load environment from .env (no embedded secrets) ──
function loadEnv() {
  const envFile = `${PROJECT}/.env`;
  if (!existsSync(envFile)) {
    log(`FATAL: ${envFile} not found. Refusing to start — create it with real credentials (see .env.example).`);
    process.exit(1);
  }
  const parsed = {};
  const raw = readFileSync(envFile, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key) parsed[key] = val;
  }
  return parsed;
}

const ENV = loadEnv();

function checkHealth() {
  return new Promise((resolve) => {
    const curl = spawn('curl', [
      '-s', '-o', '/dev/null',
      '-w', '%{http_code}',
      '--max-time', '3',
      HEALTH_URL,
    ]);
    let out = '';
    let timer = setTimeout(() => { curl.kill(); resolve(false); }, 5000);
    curl.stdout.on('data', d => { out += d.toString(); });
    curl.on('close', () => { clearTimeout(timer); resolve(out.trim() === '200'); });
    curl.on('error', () => { clearTimeout(timer); resolve(false); });
  });
}

function waitForServer(child) {
  return new Promise((resolve) => {
    let resolved = false;
    const ticks = Math.floor(STARTUP_TIMEOUT / 2000);
    let i = 0;
    const check = async () => {
      if (resolved || child.exitCode !== null) {
        if (!resolved) { resolved = true; resolve(false); }
        return;
      }
      i++;
      const ok = await checkHealth();
      if (ok) { resolved = true; resolve(true); return; }
      if (i < ticks) setTimeout(check, 2000);
      else { resolved = true; resolve(false); }
    };
    setTimeout(check, 2000);
  });
}

// ── DB Snapshot ──
function takeSnapshot() {
  if (!existsSync(DB_PATH)) {
    log('Snapshot skipped: DB file not found');
    return;
  }
  try {
    mkdirSync(BACKUP_DIR, { recursive: true });
    const now = new Date();
    const stamp = now.toISOString().replace(/[-:T]/g, '').slice(0, 13); // YYYYMMDD-HHMM
    const dest = join(BACKUP_DIR, `attendance-${stamp}.db`);
    copyFileSync(DB_PATH, dest);

    // Prune old backups (keep last MAX_BACKUPS)
    try {
      const files = readdirSync(BACKUP_DIR)
        .filter(f => f.startsWith('attendance-') && f.endsWith('.db'))
        .map(f => ({ name: f, mtime: statSync(join(BACKUP_DIR, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);
      for (let i = MAX_BACKUPS; i < files.length; i++) {
        unlinkSync(join(BACKUP_DIR, files[i].name));
      }
    } catch (_) { /* non-critical */ }

    const size = statSync(dest).size;
    log(`DB snapshot: ${dest} (${Math.round(size / 1024)}KB)`);
  } catch (err) {
    log(`Snapshot FAILED: ${err.message}`);
  }
}

async function startServer() {
  if (!existsSync(`${BUILD_DIR}/server.js`)) {
    log('FATAL: No production build found. Run: cd ' + PROJECT + ' && bun run build');
    return null;
  }

  log('Starting server on port 3020...');
  const child = spawn('bun', ['server.js'], {
    cwd: BUILD_DIR,
    env: { ...process.env, ...ENV },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', d => { try { process.stdout.write(d); } catch {} });
  child.stderr.on('data', d => { try { process.stderr.write(d); } catch {} });

  const up = await waitForServer(child);
  if (up) log('Server is UP (HTTP 200 on /api)');
  else log('Server did not become healthy in time');

  return child;
}

async function main() {
  log('═══════════════════════════════════════');
  log('  GS3D Attendance Watchdog v3');
  log('  Health: ' + HEALTH_URL + ' every ' + CHECK_INTERVAL + 'ms');
  log('  Snapshots: every ' + (SNAPSHOT_INTERVAL / 3600000) + 'h (keep last ' + MAX_BACKUPS + ')');
  log('═══════════════════════════════════════');

  // Take initial snapshot on startup
  takeSnapshot();

  let child = await startServer();
  if (!child) {
    log('FATAL: Cannot start server. Exiting watchdog.');
    process.exit(1);
  }

  let failCount = 0;
  let restarting = false;

  // ── Periodic health check + snapshot ──
  let lastSnapshot = Date.now();

  setInterval(async () => {
    if (restarting) return;

    // Take snapshot every SNAPSHOT_INTERVAL
    if (Date.now() - lastSnapshot >= SNAPSHOT_INTERVAL) {
      takeSnapshot();
      lastSnapshot = Date.now();
    }

    if (child && child.exitCode === null) {
      const ok = await checkHealth();
      if (ok) { failCount = 0; return; }
      log('Health check FAILED — killing stale server...');
      try { child.kill('SIGTERM'); } catch {}
      await new Promise(r => {
        const t = setTimeout(() => r(), 3000);
        child.on('exit', () => { clearTimeout(t); r(); });
      });
    } else {
      log('Server process is gone');
    }

    restarting = true;
    failCount++;

    if (failCount >= MAX_FAILS) {
      log(`Too many failures (${failCount}), backing off 60s...`);
      await new Promise(r => setTimeout(r, 60_000));
      failCount = 0;
    } else {
      await new Promise(r => setTimeout(r, FAIL_COOLDOWN));
    }

    const next = await startServer();
    if (next) {
      child = next;
      failCount = 0;
      next.on('exit', onServerExit);
    }
    restarting = false;
  }, CHECK_INTERVAL);

  // ── Catch unexpected server exits ──
  function onServerExit() {
    if (!restarting) {
      log('Server exited unexpectedly (will be picked up by health check)');
    }
  }
  child.on('exit', onServerExit);

  // ── Graceful shutdown ──
  const shutdown = (sig) => {
    log(`Watchdog received ${sig}, shutting down...`);
    try { child.kill('SIGTERM'); } catch {}
    setTimeout(() => process.exit(0), 1000);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', (e) => { log('Uncaught exception: ' + e.message); });
  process.on('unhandledRejection', (r) => { log('Unhandled rejection: ' + r); });
}

main().catch(e => {
  log('Watchdog FATAL: ' + e.message);
  process.exit(1);
});
