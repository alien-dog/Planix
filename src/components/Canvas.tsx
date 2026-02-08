/**
 * Canvas component for rendering layout
 */

import React, { useRef } from 'react'
import { Stage, Layer, Line, Rect, Text, Group } from 'react-konva'
import { useLayoutStore } from '../store/layoutStore'
import type { Point } from '../types/geometry'
import EquipmentShape from './EquipmentShape'

const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 800

export default function Canvas() {
  const stageRef = useRef<any>(null)
  const { boundary, layout } = useLayoutStore()

  // Calculate scale to fit boundary in canvas
  const getScale = (): number => {
    if (!boundary || boundary.length === 0) return 0.1 // Default scale

    const xs = boundary.map(p => p.x)
    const ys = boundary.map(p => p.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)

    const width = maxX - minX
    const height = maxY - minY

    const scaleX = (CANVAS_WIDTH * 0.8) / width
    const scaleY = (CANVAS_HEIGHT * 0.8) / height

    return Math.min(scaleX, scaleY, 0.1) // Max scale 0.1 (1mm = 0.1px)
  }

  const getOffset = (): Point => {
    if (!boundary || boundary.length === 0) return { x: 0, y: 0 }

    const xs = boundary.map(p => p.x)
    const ys = boundary.map(p => p.y)
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)

    const scale = getScale()
    const centerX = CANVAS_WIDTH / 2
    const centerY = CANVAS_HEIGHT / 2
    const boundaryCenterX = (minX + Math.max(...xs)) / 2
    const boundaryCenterY = (minY + Math.max(...ys)) / 2

    return {
      x: centerX - boundaryCenterX * scale,
      y: centerY - boundaryCenterY * scale,
    }
  }

  const mmToPx = (mm: number): number => {
    return mm * getScale()
  }

  const renderBoundary = () => {
    if (!boundary || boundary.length === 0) return null

    const scale = getScale()
    const offset = getOffset()

    const points: number[] = []
    boundary.forEach((point) => {
      points.push(point.x * scale + offset.x)
      points.push(point.y * scale + offset.y)
    })
    // Close polygon
    points.push(boundary[0].x * scale + offset.x)
    points.push(boundary[0].y * scale + offset.y)

    return (
      <Line
        points={points}
        stroke="#333"
        strokeWidth={2}
        closed
        fill="rgba(200, 200, 200, 0.1)"
      />
    )
  }

  const renderZone = (zone: any, color: string, label: string) => {
    const scale = getScale()
    const offset = getOffset()

    return (
      <Group key={label}>
        <Rect
          x={zone.x * scale + offset.x}
          y={zone.y * scale + offset.y}
          width={zone.width * scale}
          height={zone.height * scale}
          fill={color}
          stroke={color}
          strokeWidth={2}
          opacity={0.3}
        />
        <Text
          x={zone.x * scale + offset.x + zone.width * scale / 2}
          y={zone.y * scale + offset.y + zone.height * scale / 2}
          text={label}
          fontSize={16}
          fill={color}
          align="center"
          offsetX={30}
          offsetY={8}
        />
      </Group>
    )
  }


  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: '#fafafa', position: 'relative' }}>
      {!boundary && !layout && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            color: '#999',
          }}
        >
          <p style={{ fontSize: '18px', marginBottom: '10px' }}>📐 等待布局数据</p>
          <p style={{ fontSize: '14px' }}>请先上传设备库和边界，然后生成布局</p>
        </div>
      )}
      <Stage width={CANVAS_WIDTH} height={CANVAS_HEIGHT} ref={stageRef}>
        <Layer>
          {/* Boundary */}
          {renderBoundary()}

          {/* Zones */}
          {layout && (
            <>
              {renderZone(layout.barZone, '#2196F3', 'BAR')}
              {renderZone(layout.kitchenZone, '#4CAF50', 'KITCHEN')}

              {/* Equipment */}
              {layout.barEquipment.map((eq) => (
                <EquipmentShape
                  key={eq.id}
                  equipment={eq}
                  color="#1976D2"
                  scale={getScale()}
                  offset={getOffset()}
                />
              ))}
              {layout.kitchenEquipment.map((eq) => (
                <EquipmentShape
                  key={eq.id}
                  equipment={eq}
                  color="#388E3C"
                  scale={getScale()}
                  offset={getOffset()}
                />
              ))}
            </>
          )}
        </Layer>
      </Stage>
    </div>
  )
}
