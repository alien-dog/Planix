/**
 * Canvas component for rendering bar layout
 * All rendering in millimeters, scaled to canvas
 */

import React, { useRef, useState, useEffect } from 'react'
import { Stage, Layer, Rect, Text, Group, Image as KonvaImage, Path } from 'react-konva'
import { useBarLayoutStore } from '../store/barLayoutStore'

const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 800

export default function BarLayoutCanvas() {
  const { config, layout } = useBarLayoutStore()
  const stageRef = useRef<any>(null)

  if (!layout) {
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
        请先导入设备PDF并生成布局
      </div>
    )
  }

  // Calculate scale to fit bar in canvas
  const scaleX = (CANVAS_WIDTH * 0.9) / layout.barRect.width
  const scaleY = (CANVAS_HEIGHT * 0.9) / layout.barRect.depth
  const scale = Math.min(scaleX, scaleY)

  // Center the layout
  const offsetX = (CANVAS_WIDTH - layout.barRect.width * scale) / 2
  const offsetY = (CANVAS_HEIGHT - layout.barRect.depth * scale) / 2

  const mmToPx = (mm: number) => mm * scale

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: '#fafafa' }}>
      <Stage width={CANVAS_WIDTH} height={CANVAS_HEIGHT} ref={stageRef}>
        <Layer>
          {/* Bar boundary */}
          <Rect
            x={offsetX}
            y={offsetY}
            width={mmToPx(layout.barRect.width)}
            height={mmToPx(layout.barRect.depth)}
            stroke="#333"
            strokeWidth={2}
            fill="rgba(240, 240, 240, 0.3)"
          />

          {/* Corridor */}
          <Rect
            x={offsetX + mmToPx(layout.corridor.x)}
            y={offsetY + mmToPx(layout.corridor.y)}
            width={mmToPx(layout.corridor.width)}
            height={mmToPx(layout.corridor.depth)}
            fill="rgba(200, 200, 200, 0.3)"
            stroke="#999"
            strokeWidth={1}
            dash={[5, 5]}
          />
          <Text
            x={offsetX + mmToPx(layout.corridor.x + layout.corridor.width / 2)}
            y={offsetY + mmToPx(layout.corridor.y + layout.corridor.depth / 2)}
            text="过道"
            fontSize={14}
            fill="#666"
            align="center"
            offsetX={20}
            offsetY={7}
          />

          {/* Front row label */}
          <Text
            x={offsetX + 10}
            y={offsetY + 10}
            text="前排 (面向顾客)"
            fontSize={12}
            fill="#0066cc"
            fontStyle="bold"
          />

          {/* Back row label */}
          <Text
            x={offsetX + 10}
            y={offsetY + mmToPx(layout.corridor.y + layout.corridor.depth) + 10}
            text="后排"
            fontSize={12}
            fill="#cc6600"
            fontStyle="bold"
          />

          {/* Front row equipment */}
          {layout.frontRow.map((eq) => (
            <BarEquipmentShape
              key={eq.id}
              equipment={eq}
              scale={scale}
              offsetX={offsetX}
              offsetY={offsetY}
              color="#0066cc"
            />
          ))}

          {/* Back row equipment */}
          {layout.backRow.map((eq) => (
            <BarEquipmentShape
              key={eq.id}
              equipment={eq}
              scale={scale}
              offsetX={offsetX}
              offsetY={offsetY}
              color="#cc6600"
            />
          ))}

          {/* Dimensions label */}
          <Text
            x={offsetX}
            y={offsetY - 25}
            text={`吧台: ${layout.barRect.width}mm × ${layout.barRect.depth}mm`}
            fontSize={14}
            fill="#333"
            fontStyle="bold"
          />
        </Layer>
      </Stage>
    </div>
  )
}

function BarEquipmentShape({
  equipment,
  scale,
  offsetX,
  offsetY,
  color,
}: {
  equipment: any
  scale: number
  offsetX: number
  offsetY: number
  color: string
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (equipment.geometry?.imageData) {
      const img = new window.Image()
      img.onload = () => setImage(img)
      img.src = equipment.geometry.imageData
    }
  }, [equipment.geometry])

  const x = offsetX + equipment.x * scale
  const y = offsetY + equipment.y * scale
  const width = equipment.width * scale
  const height = equipment.depth * scale

  // Handle rotation
  const isRotated = equipment.rotation === 90 || equipment.rotation === 270
  const finalWidth = isRotated ? height : width
  const finalHeight = isRotated ? width : height

  // Render equipment with geometry if available
  if (equipment.geometry) {
    if (equipment.geometry.svgPath && equipment.geometry.viewBox) {
      // Render SVG path
      const viewBox = equipment.geometry.viewBox
      const pathScaleX = finalWidth / viewBox.width
      const pathScaleY = finalHeight / viewBox.height

      return (
        <Group
          x={x}
          y={y}
          rotation={equipment.rotation}
        >
          <Path
            data={equipment.geometry.svgPath}
            fill={color}
            stroke="#333"
            strokeWidth={1}
            opacity={0.7}
            scaleX={pathScaleX}
            scaleY={pathScaleY}
          />
          <Rect
            width={finalWidth}
            height={finalHeight}
            stroke="#666"
            strokeWidth={0.5}
            fill="transparent"
            dash={[3, 3]}
          />
          <Text
            x={finalWidth / 2}
            y={finalHeight / 2}
            text={equipment.name}
            fontSize={10}
            fill="#fff"
            align="center"
            offsetX={equipment.name.length * 3}
            offsetY={5}
            fontStyle="bold"
          />
        </Group>
      )
    } else if (equipment.geometry.imageData && image) {
      // Render image texture
      return (
        <Group
          x={x}
          y={y}
          rotation={equipment.rotation}
        >
          <KonvaImage
            image={image}
            width={finalWidth}
            height={finalHeight}
            opacity={0.8}
          />
          <Rect
            width={finalWidth}
            height={finalHeight}
            stroke="#666"
            strokeWidth={1}
            fill="transparent"
          />
          <Text
            x={finalWidth / 2}
            y={finalHeight / 2}
            text={equipment.name}
            fontSize={10}
            fill="#fff"
            align="center"
            offsetX={equipment.name.length * 3}
            offsetY={5}
            fontStyle="bold"
            shadowColor="black"
            shadowBlur={3}
          />
        </Group>
      )
    }
  }

  // Fallback: render as rectangle
  return (
    <Group
      x={x}
      y={y}
      rotation={equipment.rotation}
    >
      <Rect
        width={finalWidth}
        height={finalHeight}
        fill={color}
        stroke="#333"
        strokeWidth={1}
        opacity={0.7}
      />
      <Text
        x={finalWidth / 2}
        y={finalHeight / 2}
        text={equipment.name}
        fontSize={11}
        fill="#fff"
        align="center"
        offsetX={equipment.name.length * 3}
        offsetY={5}
        fontStyle="bold"
      />
      <Text
        x={finalWidth / 2}
        y={finalHeight / 2 + 15}
        text={`${equipment.width}×${equipment.depth}mm`}
        fontSize={9}
        fill="#fff"
        align="center"
        offsetX={equipment.width.toString().length * 2.5}
        offsetY={4}
      />
    </Group>
  )
}
