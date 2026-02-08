/**
 * Rectangular layout engine
 * All calculations in millimeters
 */

import type {
  SiteConfig,
  ZoneConfig,
  Equipment,
  PlacedEquipment,
  Rectangle,
  LayoutResult,
  DoorWall,
  ZoneType,
} from '../types/layout'

/**
 * Generate layout for rectangular site
 */
export function generateRectangularLayout(
  site: SiteConfig,
  zoneConfig: ZoneConfig,
  barEquipment: Equipment[],
  kitchenEquipment: Equipment[]
): LayoutResult {
  const errors: string[] = []

  // Step 1: Generate bar zone along door wall
  const barZone = generateBarZone(site, zoneConfig)
  
  // Step 2: Generate kitchen zone behind bar
  const kitchenZone = generateKitchenZone(site, zoneConfig, barZone)
  
  // Step 3: Generate corridor in bar zone
  const corridor = generateCorridor(barZone, site.doorWall, zoneConfig.corridorWidth)
  
  // Step 4: Place bar equipment in two rows
  const barEquipmentPlaced = placeBarEquipment(
    barEquipment,
    barZone,
    corridor,
    site.doorWall,
    zoneConfig
  )
  
  // Step 5: Place kitchen equipment
  const kitchenEquipmentPlaced = placeKitchenEquipment(
    kitchenEquipment,
    kitchenZone,
    site.doorWall,
    zoneConfig
  )

  return {
    barZone,
    kitchenZone,
    corridor,
    barEquipment: barEquipmentPlaced,
    kitchenEquipment: kitchenEquipmentPlaced,
    errors,
  }
}

/**
 * Generate bar zone along door wall
 */
function generateBarZone(site: SiteConfig, config: ZoneConfig): Rectangle {
  const { width, depth, doorWall } = site
  const { barDepth } = config

  switch (doorWall) {
    case 'top':
      // Bar along top wall, facing inward (down)
      return {
        x: 0,
        y: 0,
        width: width,
        depth: barDepth,
      }
    case 'bottom':
      // Bar along bottom wall, facing inward (up)
      return {
        x: 0,
        y: depth - barDepth,
        width: width,
        depth: barDepth,
      }
    case 'left':
      // Bar along left wall, facing inward (right)
      return {
        x: 0,
        y: 0,
        width: barDepth,
        depth: depth,
      }
    case 'right':
      // Bar along right wall, facing inward (left)
      return {
        x: width - barDepth,
        y: 0,
        width: barDepth,
        depth: depth,
      }
  }
}

/**
 * Generate kitchen zone behind bar
 */
function generateKitchenZone(
  site: SiteConfig,
  config: ZoneConfig,
  barZone: Rectangle
): Rectangle {
  const { doorWall } = site
  const { kitchenDepth } = config

  switch (doorWall) {
    case 'top':
      // Kitchen behind bar (below bar)
      return {
        x: barZone.x,
        y: barZone.y + barZone.depth,
        width: barZone.width,
        depth: kitchenDepth,
      }
    case 'bottom':
      // Kitchen behind bar (above bar)
      return {
        x: barZone.x,
        y: barZone.y - kitchenDepth,
        width: barZone.width,
        depth: kitchenDepth,
      }
    case 'left':
      // Kitchen behind bar (right of bar)
      return {
        x: barZone.x + barZone.width,
        y: barZone.y,
        width: kitchenDepth,
        depth: barZone.depth,
      }
    case 'right':
      // Kitchen behind bar (left of bar)
      return {
        x: barZone.x - kitchenDepth,
        y: barZone.y,
        width: kitchenDepth,
        depth: barZone.depth,
      }
  }
}

/**
 * Generate corridor in bar zone
 */
function generateCorridor(
  barZone: Rectangle,
  doorWall: DoorWall,
  corridorWidth: number
): Rectangle {
  switch (doorWall) {
    case 'top':
      // Corridor at front (top) of bar
      return {
        x: barZone.x,
        y: barZone.y,
        width: barZone.width,
        depth: corridorWidth,
      }
    case 'bottom':
      // Corridor at front (bottom) of bar
      return {
        x: barZone.x,
        y: barZone.y + barZone.depth - corridorWidth,
        width: barZone.width,
        depth: corridorWidth,
      }
    case 'left':
      // Corridor at front (left) of bar
      return {
        x: barZone.x,
        y: barZone.y,
        width: corridorWidth,
        depth: barZone.depth,
      }
    case 'right':
      // Corridor at front (right) of bar
      return {
        x: barZone.x + barZone.width - corridorWidth,
        y: barZone.y,
        width: corridorWidth,
        depth: barZone.depth,
      }
  }
}

