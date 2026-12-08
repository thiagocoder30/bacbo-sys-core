#!/usr/bin/env node
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const tmpBundle = path.join(
  os.tmpdir(),
  `bacbo-backtest-${process.pid}-${Date.now()}.mjs`
);

try {
  await build({
    entryPoints: ['scripts/backtest-runner.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: tmpBundle,
    logLevel: 'silent'
  });

  const runner = await import(pathToFileURL(tmpBundle).href);
  await runner.runBacktest(process.argv.slice(2));
} finally {
  if (fs.existsSync(tmpBundle)) {
    fs.unlinkSync(tmpBundle);
  }
}
