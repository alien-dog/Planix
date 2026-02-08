/**
 * Geometry normalization module
 * Normalizes extracted geometry to standard coordinate system
 */

import type { EquipmentGeometry, SVGPathGeometry, ImageTextureGeometry } from '../types/equipment'

export interface NormalizedGeometry {
  type: 'SVG_PATH' | 'IMAGE_TEXTURE'
  data: string
  viewBox?: { x: number; y: number; width: number; height: number }
  scale: number  // Scale factor to convert from normalized to real dimensions
  aspectRatio: number
}

/**
 * Normalize geometry to (0,0) origin with proper scaling
 */
export function normalizeGeometry(
  geometry: EquipmentGeometry,
  realWidth: number,  // mm
  realDepth: number   // mm
): NormalizedGeometry {
  if (geometry.type === 'SVG_PATH') {
    return normalizeSVGPath(geometry, realWidth, realDepth)
  } else {
    return normalizeImageTexture(geometry, realWidth, realDepth)
  }
}

/**
 * Normalize SVG path geometry
 */
function normalizeSVGPath(
  geometry: SVGPathGeometry,
  realWidth: number,
  realDepth: number
): NormalizedGeometry {
  const { viewBox, path } = geometry

  // Calculate scale to fit real dimensions
  const geometryWidth = viewBox.width
  const geometryHeight = viewBox.height
  const aspectRatio = geometryWidth / geometryHeight

  // Determine which dimension to scale by
  const realAspectRatio = realWidth / realDepth
  let scale: number

  if (aspectRatio > realAspectRatio) {
    // Geometry is wider, scale by width
    scale = realWidth / geometryWidth
  } else {
    // Geometry is taller, scale by depth
    scale = realDepth / geometryHeight
  }

  // Create normalized path (translate to origin)
  const normalizedPath = translatePathToOrigin(path, viewBox.x, viewBox.y)

  return {
    type: 'SVG_PATH',
    data: normalizedPath,
    viewBox: {
      x: 0,
      y: 0,
      width: geometryWidth,
      height: geometryHeight,
    },
    scale,
    aspectRatio,
  }
}

/**
 * Normalize image texture geometry
 */
function normalizeImageTexture(
  geometry: ImageTextureGeometry,
  realWidth: number,
  realDepth: number
): NormalizedGeometry {
  const aspectRatio = geometry.originalWidth / geometry.originalHeight
  const realAspectRatio = realWidth / realDepth

  let scale: number
  if (aspectRatio > realAspectRatio) {
    scale = realWidth / geometry.originalWidth
  } else {
    scale = realDepth / geometry.originalHeight
  }

  return {
    type: 'IMAGE_TEXTURE',
    data: geometry.imageUrl,
    scale,
    aspectRatio,
  }
}

/**
 * Translate SVG path to origin (0,0)
 */
function translatePathToOrigin(
  path: string,
  offsetX: number,
  offsetY: number
): string {
  // Simple translation: add offset to all coordinates
  // This is a simplified approach - for production, use proper SVG path parser
  return path
    .replace(/([MLC])\s+([-\d.]+)\s+([-\d.]+)/g, (match, cmd, x, y) => {
      const newX = parseFloat(x) - offsetX
      const newY = parseFloat(y) - offsetY
      return `${cmd} ${newX} ${newY}`
    })
    .replace(/([mlc])\s+([-\d.]+)\s+([-\d.]+)/g, (match, cmd, x, y) => {
      // Relative coordinates stay the same
      return match
    })
}

/**
 * Apply rotation to normalized geometry
 */
export function rotateGeometry(
  geometry: NormalizedGeometry,
  rotation: 0 | 90 | 180 | 270
): NormalizedGeometry {
  if (rotation === 0) return geometry

  if (geometry.type === 'SVG_PATH') {
    // For SVG paths, we'll apply rotation transform during rendering
    // Just update aspect ratio if needed
    if (rotation === 90 || rotation === 270) {
      return {
        ...geometry,
        aspectRatio: 1 / geometry.aspectRatio,
      }
    }
  } else {
    // For images, update aspect ratio
    if (rotation === 90 || rotation === 270) {
      return {
        ...geometry,
        aspectRatio: 1 / geometry.aspectRatio,
      }
    }
  }

  return geometry
}