/**
 * Place bar equipment in two rows separated by corridor
 */
function placeBarEquipment(
  equipment: Equipment[],
  barZone: Rectangle,
  corridor: Rectangle,
  doorWall: DoorWall,
  config: ZoneConfig
): PlacedEquipment[] {
  // Filter bar equipment
  const barItems = equipment.filter(eq => eq.zoneType === 'BAR')
  
  // Sort by width descending
  const sorted = [...barItems].sort((a, b) => b.width - a.width)

  const placed: PlacedEquipment[] = []
  
  // Determine row areas based on door wall
  const { frontRow, backRow } = getBarRowAreas(barZone, corridor, doorWall)

  // Place in front row (closer to corridor)
  let frontX = frontRow.x
  const placedIds = new Set<string>()
  
  for (const item of sorted) {
    const placedItem = tryPlaceEquipment(
      item,
      frontRow,
      frontX,
      frontRow.y,
      doorWall,
      config.equipmentGap,
      placed
    )
    
    if (placedItem) {
      placed.push(placedItem)
      placedIds.add(item.id)
      frontX = placedItem.x + (placedItem.rotation === 90 || placedItem.rotation === 270 
        ? placedItem.depth 
        : placedItem.width) + config.equipmentGap
    }
  }

  // Place in back row (farther from corridor)
  let backX = backRow.x
  for (const item of sorted) {
    // Skip if already placed in front row
    if (placedIds.has(item.id)) continue
    
    const placedItem = tryPlaceEquipment(
      item,
      backRow,
      backX,
      backRow.y,
      doorWall,
      config.equipmentGap,
      placed
    )
    
    if (placedItem) {
      placed.push(placedItem)
      backX = placedItem.x + (placedItem.rotation === 90 || placedItem.rotation === 270 
        ? placedItem.depth 
        : placedItem.width) + config.equipmentGap
    }
  }

  return placed
}

/**
 * Get front and back row areas in bar zone
 */
function getBarRowAreas(
  barZone: Rectangle,
  corridor: Rectangle,
  doorWall: DoorWall
): { frontRow: Rectangle; backRow: Rectangle } {
  switch (doorWall) {
    case 'top':
      // Front row: below corridor, back row: below front row
      const frontRowDepth = (barZone.depth - corridor.depth) / 2
      return {
        frontRow: {
          x: barZone.x,
          y: corridor.y + corridor.depth,
          width: barZone.width,
          depth: frontRowDepth,
        },
        backRow: {
          x: barZone.x,
          y: corridor.y + corridor.depth + frontRowDepth,
          width: barZone.width,
          depth: frontRowDepth,
        },
      }
    case 'bottom':
      // Front row: above corridor, back row: above front row
      const frontRowDepth2 = (barZone.depth - corridor.depth) / 2
      return {
        frontRow: {
          x: barZone.x,
          y: corridor.y - frontRowDepth2,
          width: barZone.width,
          depth: frontRowDepth2,
        },
        backRow: {
          x: barZone.x,
          y: corridor.y - frontRowDepth2 - frontRowDepth2,
          width: barZone.width,
          depth: frontRowDepth2,
        },
      }
    case 'left':
      // Front row: right of corridor, back row: right of front row
      const frontRowWidth = (barZone.width - corridor.width) / 2
      return {
        frontRow: {
          x: corridor.x + corridor.width,
          y: barZone.y,
          width: frontRowWidth,
          depth: barZone.depth,
        },
        backRow: {
          x: corridor.x + corridor.width + frontRowWidth,
          y: barZone.y,
          width: frontRowWidth,
          depth: barZone.depth,
        },
      }
    case 'right':
      // Front row: left of corridor, back row: left of front row
      const frontRowWidth2 = (barZone.width - corridor.width) / 2
      return {
        frontRow: {
          x: corridor.x - frontRowWidth2,
          y: barZone.y,
          width: frontRowWidth2,
          depth: barZone.depth,
        },
        backRow: {
          x: corridor.x - frontRowWidth2 - frontRowWidth2,
          y: barZone.y,
          width: frontRowWidth2,
          depth: barZone.depth,
        },
      }
  }
}

