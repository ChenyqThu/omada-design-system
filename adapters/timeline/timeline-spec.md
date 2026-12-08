# Omada Smart Axis-Break Timeline Adapter (`v4.1.0`)

4-track Cost-Based Best-Fit version evolution timeline with non-linear **Smart Axis Breaks (`//`)**, **Perfect Zoom**, and live **Event Type & Tag legend filtering**. Zero external dependencies (~14 KB).

## Core Layout Engine (Ported from `radar-compare/layoutUtils.ts`)
- **4 Tracks**: `Top-L0`, `Bot-L0`, `Top-L1`, `Bot-L1` evaluated per event via cost function (`COEFF_LAYER=800`, `COEFF_ZIGZAG=50`, `COST_CROWD=200`, quadratic overlap penalty `1000 + 30000*r^2`, and L1-stem-over-L0-card obstruction penalty `500`).
- **Smart Axis Breaks**: Automatically collapses multi-year empty spans (`pixelGap >= 400` and `timeRatio >= 0.15`) into `96px` `//` break badges; toggleable live (`B`).
- **Perfect Zoom**: Computes `naturalWidth`, `minZoom`, `maxZoom`, and `perfectZoom` (`fitZoom >= 100 ? fitZoom : 100`), with interactive zoom slider and `Fit` reset (`F`).

## Compatibility & Minimal JSON Seed
Accepts native `schemaVersion: 1` seeds and raw `tools.chenge.ink` (`radar-compare`) `VersionTimeline` / `TimelineData` JSON exports:
```json
{
  "schemaVersion": 1,
  "info": {
    "title": "Omada SDN Platform Evolution (Demo)",
    "company": "TP-Link Omada",
    "eventTypes": {
      "major": { "label": "Major Release", "colorToken": "--chart-1", "order": 0 },
      "architecture": { "label": "Architecture", "colorToken": "--chart-2", "order": 1 }
    }
  },
  "events": [
    {
      "id": "ev-2017",
      "year": 2017,
      "month": 6,
      "title": "Omada SDN v2 Foundation",
      "description": "Centralized EAP management baseline.",
      "type": "major",
      "tags": ["Controller", "Cloud"],
      "highlight": ["SDN"]
    }
  ]
}
```

## Keyboard Shortcuts (`Omada.keys` Scoped)
- `+` / `−`: Zoom in / out
- `F` / `0`: Reset to Perfect Zoom
- `B`: Toggle Smart Axis Breaks on/off
- `←` / `→`: Pan timeline horizontally
- `?`: Open shared keyboard shortcuts sheet
