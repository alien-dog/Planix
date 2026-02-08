/**
 * Polygon constraint checking and clipping utilities
 * Ensures all layout elements are fully contained within site polygon
 */

import type { Point, Rectangle } from '../types/geometry'

/**
 * Check if a point is inside a polygon using ray casting algorithm
 */
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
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
 * Check if a rectangle is FULLY inside a polygon
 * All four corners must be inside, and rectangle must not cross edges
 */
export function isFullyInsidePolygon(rect: Rectangle, polygon: Point[]): boolean {
  // Check all four corners
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ]

  // All corners must be inside
  for (const corner of corners) {
    if (!pointInPolygon(corner, polygon)) {
      return false
    }
  }

  // Check if rectangle edges intersect polygon edges
  // This ensures rectangle doesn't cross polygon boundary
  const rectEdges = [
    { start: corners[0], end: corners[1] }, // Top
    { start: corners[1], end: corners[2] }, // Right
    { start: corners[2], end: corners[3] }, // Bottom
    { start: corners[3], end: corners[0] }, // Left
  ]

  // Check each rectangle edge against each polygon edge
  for (const rectEdge of rectEdges) {
    for (let i = 0; i < polygon.length; i++) {
      const polyStart = polygon[i]
      const polyEnd = polygon[(i + 1) % polygon.length]

      // Skip if rectangle edge is inside polygon (both endpoints inside)
      if (pointInPolygon(rectEdge.start, polygon) && pointInPolygon(rectEdge.end, polygon)) {
        continue
      }

      // Check for intersection
      if (segmentsIntersect(rectEdge.start, rectEdge.end, polyStart, polyEnd)) {
        return false
      }
    }
  }

  return true
}

/**
 * Check if two line segments intersect
 */
function segmentsIntersect(
  p1: Point,
  p2: Point,
  p3: Point,
  p4: Point
): boolean {
  const ccw = (a: Point, b: Point, c: Point): number => {
    return (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x)
  }

  return (
    ccw(p1, p3, p4) !== ccw(p2, p3, p4) &&
    ccw(p1, p2, p3) !== ccw(p1, p2, p4)
  )
}

/**
 * Clip a rectangle to fit inside a polygon
 * Returns a new rectangle that is fully inside the polygon
 */
export function clipRectangleToPolygon(rect: Rectangle, polygon: Point[]): Rectangle | null {
  // If already inside, return as-is
  if (isFullyInsidePolygon(rect, polygon)) {
    return { ...rect }
  }

  // Get polygon bounding box
  const polyMinX = Math.min(...polygon.map(p => p.x))
  const polyMaxX = Math.max(...polygon.map(p => p.x))
  const polyMinY = Math.min(...polygon.map(p => p.y))
  const polyMaxY = Math.max(...polygon.map(p => p.y))

  // First, constrain to polygon bounding box
  let clipped: Rectangle = { ...rect }

  if (clipped.x < polyMinX) {
    const diff = polyMinX - clipped.x
    clipped.x = polyMinX
    clipped.width = Math.max(0, clipped.width - diff)
  }
  if (clipped.y < polyMinY) {
    const diff = polyMinY - clipped.y
    clipped.y = polyMinY
    clipped.height = Math.max(0, clipped.height - diff)
  }
  if (clipped.x + clipped.width > polyMaxX) {
    clipped.width = Math.max(0, polyMaxX - clipped.x)
  }
  if (clipped.y + clipped.height > polyMaxY) {
    clipped.height = Math.max(0, polyMaxY - clipped.y)
  }

  // Try to shrink rectangle to fit inside polygon
  const maxIterations = 20
  let iteration = 0

  while (!isFullyInsidePolygon(clipped, polygon) && iteration < maxIterations && clipped.width > 50 && clipped.height > 50) {
    const shrinkFactor = 0.95
    const centerX = clipped.x + clipped.width / 2
    const centerY = clipped.y + clipped.height / 2

    clipped.width *= shrinkFactor
    clipped.height *= shrinkFactor
    clipped.x = centerX - clipped.width / 2
    clipped.y = centerY - clipped.height / 2

    iteration++
  }

  // If still not inside, try moving it
  if (!isFullyInsidePolygon(clipped, polygon)) {
    // Try moving rectangle to find a valid position
    const stepSize = Math.min(clipped.width, clipped.height) * 0.1
    const directions = [
      { dx: -stepSize, dy: 0 },
      { dx: stepSize, dy: 0 },
      { dx: 0, dy: -stepSize },
      { dx: 0, dy: stepSize },
    ]

    for (const dir of directions) {
      const moved = {
        x: clipped.x + dir.dx,
        y: clipped.y + dir.dy,
        width: clipped.width,
        height: clipped.height,
      }

      if (isFullyInsidePolygon(moved, polygon)) {
        return moved
      }
    }
  }

  // Final check
  if (isFullyInsidePolygon(clipped, polygon)) {
    return clipped
  }

  return null
}

/**
 * Get the intersection region between a rectangle and a polygon
 * Returns a list of points representing the intersection polygon
 */
export function getRectanglePolygonIntersection(
  rect: Rectangle,
  polygon: Point[]
): Point[] {
  // For MVP, return rectangle corners that are inside polygon
  // In production, use proper polygon clipping algorithm (Sutherland-Hodgman)
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ]

  const insideCorners = corners.filter(corner => pointInPolygon(corner, polygon))

  // If all corners inside, return rectangle as-is
  if (insideCorners.length === 4) {
    return corners
  }

  // If some corners inside, create a simplified intersection
  // This is a simplified approach - for production, use proper clipping
  if (insideCorners.length >= 3) {
    return insideCorners
  }

  // If too few corners inside, return empty
  return []
}

/**
 * Calculate scale from pixel coordinates to millimeters
 * Given one wall length in pixels and its real-world length in mm
 */
export function calculateScale(
  pixelLength: number,
  realLengthMm: number
): number {
  if (pixelLength <= 0) {
    throw new Error('Pixel length must be positive')
  }
  return realLengthMm / pixelLength
}

/**
 * Convert polygon from pixel coordinates to millimeters
 */
export function convertPolygonToMillimeters(
  polygon: Point[],
  scale: number
): Point[] {
  return polygon.map(point => ({
    x: point.x * scale,
    y: point.y * scale,
  }))
}
