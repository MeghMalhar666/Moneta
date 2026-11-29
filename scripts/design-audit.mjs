#!/usr/bin/env node
import { promises as fs } from 'fs';
import path from 'path';

const root = process.cwd();
const exts = ['.tsx', '.ts', '.css'];
const prohibited = [
  /shadow-/,
  /drop-shadow/,
  /blur-/,
  /bg-gradient/,
  /linear-gradient/,
  /radial-gradient/,
  /rounded-(lg|xl|2xl|3xl|full)/,
  /border-dashed/,
  /border-l-/,
  /ring-/,
  /indigo|violet|purple|lavender|emerald|blue-/,
  /hover:scale/,
  /animate-(bounce|pulse)/,
  /uppercase.*tracking-/,
  /\+|Trash2|Trash|Pencil|GitMerge|GitBranch|Search|Calendar|ChevronLeft|ChevronRight|MapPin|Save|X/,
  /[\u2600-\u26FF\u2700-\u27BF]/u, // emoji range
  /border\s+border-/,
  /border-2/,
  /text-center\s+.*empty-state/, // simplified check
];

async function* walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      yield* walk(full);
    } else if (exts.includes(path.extname(entry.name))) {
      yield full;
    }
  }
}

(async () => {
  const failures = [];
  for await (const file of walk(root)) {
    const content = await fs.readFile(file, 'utf8');
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      prohibited.forEach((regex) => {
        if (regex.test(line)) {
          failures.push(`${file}:${idx + 1}: ${line.trim()}`);
        }
      });
    });
  }
  if (failures.length) {
    console.error('AUDIT FAILED');
    console.error(failures.join('\n'));
    process.exit(1);
  } else {
    console.log('AUDIT PASSED');
    process.exit(0);
  }
})();
