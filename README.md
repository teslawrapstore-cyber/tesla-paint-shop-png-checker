# Tesla Paint Shop PNG Checker (`tesla-paint-shop-png-checker`)

Zero-dependency Node.js CLI and ESM library that validates custom digital wrap PNGs and USB `/Wraps` folders against Tesla's published Paint Shop specifications — before you walk out to your car.

> **Prefer a visual browser tool with live 3D seam preview and one-click auto-repair?**
> Use the free client-side checker (zero upload — runs 100% in your browser) at **[teslawrapstore.com/tesla-wrap-png-checker](https://teslawrapstore.com/tesla-wrap-png-checker/)**.

## What It Checks

Based on Tesla's official [`teslamotors/custom-wraps`](https://github.com/teslamotors/custom-wraps) guidelines:

| Check | Tesla Paint Shop Requirement | Why Wraps Fail Without It |
| --- | --- | --- |
| **Real PNG Signature (`IHDR`)** | First 8 bytes `89 50 4E 47 0D 0A 1A 0A` | Renaming `.jpg` or `.webp` to `.png` silently fails to load |
| **File Size** | `<= 1,048,576` bytes (`1 MiB`) | Oversized PNGs are rejected by the Tesla App & Toybox |
| **Canvas Dimensions** | `512 × 512` to `1024 × 1024` px | Outside bounds fails validation |
| **Native Model Ratio** | `1024 × 768` (Cybertruck) / `1024 × 1024` (Model 3, Y, S, X) | Mismatched UV maps warp doors, fenders, and hood |
| **Filename Rules** | `<= 30` chars incl. `.png`, ASCII `A-Z 0-9 _ -` & spaces | Long names or emoji prevent the car from listing the wrap |
| **USB `/Wraps` Folder Cap** | Maximum `10` `.png` files per `/Wraps` folder | File #11+ is ignored; hidden macOS `._*.png` files can clutter the list |

### 2026 Holiday Update (`2026.44.25`) Notes

- **Wraps** upload via **Tesla App `4.59.0+` (`Creations → Wrap → Upload`)** or USB `/Wraps` on exFAT/FAT32.
- **Paint Shop Decals** (`2026.44.25+` & App `4.63.5+` on AMD Ryzen Model 3/Y/Cybertruck) are a separate layer from full-body wraps — see the [Wraps vs Decals vs License Plates guide](https://teslawrapstore.com/tesla-paint-shop-decals/).
- **FSD v15 Reality View**: If your PNG passes every check and renders while parked in Toybox yet disappears while driving on FSD v15, the file is valid — see the [7-step Missing Wrap Troubleshooting Guide](https://teslawrapstore.com/tesla-wrap-not-showing-up/).

## Quick Start

Requires Node.js 18+ (no `npm install` dependencies required).

```bash
# Check a single wrap PNG for Model Y Juniper (2025+)
node bin/tesla-wrap-check.mjs ./my-wrap.png --vehicle modely-2025-premium

# Check a Cybertruck wrap (enforces 1024x768 native warning)
node bin/tesla-wrap-check.mjs ./arctic-camo.png --vehicle cybertruck --strict

# Audit an entire USB /Wraps directory (10-file cap + macOS ._* detection)
node bin/tesla-wrap-check.mjs /Volumes/TESLAUSB/Wraps --vehicle model3-2024-base

# Machine-readable JSON output for CI pipelines
node bin/tesla-wrap-check.mjs ./Wraps --json

# List all 12 supported Tesla model IDs
node bin/tesla-wrap-check.mjs --list-vehicles
```

## Programmatic ESM Usage

```js
import { inspectPngFile, inspectWrapsDirectory } from 'tesla-paint-shop-png-checker';

const report = inspectPngFile('./Alpine-Topo.png', { vehicle: 'modely-2025-premium' });
if (!report.ok) {
  console.error('Suggested filename:', report.suggestedFilename);
  console.error(report.checks.filter((c) => c.state !== 'pass'));
}

const usbReport = inspectWrapsDirectory('/Volumes/TESLAUSB/Wraps', { vehicle: 'cybertruck' });
console.log(usbReport.ok, usbReport.directoryChecks);
```

## Supported Tesla Vehicle IDs

- `modely-2025-premium` — Model Y (2025+ Juniper) Premium (`1024×1024`)
- `modely-2025-base` — Model Y (2025+ Juniper) Base (`1024×1024`)
- `modely-2025-performance` — Model Y (2025+ Juniper) Performance (`1024×1024`)
- `modely-l` — Model Y L (`1024×1024`)
- `modely` — Model Y Legacy (`1024×1024`)
- `model3-2024-base` — Model 3 (2024+ Highland) Base (`1024×1024`)
- `model3-2024-performance` — Model 3 (2024+ Highland) Performance (`1024×1024`)
- `model3` — Model 3 Legacy (`1024×1024`)
- `cybertruck` — Cybertruck (`1024×768`)
- `models-2025-plaid` — Model S (2025+) Plaid (`1024×1024`)
- `models-2021` — Model S (2021+) (`1024×1024`)
- `modelx-2021` — Model X (2021+) (`1024×1024`)

## Related Free Resources

- [Browser Tesla Wrap PNG Checker & Auto-Fixer](https://teslawrapstore.com/tesla-wrap-png-checker/)
- [Free 3D Tesla Wrap Editor & 400 Free Wraps](https://teslawrapstore.com/)
- [Tesla Paint Shop Guide (2026 App & USB Walkthrough)](https://teslawrapstore.com/tesla-paint-shop/)
- [Official Tesla Custom Wraps Templates (`teslamotors/custom-wraps`)](https://github.com/teslamotors/custom-wraps)

## Disclaimer & License

Independent open-source utility released under the [MIT License](./LICENSE). Not affiliated with, endorsed by, or sponsored by Tesla, Inc.
