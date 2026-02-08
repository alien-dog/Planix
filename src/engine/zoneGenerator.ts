/**
 * Zone generation logic
 * Generates Bar and Kitchen zones based on boundary polygon
 */

import type { Point, Rectangle, WallSegment } from '../types/geometry'
import { isFullyInsidePolygon, clipRectangleToPolygon } from './polygonConstraints'

export interface ZoneConfig {
  barDepth: number        // mm, default 1200
  barCorridorWidth: number // mm, default 1200
  kitchenDepth: number    // mm, default 1800
  kitchenCorridorWidth: number // mm, default 1000
}

const DEFAULT_CONFIG: ZoneConfig = {
  barDepth: 1200,
  barCorridorWidth: 1200,
  kitchenDepth: 1800,
  kitchenCorridorWidth: 1000,
}

/**
 * Extract wall segments from boundary polygon
 */
export function extractWallSegments(boundary: Point[]): WallSegment[] {
  const segments: WallSegment[] = []

  for (let i = 0; i < boundary.length; i++) {
    const start = boundary[i]
    const end = boundary[(i + 1) % boundary.length]

    const length = Math.sqrt(
      Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
    )

    segments.push({
      start,
      end,
      length,
    })
  }

  return segments
}

/**
 * Find the longest straight wall segment
 */
export function findLongestWall(segments: WallSegment[]): WallSegment {
  let longest = segments[0]

  for (const segment of segments) {
    if (segment.length > longest.length) {
      longest = segment
    }
  }

  return longest
}

/**
 * Calculate perpendicular direction (inward)
 */
function getPerpendicularDirection(
  wall: WallSegment,
  inward: boolean = true
): Point {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.sqrt(dx * dx + dy * dy)

  // Normalize
  const nx = dx / length
  const ny = dy / length

  // Perpendicular (rotate 90 degrees)
  const perpX = -ny
  const perpY = nx

  // Flip if needed for inward direction
  const sign = inward ? 1 : -1

  return {
    x: perpX * sign,
    y: perpY * sign,
  }
}

/**
 * Generate Bar zone along a wall
 */
export function generateBarZone(
  wall: WallSegment,
  config: ZoneConfig = DEFAULT_CONFIG,
  boundary: Point[] | null = null
): Rectangle {
  console.log('generateBarZone called with:', {
    wall: { start: wall.start, end: wall.end, length: wall.length },
    config,
    hasBoundary: !!boundary,
  })

  const perp = getPerpendicularDirection(wall, true)
  console.log('Perpendicular direction:', perp)

  // Bar center offset from wall
  const offset = config.barDepth / 2

  // Wall midpoint
  const wallMidX = (wall.start.x + wall.end.x) / 2
  const wallMidY = (wall.start.y + wall.end.y) / 2

  // Bar center
  const barCenterX = wallMidX + perp.x * offset
  const barCenterY = wallMidY + perp.y * offset
  
  console.log('Bar center:', { barCenterX, barCenterY, offset })

  // Wall angle
  const wallAngle = Math.atan2(
    wall.end.y - wall.start.y,
    wall.end.x - wall.start.x
  )

  // Bar dimensions (along wall)
  const barLength = wall.length
  const barDepth = config.barDepth

  // Calculate bar rectangle corners
  const halfLength = barLength / 2
  const halfDepth = barDepth / 2

  const cos = Math.cos(wallAngle)
  const sin = Math.sin(wallAngle)

  // Corners relative to center
  const corners = [
    { x: -halfLength * cos - halfDepth * sin, y: -halfLength * sin + halfDepth * cos },
    { x: halfLength * cos - halfDepth * sin, y: halfLength * sin + halfDepth * cos },
    { x: halfLength * cos + halfDepth * sin, y: halfLength * sin - halfDepth * cos },
    { x: -halfLength * cos + halfDepth * sin, y: -halfLength * sin - halfDepth * cos },
  ]

  // Find bounding box
  const xs = corners.map(c => barCenterX + c.x)
  const ys = corners.map(c => barCenterY + c.y)

  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)

  let barZone: Rectangle = {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  }
  
  console.log('Generated bar zone (before constraint):', barZone)
  
  // Clip bar zone to fit within boundary if provided
  if (boundary) {
    const clipped = clipRectangleToPolygon(barZone, boundary)
    if (clipped) {
      barZone = clipped
      console.log('Bar zone clipped to boundary:', barZone)
    } else {
      console.warn('Failed to clip bar zone to boundary, will be validated later')
    }
  }
  
  return barZone
}

/**
 * Generate Kitchen zone adjacent to Bar
 */
export function generateKitchenZone(
  barZone: Rectangle,
  config: ZoneConfig = DEFAULT_CONFIG,
  boundary: Point[] | null = null
): Rectangle {
  console.log('generateKitchenZone called with:', { barZone, config, hasBoundary: !!boundary })
  
  // Kitchen placed behind bar (opposite to corridor side)
  // For simplicity, place on the side with more space

  // Try placing behind bar (assuming bar faces front)
  let kitchen: Rectangle = {
    x: barZone.x,
    y: barZone.y + barZone.height, // Behind bar
    width: barZone.width,
    height: config.kitchenDepth,
  }

  // Clip to boundary if provided
  if (boundary) {
    const clipped = clipRectangleToPolygon(kitchen, boundary)
    if (clipped) {
      kitchen = clipped
      console.log('Kitchen zone clipped to boundary:', kitchen)
    } else {
      console.warn('Failed to clip kitchen zone to boundary, will be validated later')
    }
  }

  console.log('Generated kitchen zone:', kitchen)
  return kitchen
}

/**
 * Check if a rectangle is inside boundary polygon
 * @deprecated Use isFullyInsidePolygon from polygonConstraints instead
 */
export function rectangleInPolygon(rect: Rectangle, boundary: Point[]): boolean {
  return isFullyInsidePolygon(rect, boundary)
}

/**
 * Point in polygon test (ray casting algorithm)
 */
function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi

    if (intersect) inside = !inside
  }

  return inside
}

/**
 * Constrain a rectangle to fit within a polygon boundary
 * Shrinks the rectangle if necessary to keep it inside
 * @deprecated Use clipRectangleToPolygon from polygonConstraints instead
 */
export function constrainRectangleToPolygon(rect: Rectangle, boundary: Point[]): Rectangle {
  const clipped = clipRectangleToPolygon(rect, boundary)
  if (clipped) {
    return clipped
  }
  // If clipping failed, return original (will be caught by validation)
  console.warn('Failed to clip rectangle to polygon:', rect)
  return rect
}
