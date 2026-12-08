# Omada Radar Adapter (`v4.2.1`)

Multi-level weighted capability benchmark radar (**L1 Overview ↔ L2 Sub-Dimension Radar ↔ L3 Micro-Leaf Evidence Table**) plus optional **Chronological Release Evolution (`timeSnapshots`)**. Zero external runtime dependencies (pure SVG + DOM, ~18 KB).

## Compatibility
- Directly accepts native Omada `schemaVersion: 1` JSON seeds **and** raw JSON exports from `tools.chenge.ink` (`radar-compare` `RadarChart`).
- Maps vendors automatically onto `--chart-1..8` with distinct marker shapes (`circle`, `diamond`, `rect`, `triangle`) and flat `12%` polygon fill opacity (zero CSS/SVG gradients).

## Minimal JSON Seed
```json
{
  "schemaVersion": 1,
  "title": "Enterprise SDN Controller Benchmark (Demo)",
  "maxScore": 10,
  "vendors": [
    { "id": "omada", "name": "Omada 6.4", "colorToken": "--chart-1", "markerType": "circle" },
    { "id": "unifi", "name": "UniFi 11.1", "colorToken": "--chart-2", "markerType": "diamond" }
  ],
  "dimensions": [
    {
      "id": "d-prov",
      "name": "Provisioning",
      "weight": 40,
      "subDimensions": [
        {
          "id": "s-ztp",
          "name": "0-Device Pre-Config",
          "weight": 50,
          "scores": { "omada": 9.2, "unifi": 7.5 },
          "leaves": [
            { "id": "l-1", "type": "CAP", "name": "Offline VLAN/ACL staging", "scores": { "omada": 9.5, "unifi": 7.0 }, "evidence": "Lab verified" }
          ]
        }
      ]
    }
  ],
  "timeSnapshots": [
    { "label": "2024 · v5.15", "scores": { "s-ztp": { "omada": 7.4, "unifi": 7.0 } } },
    { "label": "2026 · v6.4", "scores": {} }
  ]
}
```

## Keyboard Shortcuts (`Omada.keys` Scoped)
- `→` / `←`: Switch active L1 drill-down dimension (updates L2 radar & L3 table simultaneously)
- `T`: Cycle release snapshots & evolution overlay (when `timeSnapshots` >= 2)
- `?`: Open shared keyboard shortcuts sheet
