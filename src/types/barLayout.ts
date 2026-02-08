/**
 * Types for bar layout generation
 * All dimensions in millimeters
 */

import type { ExtractedGeometry } from '../engine/pdfVectorExtractor'

export interface BarLayoutConfig {
  barWidth: number      // mm - total width of bar area
  barDepth: number      // mm - total depth of bar area
  equipmentGap: number  // mm - gap between equipment items (not used, equipment are adjacent)
}

export interface BarEquipment {
  id: string
  name: string
  width: number         // mm
  depth: number         // mm
  geometry?: ExtractedGeometry  // Extracted from PDF
  row: 'front' | 'back' // Which row this equipment belongs to
}

export interface PlacedBarEquipment extends BarEquipment {
  x: number              // mm, top-left corner
  y: number              // mm, top-left corner
  rotation: 0 | 90 | 180 | 270
}

export interface BarLayoutResult {
  barRect: {
    x: number
    y: number
    width: number
    depth: number
  }
  frontRow: PlacedBarEquipment[]
  backRow: PlacedBarEquipment[]
  corridor: {
    x: number
    y: number
    width: number
    depth: number
  }
  errors: string[]
}
