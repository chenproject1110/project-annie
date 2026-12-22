// The finished version of ANNIE on http://localhost:3001, as fast as it is on the real site.
// `npm run dev` rebuilds pages while you use them, so moving around in it is always slower.
import { spawnSync } from 'node:child_process';

const next = (...args) =>
  spawnSync(process.execPath, ['--require', './next.config.js', './node_modules/next/dist/bin/next', ...args], {
    stdio: 'inherit',
    env: { ...process.env, ANNIE_DIST: '.next-fast' },
  }).status ?? 1;

process.exitCode = next('build') || next('start', '-p', process.env.PORT ?? '3001');
