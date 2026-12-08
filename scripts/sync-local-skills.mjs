#!/usr/bin/env node
/**
 * Sync the 6 canonical Omada Design System skills into local user Antigravity
 * global skill directory (`~/.gemini/config/skills/`).
 * Usage: node scripts/sync-local-skills.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SKILLS = ['omada-diagram', 'omada-flow', 'omada-deck', 'omada-flyer', 'omada-stage', 'omada-benchmark'];
const TARGET_BASE = path.join(os.homedir(), '.gemini/config/skills');

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDirRecursive(srcPath, destPath);
    else if (entry.isFile()) fs.copyFileSync(srcPath, destPath);
  }
}

fs.mkdirSync(TARGET_BASE, { recursive: true });
for (const name of SKILLS) {
  const src = path.join(ROOT, 'skills', name);
  const dest = path.join(TARGET_BASE, name);
  if (!fs.existsSync(path.join(src, 'SKILL.md'))) {
    console.error(`Missing SKILL.md in ${src}`);
    process.exit(1);
  }
  fs.rmSync(dest, { recursive: true, force: true });
  copyDirRecursive(src, dest);
  console.log(`Synced ${name} -> ${dest}`);
}
console.log(`Done: synced ${SKILLS.length} skills to ${TARGET_BASE}`);
