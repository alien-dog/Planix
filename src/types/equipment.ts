/**
 * Equipment types and schemas
 */

export type Zone = "BAR" | "KITCHEN"

export type CorridorFacing = "FRONT" | "BACK" | "LEFT" | "RIGHT" | "ANY"

/**
 * Equipment geometry - extracted from PDF
 */
export interface SVGPathGeometry {
  type: "SVG_PATH"
  path: string  // SVG path data
  viewBox: {
    x: number
    y: number
    width: number
    height: number
  }
}

export interface ImageTextureGeometry {
  type: "IMAGE_TEXTURE"
  imageUrl: string  // Data URL or blob URL
  originalWidth: number
  originalHeight: number
}

export type EquipmentGeometry = SVGPathGeometry | ImageTextureGeometry

export interface Equipment {
  id: string
  name: string
  width: number      // mm
  depth: number      // mm
  zone: Zone
  corridorFacing: CorridorFacing
  mustAgainstWall: boolean
  canRotate: boolean
  geometry?: EquipmentGeometry  // Optional: extracted from PDF
  boundingBox: {
    width: number  // mm
    depth: number  // mm
  }
}

export interface PlacedEquipment extends Equipment {
  x: number         // mm from origin
  y: number         // mm from origin
  rotation: 0 | 90 | 180 | 270  // degrees
}

export interface EquipmentLibrary {
  bar: Equipment[]
  kitchen: Equipment[]
}
