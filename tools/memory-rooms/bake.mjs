#!/usr/bin/env node
/* bake: Blender bake_export.py on a built room → room.glb + renders/hero.png, then what the
   /memories map shows: renders/marker.png (the hero trimmed to its content, 240 px: lib/marker.mjs)
   and map.glb (room.glb with 512 px textures, meshopt-compressed: lib/mapModel.mjs).

     node tools/memory-rooms/bake.mjs <spotId | work dir> [--atlas 2048] [--samples 256] [--density 110] [--empty]

   --empty (building levels): also bake the structure with the furniture hidden → room-empty.glb (texture only).

   Run after the last compare round (needs <work>/room.blend from build.mjs). */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BLENDER, REPO, workDir } from './lib/api.mjs';
import { ensureMapModelFile } from './lib/mapModel.mjs';
import { ensureMarkerFile } from './lib/marker.mjs';

const args = process.argv.slice(2);
// the first argument that is neither a --flag nor a flag's value
const target = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && !['--dry-run', '--empty'].includes(args[i - 1])));
const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
if (!target) {
  console.error('usage: node tools/memory-rooms/bake.mjs <spotId | work dir> [--atlas 2048] [--samples 256]');
  process.exit(2);
}
const dir = path.resolve(fs.existsSync(target) ? target : workDir(target));
if (!fs.existsSync(path.join(dir, 'room.blend'))) {
  console.error(`No room.blend in ${dir}: run build.mjs first.`);
  process.exit(1);
}
const t0 = Date.now();
const res = spawnSync(
  BLENDER,
  ['-b', '--factory-startup', '--python', path.join(REPO, 'tools/memory-rooms/blender/bake_export.py'), '--', '--blend', path.join(dir, 'room.blend'), '--out', dir, '--atlas', opt('--atlas', '2048'), '--samples', opt('--samples', '256'), ...(opt('--density', '') ? ['--density', opt('--density', '')] : []), ...(args.includes('--empty') ? ['--empty'] : [])],
  { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
const out = `${res.stdout || ''}${res.stderr || ''}`;
fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
fs.writeFileSync(path.join(dir, 'logs', 'bake.log'), out);
if (res.status !== 0 || !fs.existsSync(path.join(dir, 'room.glb'))) {
  console.error(`✗ bake_export.py failed\n${out.split(/\r?\n/).slice(-40).join('\n')}`);
  process.exit(1);
}
const mb = fs.statSync(path.join(dir, 'room.glb')).size / 1024 / 1024;
console.log(`✓ bake + export (${((Date.now() - t0) / 1000).toFixed(1)}s): room.glb ${mb.toFixed(2)} MB${mb > 8 ? '  ! over the 8 MB target' : ''}`);
console.log(`  hero: ${path.join(dir, 'renders', 'hero.png')}`);
const marker = await ensureMarkerFile(path.join(dir, 'renders'), { force: true }).catch((e) => {
  console.error(`  ! no map marker: ${e.message}`);
  return null;
});
if (marker) console.log(`  marker: ${marker.path} (${marker.width}×${marker.height}, ${(marker.bytes / 1024).toFixed(0)} KB)`);
const mapModel = await ensureMapModelFile(dir, { force: true }).catch((e) => {
  console.error(`  ! no map model: ${e.message}`);
  return null;
});
if (mapModel) console.log(`  map model: ${mapModel.path} (${(mapModel.bytes / 1024).toFixed(0)} KB)`);
if (args.includes('--empty')) {
  const ef = path.join(dir, 'room-empty.glb');
  if (fs.existsSync(ef)) console.log(`  empty state: ${ef} (${(fs.statSync(ef).size / 1024).toFixed(0)} KB)`);
  else console.error('  ! --empty: no room-empty.glb written (see logs/bake.log)');
}
