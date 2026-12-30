#!/usr/bin/env node
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const tmpBundle = path.join(
  os.tmpdir(),
  `bacbo-avaliar-${process.pid}-${Date.now()}.mjs`
);

try {
  await build({
    entryPoints: ['scripts/avaliar-runner.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: tmpBundle,
    logLevel: 'silent'
  });

  const runner = await import(pathToFileURL(tmpBundle).href);
  await runner.avaliar(process.argv[2]);
} finally {
  if (fs.existsSync(tmpBundle)) {
    fs.unlinkSync(tmpBundle);
  }
}
