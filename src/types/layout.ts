/**
 * Simplified layout types for rectangular site
 * All dimensions in millimeters
 */

export type DoorWall = 'top' | 'bottom' | 'left' | 'right'
export type ZoneType = 'BAR' | 'KITCHEN'
export type CorridorFacing = 'front' | 'back'

export interface SiteConfig {
  width: number      // mm
  depth: number     // mm
  doorWall: DoorWall
}

export interface ZoneConfig {
  barDepth: number        // mm
  kitchenDepth: number    // mm
  corridorWidth: number   // mm
  equipmentGap: number    // mm
}

export interface Equipment {
  id: string
  name: string
  imageUrl?: string      // Uploaded image URL
  width: number         // mm
  depth: number         // mm
  zoneType: ZoneType
  mustAgainstWall: boolean
  facingCorridor: CorridorFacing
  allowRotation: boolean
}

export interface PlacedEquipment extends Equipment {
  x: number              // mm, top-left corner
  y: number              // mm, top-left corner
  rotation: 0 | 90 | 180 | 270
}

export interface Rectangle {
  x: number              // mm
  y: number              // mm
  width: number          // mm
  depth: number          // mm
}

export interface LayoutResult {
  barZone: Rectangle
  kitchenZone: Rectangle
  corridor: Rectangle
  barEquipment: PlacedEquipment[]
  kitchenEquipment: PlacedEquipment[]
  errors: string[]
}
