/**
 * Equipment placement logic
 * Places equipment within zones respecting constraints
 */

import type { Equipment, PlacedEquipment } from '../types/equipment'
import type { Point, Rectangle } from '../types/geometry'
import { equipmentOverlaps, getEquipmentRect, rectangleInRectangle } from './collision'
import { isFullyInsidePolygon } from './polygonConstraints'

export interface PlacementConfig {
  corridorWidth: number  // mm
  spacing: number         // mm between equipment
}

const DEFAULT_CONFIG: PlacementConfig = {
  corridorWidth: 1200,
  spacing: 100,
}

/**
 * Place equipment in a zone
 */
export function placeEquipmentInZone(
  equipment: Equipment[],
  zone: Rectangle,
  corridorFacing: 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT',
  config: PlacementConfig = DEFAULT_CONFIG,
  boundary: Point[] | null = null
): PlacedEquipment[] {
  // Sort by width descending
  const sorted = [...equipment].sort((a, b) => b.width - a.width)

  const placed: PlacedEquipment[] = []
  const availableRect = getAvailableRect(zone, corridorFacing, config.corridorWidth)

  let currentX = availableRect.x
  let currentY = availableRect.y

  for (const item of sorted) {
    // Try placing equipment
    let placedItem: PlacedEquipment | null = null

    // Determine rotation based on corridor facing
    let rotation: 0 | 90 | 180 | 270 = 0
    let width = item.width
    let depth = item.depth

    // Adjust based on corridor facing and equipment constraints
    if (corridorFacing === 'FRONT' || corridorFacing === 'BACK') {
      // Equipment should face front/back
      if (item.corridorFacing === 'LEFT' || item.corridorFacing === 'RIGHT') {
        rotation = 90
        width = item.depth
        depth = item.width
      }
    } else {
      // Equipment should face left/right
      if (item.corridorFacing === 'FRONT' || item.corridorFacing === 'BACK') {
        rotation = 90
        width = item.depth
        depth = item.width
      }
    }

    // Try placing along the wall
    if (corridorFacing === 'FRONT' || corridorFacing === 'BACK') {
      // Place horizontally
      placedItem = {
        ...item,
        x: currentX,
        y: item.mustAgainstWall ? availableRect.y : availableRect.y + config.spacing,
        rotation,
      }

      // Check if fits
      const rect = getEquipmentRect(placedItem)
      if (
        rectangleInRectangle(rect, availableRect) &&
        !equipmentOverlaps(placedItem, placed) &&
        (!boundary || isFullyInsidePolygon(rect, boundary))
      ) {
        currentX += width + config.spacing
        placed.push(placedItem)
        continue
      }
    } else {
      // Place vertically
      placedItem = {
        ...item,
        x: item.mustAgainstWall ? availableRect.x : availableRect.x + config.spacing,
        y: currentY,
        rotation,
      }

      const rect = getEquipmentRect(placedItem)
      if (
        rectangleInRectangle(rect, availableRect) &&
        !equipmentOverlaps(placedItem, placed) &&
        (!boundary || isFullyInsidePolygon(rect, boundary))
      ) {
        currentY += depth + config.spacing
        placed.push(placedItem)
        continue
      }
    }

    // If couldn't place, try rotating if allowed
    if (item.canRotate && !placedItem) {
      rotation = (rotation === 0 ? 90 : 0) as 0 | 90
      width = rotation === 90 ? item.depth : item.width
      depth = rotation === 90 ? item.width : item.depth

      if (corridorFacing === 'FRONT' || corridorFacing === 'BACK') {
        placedItem = {
          ...item,
          x: currentX,
          y: item.mustAgainstWall ? availableRect.y : availableRect.y + config.spacing,
          rotation,
        }
      } else {
        placedItem = {
          ...item,
          x: item.mustAgainstWall ? availableRect.x : availableRect.x + config.spacing,
          y: currentY,
          rotation,
        }
      }

      const rect = getEquipmentRect(placedItem)
      if (
        rectangleInRectangle(rect, availableRect) &&
        !equipmentOverlaps(placedItem, placed) &&
        (!boundary || isFullyInsidePolygon(rect, boundary))
      ) {
        if (corridorFacing === 'FRONT' || corridorFacing === 'BACK') {
          currentX += width + config.spacing
        } else {
          currentY += depth + config.spacing
        }
        placed.push(placedItem)
        continue
      }
    }

    // If still couldn't place, skip this equipment
    console.warn(`Could not place equipment: ${item.name}`)
  }

  return placed
}

/**
 * Get available rectangle (zone minus corridor)
 */
function getAvailableRect(
  zone: Rectangle,
  corridorFacing: 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT',
  corridorWidth: number
): Rectangle {
  switch (corridorFacing) {
    case 'FRONT':
      return {
        x: zone.x,
        y: zone.y + corridorWidth,
        width: zone.width,
        height: zone.height - corridorWidth,
      }
    case 'BACK':
      return {
        x: zone.x,
        y: zone.y,
        width: zone.width,
        height: zone.height - corridorWidth,
      }
    case 'LEFT':
      return {
        x: zone.x + corridorWidth,
        y: zone.y,
        width: zone.width - corridorWidth,
        height: zone.height,
      }
    case 'RIGHT':
      return {
        x: zone.x,
        y: zone.y,
        width: zone.width - corridorWidth,
        height: zone.height,
      }
    default:
      return zone
  }
}
