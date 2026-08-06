import { spawn } from 'child_process';
import { writeFileSync, appendFileSync, existsSync } from 'fs';

const LOG = '/home/z/my-project/watchdog.log';
const BUILD_DIR = '/home/z/my-project/.next/standalone';
const HEALTH_URL = 'http://localhost:3000/api';
const CHECK_INTERVAL = 15000; // 15s
const STARTUP_TIMEOUT = 30000; // 30s
const FAIL_COOLDOWN = 5000; // 5s between restarts
const MAX_FAILS = 10;

const ENV = {
  DATABASE_URL: 'file:/home/z/my-project/db/custom.db',
  SESSION_SECRET: 'SESSION_SECRET_REMOVED',
  NEXTAUTH_SECRET: 'NEXTAUTH_SECRET_REMOVED',
  NEXTAUTH_URL: 'http://localhost:3000',
  NODE_ENV: 'production',
  NODE_OPTIONS: '--max-old-space-size=128',
};

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  appendFileSync(LOG, line);
  process.stdout.write(line);
}

function checkHealth() {
  return new Promise((resolve) => {
    const mod = existsSync('/home/z/my-project/node_modules/http') ? 'http' : null;
    if (!mod) {
      // Use curl via child process
      const curl = spawn('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '3', HEALTH_URL], {
        timeout: 5000,
      });
      let out = '';
      curl.stdout.on('data', d => out += d.toString());
      curl.on('close', () => resolve(out.trim() === '200'));
      curl.on('error', () => resolve(false));
      return;
    }
    // Direct HTTP check
    const http = require('http');
    const req = http.get(HEALTH_URL, { timeout: 3000 }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

async function waitForServer(child) {
  for (let i = 0; i < STARTUP_TIMEOUT / 2000; i++) {
    await new Promise(r => setTimeout(r, 2000));
    if (child.exitCode !== null) return false;
    const healthy = await checkHealth();
    if (healthy) return true;
  }
  return false;
}

async function startServer() {
  // Ensure .env
  const envStr = Object.entries(ENV).map(([k,v]) => `${k}=${v}`).join('\n');
  writeFileSync('/home/z/my-project/.env', envStr + '\n');

  if (!existsSync(`${BUILD_DIR}/server.js`)) {
    log('ERROR: No build found at ' + BUILD_DIR + '/server.js');
    log('Run: cd /home/z/my-project && bun run build');
    return null;
  }

  log('Starting server...');
  const child = spawn('bun', ['server.js'], {
    cwd: BUILD_DIR,
    env: { ...process.env, ...ENV },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', d => process.stdout.write(d));
  child.stderr.on('data', d => process.stderr.write(d));

  const up = await waitForServer(child);
  if (up) {
    log('Server is UP');
  } else {
    log('Server failed to start');
  }
  return child;
}

async function main() {
  log('=== GS3D Watchdog started ===');
  
  let child = await startServer();
  if (!child) {
    log('FATAL: Could not start server');
    process.exit(1);
  }

  let failCount = 0;

  // Monitor health
  setInterval(async () => {
    if (child && child.exitCode === null) {
      // Server process is running, check health
      const healthy = await checkHealth();
      if (healthy) {
        failCount = 0;
        return;
      }
      log('Health check FAILED, killing server...');
      child.kill('SIGTERM');
      try { await new Promise(r => child.on('exit', r)); } catch {}
    } else {
      log('Server process exited');
    }

    failCount++;
    if (failCount >= MAX_FAILS) {
      log(`Too many failures (${failCount}), waiting 60s...`);
      await new Promise(r => setTimeout(r, 60000));
      failCount = 0;
    } else {
      await new Promise(r => setTimeout(r, FAIL_COOLDOWN));
    }

    child = await startServer();
  }, CHECK_INTERVAL);

  // Handle server crash
  const onExit = async () => {
    log('Server process exited unexpectedly');
    child = await startServer();
    if (child) child.on('exit', onExit);
  };
  if (child) child.on('exit', onExit);

  // Keep watchdog alive
  process.on('SIGTERM', () => { log('Watchdog SIGTERM, exiting'); process.exit(0); });
  process.on('SIGINT', () => { log('Watchdog SIGINT, exiting'); process.exit(0); });
}

main().catch(e => { log('FATAL: ' + e.message); process.exit(1); });
