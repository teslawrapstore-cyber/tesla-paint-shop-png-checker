import fs from 'node:fs';
import path from 'node:path';

export const MAX_BYTES = 1_048_576; // 1 MiB
export const MAX_USB_WRAPS = 10;
export const MIN_DIM = 512;
export const MAX_DIM = 1024;
export const MAX_FILENAME_LENGTH = 30;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export const VEHICLES = Object.freeze({
  cybertruck: { name: 'Cybertruck', width: 1024, height: 768 },
  model3: { name: 'Model 3 (Legacy)', width: 1024, height: 1024 },
  'model3-2024-base': { name: 'Model 3 (2024+ Highland) Base', width: 1024, height: 1024 },
  'model3-2024-performance': { name: 'Model 3 (2024+ Highland) Performance', width: 1024, height: 1024 },
  modely: { name: 'Model Y (Legacy)', width: 1024, height: 1024 },
  'modely-2025-base': { name: 'Model Y (2025+ Juniper) Base', width: 1024, height: 1024 },
  'modely-2025-premium': { name: 'Model Y (2025+ Juniper) Premium', width: 1024, height: 1024 },
  'modely-2025-performance': { name: 'Model Y (2025+ Juniper) Performance', width: 1024, height: 1024 },
  'modely-l': { name: 'Model Y L', width: 1024, height: 1024 },
  'models-2021': { name: 'Model S (2021+)', width: 1024, height: 1024 },
  'models-2025-plaid': { name: 'Model S (2025+) Plaid', width: 1024, height: 1024 },
  'modelx-2021': { name: 'Model X (2021+)', width: 1024, height: 1024 },
});

export function templateSize(vehicle = 'modely-2025-premium') {
  const spec = VEHICLES[vehicle];
  if (!spec) {
    throw new Error(`Unknown vehicle "${vehicle}". Valid IDs: ${Object.keys(VEHICLES).join(', ')}`);
  }
  return { width: spec.width, height: spec.height, name: spec.name };
}

export function validFilename(name) {
  const base = path.basename(String(name || ''));
  return (
    base.length > 0 &&
    base.length <= MAX_FILENAME_LENGTH &&
    /^[A-Za-z0-9 _-]+\.png$/i.test(base) &&
    base.slice(0, -4).trim().length > 0
  );
}

