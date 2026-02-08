# Planix - Auto Bar & Kitchen Layout Engine

MVP indoor layout generator for bar and kitchen equipment placement.

## Features

- Upload bar equipment library (JSON)
- Upload kitchen equipment library (JSON)
- Upload floor boundary (polygon points)
- Auto-generate optimal layout with equipment placement

## Equipment Schema

```json
{
  "id": "espresso-1",
  "name": "Espresso Machine",
  "width": 600,
  "depth": 500,
  "zone": "BAR",
  "corridorFacing": "FRONT",
  "mustAgainstWall": true,
  "canRotate": false
}
```

## Boundary Format

```json
[
  {"x": 0, "y": 0},
  {"x": 5000, "y": 0},
  {"x": 5000, "y": 8000},
  {"x": 0, "y": 8000}
]
```

## Setup

```bash
npm install
npm run dev
```

## Usage Flow

1. Upload Bar Equipment Library (JSON file)
2. Upload Kitchen Equipment Library (JSON file)
3. Upload Floor Boundary (JSON file with points array)
4. Click "Generate Layout"

The canvas will display:
- Boundary polygon (gray)
- Bar zone (blue)
- Kitchen zone (green)
- Equipment blocks (dark blue/green)
