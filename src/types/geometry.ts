/**
 * Geometry types
 */

export interface Point {
  x: number
  y: number
}

export interface Rectangle {
  x: number      // mm
  y: number      // mm
  width: number  // mm
  height: number // mm
}

export interface WallSegment {
  start: Point
  end: Point
  length: number
}
