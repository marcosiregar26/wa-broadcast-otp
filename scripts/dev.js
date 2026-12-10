const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function startService(name, cwd) {
  const child = spawn(npmCmd, ['run', 'dev'], {
    cwd,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

  const prefix = `[${name}]`;
  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim() !== '') console.log(`${prefix} ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim() !== '') console.error(`${prefix} ${line}`);
    }
  });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`${prefix} berhenti dengan kode ${code}`);
    }
  });

  return child;
}

const backend = startService('BE', path.join(rootDir, 'backend'));
const frontend = startService('FE', path.join(rootDir, 'frontend'));

function shutdown() {
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