export function sanitizeFilename(name) {
  const base = path.basename(String(name || ''));
  const stem = base
    .replace(/\.[^.]*$/, '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .trim()
    .slice(0, MAX_FILENAME_LENGTH - 4)
    .trim();
  return `${stem || 'Tesla-wrap'}.png`;
}

export function formatBytes(bytes) {
  return bytes >= MAX_BYTES
    ? `${(bytes / MAX_BYTES).toFixed(2)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;
}

export function inspectPngBuffer(buffer, { filename = 'wrap.png', vehicle = 'modely-2025-premium' } = {}) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const base = path.basename(filename);
  const target = templateSize(vehicle);

  const isPng =
    bytes.length >= 8 && PNG_SIGNATURE.every((expected, idx) => bytes[idx] === expected);
  const hasIhdr =
    isPng &&
    bytes.length >= 24 &&
    bytes[12] === 0x49 && // I
    bytes[13] === 0x48 && // H
    bytes[14] === 0x44 && // D
    bytes[15] === 0x52; // R

  const view = hasIhdr ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null;
  const width = view ? view.getUint32(16, false) : 0;
  const height = view ? view.getUint32(20, false) : 0;
  const sizeOk = bytes.length > 0 && bytes.length <= MAX_BYTES;
  const dimsInRange = width >= MIN_DIM && height >= MIN_DIM && width <= MAX_DIM && height <= MAX_DIM;
  const nativeMatch = width === target.width && height === target.height;
  const nameOk = validFilename(base);

  const checks = [
    {
      id: 'png_signature',
      state: hasIhdr ? 'pass' : 'fail',
      title: 'PNG signature & IHDR header',
      detail: hasIhdr
        ? 'Valid 8-byte PNG signature and IHDR chunk.'
        : 'Not a real PNG file (renaming a JPEG or WebP to .png will be rejected by Tesla Paint Shop).',
    },
    {
      id: 'file_size',
      state: sizeOk ? 'pass' : 'fail',
      title: 'File size (<= 1 MiB)',
      detail: sizeOk
        ? `${formatBytes(bytes.length)} (${bytes.length.toLocaleString('en-US')} bytes).`
        : `${formatBytes(bytes.length)} (${bytes.length.toLocaleString('en-US')} bytes) exceeds the 1,048,576-byte limit.`,
    },
    {
      id: 'dimensions_range',
      state: dimsInRange ? 'pass' : 'fail',
      title: 'Canvas dimensions (512–1024 px)',
      detail:
        width && height
          ? `${width} × ${height} px${dimsInRange ? ' (within Tesla Paint Shop bounds).' : ' (must be 512–1024 px per side).'}`
          : 'Could not read PNG dimensions.',
    },
    {
      id: 'template_size',
      state: nativeMatch ? 'pass' : 'warn',
      title: `Native template size (${target.name})`,
      detail: nativeMatch
        ? `Matches native ${target.width} × ${target.height} px template.`
        : `Got ${width || 0} × ${height || 0} px; native ${target.name} template is ${target.width} × ${target.height} px.`,
    },
    {
      id: 'filename',
      state: nameOk ? 'pass' : 'fail',
      title: 'Filename (<= 30 ASCII chars)',
      detail: nameOk
        ? `"${base}" (${base.length} chars) is compliant.`
        : `"${base}" (${base.length} chars) fails Tesla filename rules. Suggested: "${sanitizeFilename(base)}".`,
    },
  ];

  const failures = checks.filter((c) => c.state === 'fail');
  const warnings = checks.filter((c) => c.state === 'warn');

  return {
    filename: base,
    vehicle,
    bytes: bytes.length,
    isPng: hasIhdr,
    width,
    height,
    ok: failures.length === 0,
    strictOk: failures.length === 0 && warnings.length === 0,
    suggestedFilename: nameOk ? base : sanitizeFilename(base),
    checks,
  };
}

export function inspectPngFile(filePath, options = {}) {
  const buf = fs.readFileSync(filePath);
  return {
    path: filePath,
    ...inspectPngBuffer(buf, { filename: path.basename(filePath), ...options }),
  };
}

export function inspectWrapsDirectory(dirPath, { vehicle = 'modely-2025-premium' } = {}) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true }).filter((e) => e.isFile());
  const appleDouble = entries.filter((e) => e.name.startsWith('._')).map((e) => e.name);
  const nonPng = entries
    .filter((e) => !e.name.startsWith('.') && !/\.png$/i.test(e.name))
    .map((e) => e.name);
  const pngFiles = entries
    .filter((e) => !e.name.startsWith('.') && /\.png$/i.test(e.name))
    .map((e) => path.join(dirPath, e.name))
    .sort();

  const files = pngFiles.map((file) => inspectPngFile(file, { vehicle }));
  const directoryChecks = [
    {
      id: 'usb_wrap_limit',
      state: pngFiles.length <= MAX_USB_WRAPS ? 'pass' : 'fail',
      title: 'USB /Wraps 10-file limit',
      detail:
        pngFiles.length <= MAX_USB_WRAPS
          ? `${pngFiles.length} of ${MAX_USB_WRAPS} wrap PNGs in folder.`
          : `${pngFiles.length} PNGs found; Tesla Paint Shop only reads up to ${MAX_USB_WRAPS} wraps per /Wraps folder.`,
    },
    {
      id: 'macos_appledouble',
      state: appleDouble.length === 0 ? 'pass' : 'warn',
      title: 'Hidden macOS AppleDouble (._*) files',
      detail:
        appleDouble.length === 0
          ? 'No ._*.png sidecar files detected.'
          : `Found ${appleDouble.length} hidden macOS resource file(s) (${appleDouble.join(', ')}). Run "dot_clean /Volumes/<USB>" before plugging into your Tesla.`,
    },
    {
      id: 'non_png_files',
      state: nonPng.length === 0 ? 'pass' : 'warn',
      title: 'Non-PNG files in folder',
      detail:
        nonPng.length === 0
          ? 'Only PNG files present.'
          : `Ignored non-PNG file(s): ${nonPng.join(', ')}.`,
    },
  ];

  const ok =
    directoryChecks.every((c) => c.state !== 'fail') &&
    files.length > 0 &&
    files.every((f) => f.ok);

  return {
    directory: dirPath,
    vehicle,
    count: files.length,
    ok,
    directoryChecks,
    files,
  };
}
