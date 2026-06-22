# Recipe System Examples

This directory contains example files for the Recipe System that demonstrate the relationship between recipes, evaluation profiles, and sequences.

## Directory Structure

```
examples/
├── recipes/           # Recipe definitions (link sequence + evaluation profile)
│   ├── 42.json
│   └── maxion-black-v1.json
├── profiles/          # Evaluation profiles (label thresholds for OK/NOK)
│   ├── standard-quality.json
│   └── strict-quality.json
└── sequences/         # Camera acquisition sequences
    └── test-simulator.json
```

## How They Work Together

```
PLC sends recipeId=42
       │
       ▼
┌──────────────────────────────────────┐
│  Recipe: 42.json                     │
│  ├── sequenceName: "test-simulator"  │──────► sequences/test-simulator.json
│  └── evaluationProfileId:            │
│      "standard-quality"              │──────► profiles/standard-quality.json
└──────────────────────────────────────┘
```

## File Formats

### Recipe (`recipes/*.json`)

Links a PLC trigger ID to a camera sequence and evaluation profile.

```json
{
  "id": "42",                              // Matches Modbus register value
  "name": "Default Inspection Recipe",
  "sequenceName": "test-simulator",        // Camera sequence to execute
  "evaluationProfileId": "standard-quality", // Thresholds for OK/NOK
  "source": "factory",                     // factory=read-only, custom=editable
  "isLocked": true
}
```

### Evaluation Profile (`profiles/*.json`)

Defines which AI labels indicate defects and their confidence thresholds.

```json
{
  "id": "standard-quality",
  "labelRules": {
    "nokLabels": ["scratch", "dent", "crack"],  // Labels that trigger NOK
    "labelThresholds": {
      "crack": 0.4                              // Per-label override
    },
    "defaultThreshold": 0.6                     // Default for other labels
  }
}
```

**Evaluation Logic:**
- If a label is in `nokLabels` AND confidence >= threshold → **NOK**
- If no defect labels exceed threshold → **OK**

### Sequence (`sequences/*.json`)

Defines camera capture timing and settings.

```json
{
  "name": "test-simulator",
  "sequence": [
    {
      "start_time_ms": 0,
      "image": ["sim-cam-1"],
      "camera_settings": {
        "exposure_time_us": 10000,
        "gain": 1.0
      }
    }
  ]
}
```

## Modbus Register Mapping

| Register | Name | Example |
|----------|------|---------|
| 0 | Trigger | 1 (rising edge starts inspection) |
| 1 | Recipe ID | 42 (maps to `recipes/42.json`) |
| 2 | Error Code | 0=OK, 1=RECIPE_NOT_FOUND, 4=MISSING_RECIPE_ID |

## Trigger Flow

1. PLC writes `42` to register 1 (Recipe ID)
2. PLC writes `1` to register 0 (Trigger)
3. PLC Hub detects rising edge, sends recipe request to Post-Processor
4. Post-Processor loads `42.json`, applies `standard-quality` profile
5. PLC Hub publishes `sequence:trigger` with `sequenceName: "test-simulator"`
6. Camera Orchestrator executes sequence
7. Images processed with 0.6 confidence threshold
8. Result (OK/NOK) returned to PLC
