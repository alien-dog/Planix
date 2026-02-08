/**
 * Canvas component for rendering rectangular layout
 * All rendering in millimeters, scaled to canvas
 */

import React, { useRef, useEffect, useState } from 'react'
import { Stage, Layer, Rect, Text, Group, Image as KonvaImage, Line } from 'react-konva'
import { useRectangularLayoutStore } from '../store/rectangularLayoutStore'

const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 800

export default function RectangularLayoutCanvas() {
  const { site, siteShapeImage, siteShapeBounds, siteBoundary, layout } = useRectangularLayoutStore()
  const stageRef = useRef<any>(null)
  const [shapeImage, setShapeImage] = React.useState<HTMLImageElement | null>(null)

  React.useEffect(() => {
    if (siteShapeImage) {
      const img = new window.Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => setShapeImage(img)
      img.onerror = () => setShapeImage(null)
      img.src = siteShapeImage
    } else {
      setShapeImage(null)
    }
  }, [siteShapeImage])

  if (!site) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#666',
        }}
      >
        Please configure site dimensions
      </div>
    )
  }

  // Calculate scale to fit site in canvas
  const scaleX = (CANVAS_WIDTH * 0.9) / site.width
  const scaleY = (CANVAS_HEIGHT * 0.9) / site.depth
  const scale = Math.min(scaleX, scaleY)

  // Calculate offset to center
  const offsetX = (CANVAS_WIDTH - site.width * scale) / 2
  const offsetY = (CANVAS_HEIGHT - site.depth * scale) / 2

  const mmToPx = (mm: number): number => mm * scale

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: '#fff' }}>
      <Stage
        ref={stageRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        style={{ backgroundColor: '#fafafa' }}
      >
        <Layer>
          {/* Extracted boundary shape (if available) - only show boundary, hide original image */}
          {siteBoundary && siteShapeBounds && site && (
            <BoundaryShape
              boundary={siteBoundary}
              imageBounds={siteShapeBounds}
              siteSize={{ width: site.width, depth: site.depth }}
              offsetX={offsetX}
              offsetY={offsetY}
              scale={scale}
            />
          )}
          
          {/* Site shape background (only show if no boundary extracted) */}
          {shapeImage && siteShapeBounds && !siteBoundary && (
            <KonvaImage
              image={shapeImage}
              x={offsetX}
              y={offsetY}
              width={mmToPx(site.width)}
              height={mmToPx(site.depth)}
              opacity={0.2}
              listening={false}
            />
          )}

          {/* Site boundary rectangle */}
          <Rect
            x={offsetX}
            y={offsetY}
            width={mmToPx(site.width)}
            height={mmToPx(site.depth)}
            stroke="#333"
            strokeWidth={2}
            fill={shapeImage ? "rgba(240, 240, 240, 0.1)" : "rgba(240, 240, 240, 0.3)"}
          />
          <Text
            x={offsetX}
            y={offsetY - 20}
            text={`Site: ${site.width}mm × ${site.depth}mm`}
            fontSize={12}
            fill="#666"
          />

          {/* Bar Zone */}
          {layout?.barZone && (
            <Group>
              <Rect
                x={offsetX + mmToPx(layout.barZone.x)}
                y={offsetY + mmToPx(layout.barZone.y)}
                width={mmToPx(layout.barZone.width)}
                height={mmToPx(layout.barZone.depth)}
                fill="rgba(100, 150, 255, 0.2)"
                stroke="#0066ff"
                strokeWidth={2}
              />
              <Text
                x={offsetX + mmToPx(layout.barZone.x + layout.barZone.width / 2)}
                y={offsetY + mmToPx(layout.barZone.y + layout.barZone.depth / 2)}
                text="BAR"
                fontSize={16}
                fill="#0066ff"
                align="center"
                offsetX={20}
                offsetY={8}
              />
            </Group>
          )}

          {/* Kitchen Zone */}
          {layout?.kitchenZone && (
            <Group>
              <Rect
                x={offsetX + mmToPx(layout.kitchenZone.x)}
                y={offsetY + mmToPx(layout.kitchenZone.y)}
                width={mmToPx(layout.kitchenZone.width)}
                height={mmToPx(layout.kitchenZone.depth)}
                fill="rgba(100, 255, 150, 0.2)"
                stroke="#00aa00"
                strokeWidth={2}
              />
              <Text
                x={offsetX + mmToPx(layout.kitchenZone.x + layout.kitchenZone.width / 2)}
                y={offsetY + mmToPx(layout.kitchenZone.y + layout.kitchenZone.depth / 2)}
                text="KITCHEN"
                fontSize={16}
                fill="#00aa00"
                align="center"
                offsetX={35}
                offsetY={8}
              />
            </Group>
          )}

          {/* Corridor */}
          {layout?.corridor && (
            <Rect
              x={offsetX + mmToPx(layout.corridor.x)}
              y={offsetY + mmToPx(layout.corridor.y)}
              width={mmToPx(layout.corridor.width)}
              height={mmToPx(layout.corridor.depth)}
              fill="rgba(200, 200, 200, 0.5)"
              stroke="#888"
              strokeWidth={1}
            />
          )}

          {/* Bar Equipment */}
          {layout?.barEquipment.map((eq) => (
            <EquipmentShape
              key={eq.id}
              equipment={eq}
              scale={scale}
              offsetX={offsetX}
              offsetY={offsetY}
            />
          ))}

          {/* Kitchen Equipment */}
          {layout?.kitchenEquipment.map((eq) => (
            <EquipmentShape
              key={eq.id}
              equipment={eq}
              scale={scale}
              offsetX={offsetX}
              offsetY={offsetY}
            />
          ))}
        </Layer>
      </Stage>
    </div>
  )
}

