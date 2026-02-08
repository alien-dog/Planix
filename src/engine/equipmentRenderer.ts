/**
 * Equipment rendering utilities
 * Converts normalized geometry to Konva shapes
 */

import type { NormalizedGeometry } from './geometryNormalizer'
import type { PlacedEquipment } from '../types/equipment'

export interface RenderableEquipment {
  equipment: PlacedEquipment
  geometry: NormalizedGeometry
  x: number  // Canvas coordinates
  y: number  // Canvas coordinates
  width: number  // Canvas pixels
  height: number  // Canvas pixels
  rotation: number  // Degrees
}

/**
 * Create renderable equipment from placed equipment and normalized geometry
 */
export function createRenderableEquipment(
  equipment: PlacedEquipment,
  geometry: NormalizedGeometry,
  scale: number  // mm to pixels conversion
): RenderableEquipment {
  const isRotated = equipment.rotation === 90 || equipment.rotation === 270
  const width = (isRotated ? equipment.depth : equipment.width) * scale
  const height = (isRotated ? equipment.width : equipment.depth) * scale

  return {
    equipment,
    geometry,
    x: equipment.x * scale,
    y: equipment.y * scale,
    width,
    height,
    rotation: equipment.rotation,
  }
}

/**
 * Get equipment bounding box in canvas coordinates
 */
export function getEquipmentBounds(renderable: RenderableEquipment): {
  x: number
  y: number
  width: number
  height: number
} {
  return {
    x: renderable.x,
    y: renderable.y,
    width: renderable.width,
    height: renderable.height,
  }
}
