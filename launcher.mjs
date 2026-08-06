import { spawn } from 'child_process';
import { writeFile, appendFileSync } from 'fs';

const LOG = '/home/z/my-project/server.log';
const DIR = '/home/z/my-project/.next/standalone';

function start() {
  const child = spawn('bun', ['server.js'], {
    cwd: DIR,
    env: { ...process.env, NODE_ENV: 'production', NODE_OPTIONS: '--max-old-space-size=128' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  });
  
  child.stdout.on('data', d => appendFileSync(LOG, d.toString()));
  child.stderr.on('data', d => appendFileSync(LOG, d.toString()));
  child.on('exit', (code) => {
    appendFileSync(LOG, `[${new Date().toISOString()}] Server exited code=${code}, restarting in 3s...\n`);
    setTimeout(start, 3000);
  });
  appendFileSync(LOG, `[${new Date().toISOString()}] Started PID=${child.pid}\n`);
}

start();
// Keep Node process alive
setInterval(() => {}, 60000);