/**
 * Place kitchen equipment
 */
function placeKitchenEquipment(
  equipment: Equipment[],
  kitchenZone: Rectangle,
  doorWall: DoorWall,
  config: ZoneConfig
): PlacedEquipment[] {
  // Filter kitchen equipment
  const kitchenItems = equipment.filter(eq => eq.zoneType === 'KITCHEN')
  
  // Sort by width descending
  const sorted = [...kitchenItems].sort((a, b) => b.width - a.width)

  const placed: PlacedEquipment[] = []
  
  // Place sequentially along X axis
  let currentX = kitchenZone.x
  for (const item of sorted) {
    const placedItem = tryPlaceEquipment(
      item,
      kitchenZone,
      currentX,
      kitchenZone.y,
      doorWall,
      config.equipmentGap,
      placed
    )
    
    if (placedItem) {
      placed.push(placedItem)
      currentX = placedItem.x + (placedItem.rotation === 90 || placedItem.rotation === 270 
        ? placedItem.depth 
        : placedItem.width) + config.equipmentGap
    }
  }

  return placed
}

/**
 * Try to place equipment at given position
 */
function tryPlaceEquipment(
  item: Equipment,
  zone: Rectangle,
  x: number,
  y: number,
  doorWall: DoorWall,
  gap: number,
  existing: PlacedEquipment[]
): PlacedEquipment | null {
  // Determine rotation and dimensions
  let rotation: 0 | 90 | 180 | 270 = 0
  let width = item.width
  let depth = item.depth

  // Check if rotation needed based on corridor facing
  const needsRotation = shouldRotate(item, doorWall)
  if (needsRotation && item.allowRotation) {
    rotation = 90
    width = item.depth
    depth = item.width
  }

  // Adjust position based on mustAgainstWall
  let finalX = x
  let finalY = y

  if (item.mustAgainstWall) {
    switch (doorWall) {
      case 'top':
        finalY = zone.y
        break
      case 'bottom':
        finalY = zone.y + zone.depth - depth
        break
      case 'left':
        finalX = zone.x
        break
      case 'right':
        finalX = zone.x + zone.width - width
        break
    }
  } else {
    finalX += gap
    finalY += gap
  }

  // Create placed equipment
  const placed: PlacedEquipment = {
    ...item,
    x: finalX,
    y: finalY,
    rotation,
  }

  // Check if fits in zone
  if (!isInZone(placed, zone)) {
    return null
  }

  // Check if overlaps with existing equipment
  if (overlapsWithExisting(placed, existing)) {
    return null
  }

  return placed
}

/**
 * Check if equipment should be rotated
 */
function shouldRotate(item: Equipment, doorWall: DoorWall): boolean {
  // For horizontal walls (top/bottom), if facing front/back, may need rotation
  // For vertical walls (left/right), if facing front/back, may need rotation
  // This is simplified - adjust based on actual requirements
  return false
}

/**
 * Check if equipment is within zone
 */
function isInZone(placed: PlacedEquipment, zone: Rectangle): boolean {
  const width = placed.rotation === 90 || placed.rotation === 270 
    ? placed.depth 
    : placed.width
  const depth = placed.rotation === 90 || placed.rotation === 270 
    ? placed.width 
    : placed.depth

  return (
    placed.x >= zone.x &&
    placed.y >= zone.y &&
    placed.x + width <= zone.x + zone.width &&
    placed.y + depth <= zone.y + zone.depth
  )
}

/**
 * Check if equipment overlaps with existing equipment
 */
function overlapsWithExisting(
  placed: PlacedEquipment,
  existing: PlacedEquipment[]
): boolean {
  const width = placed.rotation === 90 || placed.rotation === 270 
    ? placed.depth 
    : placed.width
  const depth = placed.rotation === 90 || placed.rotation === 270 
    ? placed.width 
    : placed.depth

  for (const existingItem of existing) {
    const existingWidth = existingItem.rotation === 90 || existingItem.rotation === 270 
      ? existingItem.depth 
      : existingItem.width
    const existingDepth = existingItem.rotation === 90 || existingItem.rotation === 270 
      ? existingItem.width 
      : existingItem.depth

    if (
      placed.x < existingItem.x + existingWidth &&
      placed.x + width > existingItem.x &&
      placed.y < existingItem.y + existingDepth &&
      placed.y + depth > existingItem.y
    ) {
      return true
    }
  }

  return false
}
