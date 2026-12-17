import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_BYTES,
  inspectPngBuffer,
  inspectWrapsDirectory,
  sanitizeFilename,
  validFilename,
} from '../src/index.mjs';

function fakePng(width, height, extraBytes = 0) {
  const buf = Buffer.alloc(32 + extraBytes);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

test('validates compliant Model Y Juniper 1024x1024 PNG', () => {
  const rep = inspectPngBuffer(fakePng(1024, 1024), {
    filename: 'Alpine-Topo.png',
    vehicle: 'modely-2025-premium',
  });
  assert.equal(rep.ok, true);
  assert.equal(rep.strictOk, true);
  assert.equal(rep.width, 1024);
  assert.equal(rep.height, 1024);
});

test('validates native Cybertruck 1024x768 PNG and warns on 1024x1024', () => {
  const nativeCt = inspectPngBuffer(fakePng(1024, 768), {
    filename: 'Arctic_Camo.png',
    vehicle: 'cybertruck',
  });
  assert.equal(nativeCt.strictOk, true);

  const squareCt = inspectPngBuffer(fakePng(1024, 1024), {
    filename: 'Square.png',
    vehicle: 'cybertruck',
  });
  assert.equal(squareCt.ok, true);
  assert.equal(squareCt.strictOk, false);
});

test('catches renamed JPEG masquerading as .png', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const rep = inspectPngBuffer(jpeg, { filename: 'fake.png' });
  assert.equal(rep.ok, false);
  assert.equal(rep.isPng, false);
});

test('catches >1 MiB file size and invalid long/Unicode filenames', () => {
  const huge = fakePng(1024, 1024, MAX_BYTES);
  const rep = inspectPngBuffer(huge, {
    filename: 'my_super_long_tesla_wrap_design_with_émoji_🚗.png',
  });
  assert.equal(rep.ok, false);
  assert.equal(validFilename(rep.suggestedFilename), true);
  assert.equal(sanitizeFilename('###.png'), 'Tesla-wrap.png');
});

test('scans USB /Wraps folder for 10-file limit and macOS AppleDouble files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tesla-wraps-'));
  try {
    for (let i = 1; i <= 11; i++) {
      fs.writeFileSync(path.join(dir, `wrap-${i}.png`), fakePng(1024, 1024));
    }
    fs.writeFileSync(path.join(dir, '._wrap-1.png'), Buffer.from('appledouble'));
    const rep = inspectWrapsDirectory(dir, { vehicle: 'modely-2025-premium' });
    assert.equal(rep.count, 11);
    assert.equal(rep.ok, false);
    assert.equal(rep.directoryChecks.find((c) => c.id === 'usb_wrap_limit').state, 'fail');
    assert.equal(rep.directoryChecks.find((c) => c.id === 'macos_appledouble').state, 'warn');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
