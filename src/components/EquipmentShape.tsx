/**
 * Equipment shape component
 * Renders equipment with actual geometry from PDF
 */

import React, { useState, useEffect } from 'react'
import { Group, Path, Rect, Text, Image as KonvaImage } from 'react-konva'
import type { PlacedEquipment } from '../types/equipment'
import { normalizeGeometry } from '../engine/geometryNormalizer'
import { createRenderableEquipment } from '../engine/equipmentRenderer'

interface EquipmentShapeProps {
  equipment: PlacedEquipment
  color: string
  scale: number  // mm to pixels
  offset: { x: number; y: number }
}

export default function EquipmentShape({
  equipment,
  color,
  scale,
  offset,
}: EquipmentShapeProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  const width = (equipment.rotation === 90 || equipment.rotation === 270)
    ? equipment.depth
    : equipment.width
  const height = (equipment.rotation === 90 || equipment.rotation === 270)
    ? equipment.width
    : equipment.depth

  const x = equipment.x * scale + offset.x
  const y = equipment.y * scale + offset.y

  // Load image if geometry is image texture
  useEffect(() => {
    if (equipment.geometry?.type === 'IMAGE_TEXTURE') {
      const img = new window.Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => setImage(img)
      img.onerror = () => setImage(null)
      img.src = equipment.geometry.imageUrl
    }
  }, [equipment.geometry])

  // If equipment has geometry, render it
  if (equipment.geometry) {
    const normalized = normalizeGeometry(
      equipment.geometry,
      equipment.width,
      equipment.depth
    )

    const renderable = createRenderableEquipment(equipment, normalized, scale)

    if (normalized.type === 'SVG_PATH' && normalized.viewBox) {
      // Render SVG path
      const pathScaleX = renderable.width / normalized.viewBox.width
      const pathScaleY = renderable.height / normalized.viewBox.height

      return (
        <Group
          key={equipment.id}
          x={x}
          y={y}
          rotation={equipment.rotation}
          draggable
        >
          <Path
            data={normalized.data}
            fill={color}
            stroke="#333"
            strokeWidth={1}
            opacity={0.8}
            scaleX={pathScaleX}
            scaleY={pathScaleY}
          />
          <Rect
            width={renderable.width}
            height={renderable.height}
            stroke="#666"
            strokeWidth={0.5}
            fill="transparent"
            dash={[5, 5]}
          />
          <Text
            x={renderable.width / 2}
            y={renderable.height / 2}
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
    } else if (normalized.type === 'IMAGE_TEXTURE' && image) {
      // Render image texture
      return (
        <Group
          key={equipment.id}
          x={x}
          y={y}
          rotation={equipment.rotation}
          draggable
        >
          <KonvaImage
            image={image}
            width={renderable.width}
            height={renderable.height}
            opacity={0.9}
          />
          <Rect
            width={renderable.width}
            height={renderable.height}
            stroke="#333"
            strokeWidth={1}
            fill="transparent"
          />
          <Text
            x={renderable.width / 2}
            y={renderable.height / 2}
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
    }
  }

  // Fallback to rectangle if no geometry or image not loaded
  return (
    <Group
      key={equipment.id}
      x={x}
      y={y}
      rotation={equipment.rotation}
      draggable
    >
      <Rect
        width={width * scale}
        height={height * scale}
        fill={color}
        stroke="#333"
        strokeWidth={1}
        opacity={0.7}
      />
      <Text
        x={width * scale / 2}
        y={height * scale / 2}
        text={equipment.name}
        fontSize={10}
        fill="#fff"
        align="center"
        offsetX={equipment.name.length * 3}
        offsetY={5}
      />
    </Group>
  )
}
