/**
 * Main layout engine
 * Orchestrates zone generation and equipment placement
 */

import type { Point, Rectangle } from '../types/geometry'
import type { Equipment, PlacedEquipment } from '../types/equipment'
import {
  extractWallSegments,
  findLongestWall,
  generateBarZone,
  generateKitchenZone,
  type ZoneConfig,
} from './zoneGenerator'
import { placeEquipmentInZone, type PlacementConfig } from './equipmentPlacer'
import {
  isFullyInsidePolygon,
  clipRectangleToPolygon,
} from './polygonConstraints'

export interface LayoutResult {
  barZone: Rectangle
  kitchenZone: Rectangle
  barEquipment: PlacedEquipment[]
  kitchenEquipment: PlacedEquipment[]
  errors: string[]
}

export interface LayoutInput {
  boundary: Point[]
  barEquipment: Equipment[]
  kitchenEquipment: Equipment[]
  config?: {
    zones?: Partial<ZoneConfig>
    placement?: Partial<PlacementConfig>
  }
}

/**
 * Generate complete layout
 */
export function generateLayout(input: LayoutInput): LayoutResult {
  const errors: string[] = []

  // Step 1: Analyze boundary
  if (input.boundary.length < 3) {
    throw new Error('Boundary must have at least 3 points')
  }

  console.log('Layout Engine - Input boundary:', {
    pointCount: input.boundary.length,
    sample: input.boundary.slice(0, 5),
    bounds: {
      minX: Math.min(...input.boundary.map(p => p.x)),
      maxX: Math.max(...input.boundary.map(p => p.x)),
      minY: Math.min(...input.boundary.map(p => p.y)),
      maxY: Math.max(...input.boundary.map(p => p.y)),
    },
  })

  const wallSegments = extractWallSegments(input.boundary)
  console.log('Wall segments:', wallSegments.length, wallSegments.map(s => ({ length: s.length.toFixed(0) })))
  
  const longestWall = findLongestWall(wallSegments)
  console.log('Longest wall:', longestWall)

  // Step 2: Generate zones
  const zoneConfig: ZoneConfig = {
    barDepth: 1200,
    barCorridorWidth: 1200,
    kitchenDepth: 1800,
    kitchenCorridorWidth: 1000,
    ...input.config?.zones,
  }

  // Generate bar zone with boundary constraint
  let barZone = generateBarZone(longestWall, zoneConfig, input.boundary)

  // Clip bar zone to fit within boundary
  const clippedBar = clipRectangleToPolygon(barZone, input.boundary)
  if (clippedBar) {
    barZone = clippedBar
  } else {
    errors.push('Bar zone cannot be placed inside boundary - polygon too small or irregular')
    console.error('Bar zone placement failed:', barZone)
  }
  
  // Validate bar zone is fully inside boundary
  if (!isFullyInsidePolygon(barZone, input.boundary)) {
    errors.push('Bar zone extends outside boundary')
    console.warn('Bar zone validation failed:', barZone)
  }

  // Generate kitchen zone with boundary constraint
  let kitchenZone = generateKitchenZone(barZone, zoneConfig, input.boundary)

  // Clip kitchen zone to fit within boundary
  const clippedKitchen = clipRectangleToPolygon(kitchenZone, input.boundary)
  if (clippedKitchen) {
    kitchenZone = clippedKitchen
  } else {
    errors.push('Kitchen zone cannot be placed inside boundary - polygon too small or irregular')
    console.error('Kitchen zone placement failed:', kitchenZone)
  }

  // Validate kitchen zone is fully inside boundary
  if (!isFullyInsidePolygon(kitchenZone, input.boundary)) {
    errors.push('Kitchen zone extends outside boundary')
    console.warn('Kitchen zone validation failed:', kitchenZone)
  }

  // Step 3: Place equipment
  const placementConfig: PlacementConfig = {
    corridorWidth: 1200,
    spacing: 100,
    ...input.config?.placement,
  }

  // Determine corridor facing based on wall orientation
  const wallAngle = Math.atan2(
    longestWall.end.y - longestWall.start.y,
    longestWall.end.x - longestWall.start.x
  )

  // For simplicity, assume corridor faces interior (perpendicular to wall)
  const corridorFacing = Math.abs(wallAngle) < Math.PI / 4 ? 'FRONT' : 'LEFT'

  const barEquipment = placeEquipmentInZone(
    input.barEquipment,
    barZone,
    corridorFacing as 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT',
    placementConfig
  )

  const kitchenEquipment = placeEquipmentInZone(
    input.kitchenEquipment,
    kitchenZone,
    corridorFacing as 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT',
    placementConfig
  )

  // Step 4: Validate equipment fits
  const totalBarWidth = barEquipment.reduce((sum, eq) => {
    const rect = eq.rotation === 90 || eq.rotation === 270
      ? { width: eq.depth, height: eq.width }
      : { width: eq.width, height: eq.depth }
    return sum + rect.width
  }, 0)

  if (totalBarWidth > barZone.width) {
    errors.push(`Bar equipment total width (${totalBarWidth}mm) exceeds bar zone width (${barZone.width}mm)`)
  }

  return {
    barZone,
    kitchenZone,
    barEquipment,
    kitchenEquipment,
    errors,
  }
}
