/**
 * Generate bar layout with two rows of equipment and a corridor
 * All dimensions in millimeters
 */

import type { BarLayoutConfig, BarEquipment, PlacedBarEquipment, BarLayoutResult } from '../types/barLayout'

/**
 * Generate bar layout
 * Front row starts from top (y=0), back row starts from bottom (y=barDepth)
 * Corridor width is automatically calculated as remaining space
 */
export function generateBarLayout(
  config: BarLayoutConfig,
  equipment: BarEquipment[]
): BarLayoutResult {
  const errors: string[] = []
  
  // Separate equipment by row
  const frontRowEquipment = equipment.filter(eq => eq.row === 'front')
  const backRowEquipment = equipment.filter(eq => eq.row === 'back')

  // Place front row equipment from top (y=0)
  const frontRow = placeEquipmentInRow(
    frontRowEquipment,
    config.barWidth,
    config.barDepth,  // No depth limit, equipment can use any depth
    0,  // No gap between equipment
    0   // Start from top
  )

  // Calculate front row max depth
  const frontRowMaxDepth = frontRow.length > 0
    ? Math.max(...frontRow.map(eq => {
        const isRotated = eq.rotation === 90 || eq.rotation === 270
        return isRotated ? eq.width : eq.depth
      }))
    : 0

  // Place back row equipment from bottom (y=barDepth), going upward
  const backRow = placeEquipmentInRowFromBottom(
    backRowEquipment,
    config.barWidth,
    config.barDepth,  // No depth limit
    0,  // No gap between equipment
    config.barDepth   // Start from bottom
  )

  // Calculate back row max depth (from bottom)
  const backRowMaxDepth = backRow.length > 0
    ? Math.max(...backRow.map(eq => {
        const isRotated = eq.rotation === 90 || eq.rotation === 270
        const depth = isRotated ? eq.width : eq.depth
        // Calculate how far from bottom this equipment extends
        return config.barDepth - eq.y
      }))
    : 0

  // Calculate corridor: remaining space between front and back rows
  const corridorDepth = config.barDepth - frontRowMaxDepth - backRowMaxDepth
  const corridorY = frontRowMaxDepth

  if (corridorDepth < 0) {
    errors.push(`设备总深度超过吧台深度: 前排${frontRowMaxDepth}mm + 后排${backRowMaxDepth}mm > ${config.barDepth}mm`)
  }

  // Calculate corridor position
  const corridor = {
    x: 0,
    y: corridorY,
    width: config.barWidth,
    depth: Math.max(0, corridorDepth),  // Ensure non-negative
  }

  return {
    barRect: {
      x: 0,
      y: 0,
      width: config.barWidth,
      depth: config.barDepth,
    },
    frontRow,
    backRow,
    corridor,
    errors,
  }
}

/**
 * Place equipment in a single row from top
 * Compact layout: equipment are adjacent with no gaps
 */
function placeEquipmentInRow(
  equipment: BarEquipment[],
  rowWidth: number,
  maxDepth: number,  // Maximum allowed depth (barDepth)
  gap: number,  // Not used - equipment are adjacent
  startY: number
): PlacedBarEquipment[] {
  const placed: PlacedBarEquipment[] = []
  let currentX = 0  // Start from edge, no padding

  for (const eq of equipment) {
    const equipmentWidth = eq.width
    const equipmentDepth = eq.depth

    // Check if we need to rotate (if depth > maxDepth, try rotating)
    let finalWidth = equipmentWidth
    let finalDepth = equipmentDepth
    let rotation: 0 | 90 | 180 | 270 = 0

    if (equipmentDepth > maxDepth && equipmentWidth <= maxDepth) {
      // Rotate 90 degrees
      finalWidth = equipmentDepth
      finalDepth = equipmentWidth
      rotation = 90
    }

    // Check if equipment fits
    if (finalDepth > maxDepth) {
      console.warn(`Equipment ${eq.name} (${finalDepth}mm) is too deep (max: ${maxDepth}mm)`)
      continue
    }

    // Check if equipment fits horizontally
    if (currentX + finalWidth > rowWidth) {
      // No more space in this row
      console.warn(`No more space for equipment ${eq.name}`)
      continue
    }

    // Place equipment - align to top
    placed.push({
      ...eq,
      x: currentX,
      y: startY,  // Align to top
      rotation,
    })

    // Move to next position - equipment are adjacent, no gap
    currentX += finalWidth
  }

  return placed
}

/**
 * Place equipment in a single row from bottom (going upward)
 * Equipment are placed from bottom, y coordinate decreases upward
 */
function placeEquipmentInRowFromBottom(
  equipment: BarEquipment[],
  rowWidth: number,
  maxDepth: number,  // Maximum allowed depth (barDepth)
  gap: number,  // Not used - equipment are adjacent
  startY: number  // Bottom of bar (barDepth)
): PlacedBarEquipment[] {
  const placed: PlacedBarEquipment[] = []
  let currentX = 0  // Start from edge, no padding

  for (const eq of equipment) {
    const equipmentWidth = eq.width
    const equipmentDepth = eq.depth

    // Check if we need to rotate (if depth > maxDepth, try rotating)
    let finalWidth = equipmentWidth
    let finalDepth = equipmentDepth
    let rotation: 0 | 90 | 180 | 270 = 0

    if (equipmentDepth > maxDepth && equipmentWidth <= maxDepth) {
      // Rotate 90 degrees
      finalWidth = equipmentDepth
      finalDepth = equipmentWidth
      rotation = 90
    }

    // Check if equipment fits
    if (finalDepth > maxDepth) {
      console.warn(`Equipment ${eq.name} (${finalDepth}mm) is too deep (max: ${maxDepth}mm)`)
      continue
    }

    // Check if equipment fits horizontally
    if (currentX + finalWidth > rowWidth) {
      // No more space in this row
      console.warn(`No more space for equipment ${eq.name}`)
      continue
    }

    // Place equipment - align to bottom (y decreases upward)
    // y coordinate is the top of the equipment, so it's startY - finalDepth
    placed.push({
      ...eq,
      x: currentX,
      y: startY - finalDepth,  // Place from bottom, going upward
      rotation,
    })

    // Move to next position - equipment are adjacent, no gap
    currentX += finalWidth
  }

  return placed
}
