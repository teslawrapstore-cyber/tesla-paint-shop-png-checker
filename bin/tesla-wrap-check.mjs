#!/usr/bin/env node
import fs from 'node:fs';
import process from 'node:process';
import {
  VEHICLES,
  inspectPngFile,
  inspectWrapsDirectory,
} from '../src/index.mjs';

function printHelp() {
  console.log(`tesla-wrap-check — Validate Tesla Paint Shop PNG wraps & USB /Wraps folders

Usage:
  tesla-wrap-check <file.png | ./Wraps> [options]

Options:
  -v, --vehicle <id>   Target Tesla model template (default: modely-2025-premium)
      --strict         Fail on warnings (e.g., non-native dimensions or macOS ._* files)
      --json           Output machine-readable JSON report
      --list-vehicles  Print all supported Tesla Paint Shop vehicle IDs
  -h, --help           Show this help message

Browser version (with 3D preview & auto-repair):
  https://teslawrapstore.com/tesla-wrap-png-checker/`);
}

const args = process.argv.slice(2);
let vehicle = 'modely-2025-premium';
let strict = false;
let asJson = false;
const targets = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '-h' || a === '--help') {
    printHelp();
    process.exit(0);
  } else if (a === '--list-vehicles') {
    for (const [id, spec] of Object.entries(VEHICLES)) {
      console.log(`${id.padEnd(26)} ${spec.width}x${spec.height}  ${spec.name}`);
    }
    process.exit(0);
  } else if (a === '-v' || a === '--vehicle') {
    vehicle = args[++i] || '';
  } else if (a === '--strict') {
    strict = true;
  } else if (a === '--json') {
    asJson = true;
  } else if (a.startsWith('-')) {
    console.error(`Unknown option: ${a}`);
    process.exit(2);
  } else {
    targets.push(a);
  }
}

if (!targets.length) {
  printHelp();
  process.exit(2);
}

const reports = [];
let allOk = true;

for (const target of targets) {
  if (!fs.existsSync(target)) {
    console.error(`Path not found: ${target}`);
    process.exit(2);
  }
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    const rep = inspectWrapsDirectory(target, { vehicle });
    reports.push({ type: 'directory', ...rep });
    const dirStrictOk =
      rep.ok &&
      rep.directoryChecks.every((c) => c.state === 'pass') &&
      rep.files.every((f) => f.strictOk);
    if (!(strict ? dirStrictOk : rep.ok)) allOk = false;
  } else {
    const rep = inspectPngFile(target, { vehicle });
    reports.push({ type: 'file', ...rep });
    if (!(strict ? rep.strictOk : rep.ok)) allOk = false;
  }
}

if (asJson) {
  console.log(JSON.stringify({ ok: allOk, vehicle, reports }, null, 2));
} else {
  const tag = (state) => (state === 'pass' ? 'PASS' : state === 'warn' ? 'WARN' : 'FAIL');
  for (const r of reports) {
    if (r.type === 'directory') {
      console.log(`\nDirectory: ${r.directory} (${r.count} PNG file(s), vehicle=${r.vehicle})`);
      for (const c of r.directoryChecks) console.log(`  [${tag(c.state)}] ${c.title}: ${c.detail}`);
      for (const f of r.files) {
        console.log(`\n  File: ${f.filename}`);
        for (const c of f.checks) console.log(`    [${tag(c.state)}] ${c.title}: ${c.detail}`);
      }
    } else {
      console.log(`\nFile: ${r.path} (vehicle=${r.vehicle})`);
      for (const c of r.checks) console.log(`  [${tag(c.state)}] ${c.title}: ${c.detail}`);
    }
  }
}

process.exit(allOk ? 0 : 1);
