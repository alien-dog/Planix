/**
 * Collision detection utilities
 */

import type { Rectangle, Point } from '../types/geometry'
import type { PlacedEquipment } from '../types/equipment'

/**
 * Check if two rectangles overlap
 */
export function rectanglesOverlap(rect1: Rectangle, rect2: Rectangle): boolean {
  return !(
    rect1.x + rect1.width <= rect2.x ||
    rect2.x + rect2.width <= rect1.x ||
    rect1.y + rect1.height <= rect2.y ||
    rect2.y + rect2.height <= rect1.y
  )
}

/**
 * Check if a point is inside a rectangle
 */
export function pointInRectangle(point: Point, rect: Rectangle): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

/**
 * Check if a rectangle is completely inside another rectangle
 */
export function rectangleInRectangle(inner: Rectangle, outer: Rectangle): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/**
 * Check if equipment overlaps with any other equipment
 */
export function equipmentOverlaps(
  equipment: PlacedEquipment,
  others: PlacedEquipment[]
): boolean {
  const rect1: Rectangle = {
    x: equipment.x,
    y: equipment.y,
    width: equipment.rotation === 90 || equipment.rotation === 270 ? equipment.depth : equipment.width,
    height: equipment.rotation === 90 || equipment.rotation === 270 ? equipment.width : equipment.depth,
  }

  for (const other of others) {
    if (other.id === equipment.id) continue

    const rect2: Rectangle = {
      x: other.x,
      y: other.y,
      width: other.rotation === 90 || other.rotation === 270 ? other.depth : other.width,
      height: other.rotation === 90 || other.rotation === 270 ? other.width : other.depth,
    }

    if (rectanglesOverlap(rect1, rect2)) {
      return true
    }
  }

  return false
}

/**
 * Get equipment bounding rectangle
 */
export function getEquipmentRect(equipment: PlacedEquipment): Rectangle {
  const isRotated = equipment.rotation === 90 || equipment.rotation === 270
  return {
    x: equipment.x,
    y: equipment.y,
    width: isRotated ? equipment.depth : equipment.width,
    height: isRotated ? equipment.width : equipment.depth,
  }
}