function EquipmentShape({
  equipment,
  scale,
  offsetX,
  offsetY,
}: {
  equipment: any
  scale: number
  offsetX: number
  offsetY: number
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (equipment.imageUrl) {
      const img = new window.Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => setImage(img)
      img.onerror = () => setImage(null)
      img.src = equipment.imageUrl
    } else {
      setImage(null)
    }
  }, [equipment.imageUrl])

  const width = equipment.rotation === 90 || equipment.rotation === 270
    ? equipment.depth
    : equipment.width
  const depth = equipment.rotation === 90 || equipment.rotation === 270
    ? equipment.width
    : equipment.depth

  const x = offsetX + equipment.x * scale
  const y = offsetY + equipment.y * scale
  const scaledWidth = width * scale
  const scaledDepth = depth * scale

  return (
    <Group
      x={x}
      y={y}
      rotation={equipment.rotation}
    >
      <Rect
        width={scaledWidth}
        height={scaledDepth}
        fill={image ? undefined : 'rgba(150, 150, 150, 0.3)'}
        stroke="#333"
        strokeWidth={1}
      />
      {image && (
        <KonvaImage
          image={image}
          width={scaledWidth}
          height={scaledDepth}
        />
      )}
      <Text
        x={scaledWidth / 2}
        y={scaledDepth / 2}
        text={equipment.name}
        fontSize={10}
        fill="#333"
        align="center"
        offsetX={equipment.name.length * 3}
        offsetY={5}
      />
    </Group>
  )
}

/**
 * Render extracted boundary shape from image
 * Converts pixel coordinates to canvas coordinates based on user input dimensions
 */
function BoundaryShape({
  boundary,
  imageBounds,
  siteSize,
  offsetX,
  offsetY,
  scale,
}: {
  boundary: Array<{ x: number; y: number }>
  imageBounds: { width: number; height: number }
  siteSize: { width: number; depth: number }
  offsetX: number
  offsetY: number
  scale: number
}) {
  // Calculate scale from image pixels to user input dimensions (mm)
  const scaleX = siteSize.width / imageBounds.width  // mm per pixel
  const scaleY = siteSize.depth / imageBounds.height  // mm per pixel

  const points: number[] = []
  boundary.forEach((point) => {
    // Convert pixel to mm, then mm to canvas pixel
    const xMm = point.x * scaleX
    const yMm = point.y * scaleY
    points.push(offsetX + xMm * scale)
    points.push(offsetY + yMm * scale)
  })
  
  // Close polygon
  if (boundary.length > 0) {
    const firstX = boundary[0].x * scaleX * scale + offsetX
    const firstY = boundary[0].y * scaleY * scale + offsetY
    points.push(firstX)
    points.push(firstY)
  }

  return (
    <Line
      points={points}
      stroke="#0066ff"
      strokeWidth={3}
      closed
      fill="rgba(0, 102, 255, 0.15)"
      listening={false}
    />
  )
}
