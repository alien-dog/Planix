/**
 * Sidebar for rectangular layout configuration
 */

import React, { useState, useRef } from 'react'
import { useRectangularLayoutStore } from '../store/rectangularLayoutStore'
import { generateRectangularLayout } from '../engine/rectangularLayout'
import { extractBoundaryFromImageFile } from '../engine/boundaryExtractor'
// Site shape is only for visual reference, dimensions are user input
import type { SiteConfig, ZoneConfig, Equipment, DoorWall, ZoneType, CorridorFacing } from '../types/layout'

export default function RectangularLayoutSidebar() {
  const {
    site,
    siteShapeImage,
    siteShapeBounds,
    zoneConfig,
    equipment,
    layout,
    setSite,
    setSiteShape,
    clearSiteShape,
    setZoneConfig,
    addEquipment,
    updateEquipment,
    removeEquipment,
    setLayout,
  } = useRectangularLayoutStore()

  const [isGenerating, setIsGenerating] = useState(false)
  const [processingShape, setProcessingShape] = useState<string | null>(null)
  const siteShapeFileRef = useRef<HTMLInputElement>(null)

  const handleSiteShapeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setProcessingShape(file.name)

      if (file.type === 'application/pdf') {
        // For PDF, extract and render as image
        const reader = new FileReader()
        reader.onload = async (event) => {
          try {
            // For now, just store the file - in production, extract image from PDF
            const imageUrl = URL.createObjectURL(file)
            const img = new Image()
            img.onload = () => {
              setSiteShape(imageUrl, { width: img.width, height: img.height })
              setProcessingShape(null)
            }
            img.src = imageUrl
          } catch (error) {
            alert('Error processing PDF: ' + (error as Error).message)
            setProcessingShape(null)
          }
        }
        reader.readAsDataURL(file)
      } else if (file.type.startsWith('image/')) {
        // For images, extract boundary shape
        try {
          const result = await extractBoundaryFromImageFile(file)
          
          // Get image dimensions
          const reader = new FileReader()
          reader.onload = (event) => {
            const imageUrl = event.target?.result as string
            const img = new Image()
            img.onload = () => {
              // Store image and extracted boundary
              setSiteShape(imageUrl, { width: img.width, height: img.height }, result.points)
              setProcessingShape(null)
              console.log(`Site shape loaded: ${img.width}x${img.height}px, boundary: ${result.points.length} points`)
              alert(`✓ Boundary extracted: ${result.points.length} points`)
            }
            img.onerror = () => {
              alert('Failed to load image')
              setProcessingShape(null)
            }
            img.src = imageUrl
          }
          reader.onerror = () => {
            alert('Failed to read file')
            setProcessingShape(null)
          }
          reader.readAsDataURL(file)
        } catch (error) {
          alert('Error extracting boundary: ' + (error as Error).message)
          setProcessingShape(null)
        }
      } else {
        alert('Unsupported file type. Please use PDF, PNG, or JPG.')
        setProcessingShape(null)
      }
    } catch (error) {
      alert('Error processing file: ' + (error as Error).message)
      setProcessingShape(null)
    }
  }

  const handleGenerateLayout = () => {
    if (!site) {
      alert('Please configure site first')
      return
    }

    setIsGenerating(true)
    try {
      const result = generateRectangularLayout(
        site,
        zoneConfig,
        equipment.filter(eq => eq.zoneType === 'BAR'),
        equipment.filter(eq => eq.zoneType === 'KITCHEN')
      )
      setLayout(result)
      
      if (result.errors.length > 0) {
        alert('Layout generated with warnings:\n' + result.errors.join('\n'))
      } else {
        alert('✓ Layout generated successfully!')
      }
    } catch (error) {
      alert('Error generating layout: ' + (error as Error).message)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div
      style={{
        width: '300px',
        height: '100vh',
        backgroundColor: '#f5f5f5',
        borderRight: '1px solid #ddd',
        padding: '20px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}
    >
      <h2 style={{ margin: 0 }}>Planix</h2>

      {/* Site Configuration */}
      <section>
        <h3>Site Configuration</h3>
        
        {/* Site Shape Import */}
        <div style={{ marginBottom: '15px', padding: '10px', backgroundColor: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Import Site Shape:</label>
          <input
            ref={siteShapeFileRef}
            type="file"
            accept=".png,.jpg,.jpeg,.pdf"
            onChange={handleSiteShapeUpload}
            style={{ width: '100%', marginBottom: '5px' }}
          />
          {processingShape && (
            <p style={{ fontSize: '12px', color: '#666', margin: '5px 0' }}>
              Processing: {processingShape}...
            </p>
          )}
          {siteShapeImage && (
            <div style={{ marginTop: '10px' }}>
              <p style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>
                ✓ Shape loaded ({siteShapeBounds?.width}x{siteShapeBounds?.height}px) - Visual reference only
              </p>
              <p style={{ fontSize: '11px', color: '#999', marginBottom: '10px', fontStyle: 'italic' }}>
                Please enter site dimensions manually below
              </p>
              <button
                onClick={clearSiteShape}
                style={{ fontSize: '12px', padding: '4px 8px' }}
              >
                Clear Shape
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label>Width (mm):</label>
            <input
              type="number"
              value={site?.width || ''}
              onChange={(e) => setSite({
                ...(site || { width: 0, depth: 0, doorWall: 'top' }),
                width: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Depth (mm):</label>
            <input
              type="number"
              value={site?.depth || ''}
              onChange={(e) => setSite({
                ...(site || { width: 0, depth: 0, doorWall: 'top' }),
                depth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Main Door Wall:</label>
            <select
              value={site?.doorWall || 'top'}
              onChange={(e) => setSite({
                ...(site || { width: 0, depth: 0, doorWall: 'top' }),
                doorWall: e.target.value as DoorWall,
              })}
              style={{ width: '100%' }}
            >
              <option value="top">Top</option>
              <option value="bottom">Bottom</option>
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </div>
        </div>
      </section>

      {/* Zone Configuration */}
      <section>
        <h3>Zone Configuration</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label>Bar Depth (mm):</label>
            <input
              type="number"
              value={zoneConfig.barDepth}
              onChange={(e) => setZoneConfig({
                ...zoneConfig,
                barDepth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Kitchen Depth (mm):</label>
            <input
              type="number"
              value={zoneConfig.kitchenDepth}
              onChange={(e) => setZoneConfig({
                ...zoneConfig,
                kitchenDepth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Corridor Width (mm):</label>
            <input
              type="number"
              value={zoneConfig.corridorWidth}
              onChange={(e) => setZoneConfig({
                ...zoneConfig,
                corridorWidth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Equipment Gap (mm):</label>
            <input
              type="number"
              value={zoneConfig.equipmentGap}
              onChange={(e) => setZoneConfig({
                ...zoneConfig,
                equipmentGap: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </section>

      {/* Equipment List */}
      <section>
        <h3>Equipment ({equipment.length})</h3>
        <button
          onClick={() => {
            const newEq: Equipment = {
              id: `eq-${Date.now()}`,
              name: 'New Equipment',
              width: 600,
              depth: 500,
              zoneType: 'BAR',
              mustAgainstWall: false,
              facingCorridor: 'front',
              allowRotation: true,
            }
            addEquipment(newEq)
          }}
          style={{ width: '100%', marginBottom: '10px' }}
        >
          + Add Equipment
        </button>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {equipment.map((eq) => (
            <EquipmentEditor
              key={eq.id}
              equipment={eq}
              onUpdate={(updates) => updateEquipment(eq.id, updates)}
              onRemove={() => removeEquipment(eq.id)}
            />
          ))}
        </div>
      </section>

      {/* Generate Layout */}
      <section>
        <button
          onClick={handleGenerateLayout}
          disabled={!site || isGenerating}
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isGenerating ? 'not-allowed' : 'pointer',
            fontSize: '16px',
          }}
        >
          {isGenerating ? 'Generating...' : '✨ Generate Layout'}
        </button>
        {layout && (
          <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
            <div>Bar: {layout.barEquipment.length} items</div>
            <div>Kitchen: {layout.kitchenEquipment.length} items</div>
          </div>
        )}
      </section>
    </div>
  )
}

function EquipmentEditor({
  equipment,
  onUpdate,
  onRemove,
}: {
  equipment: Equipment
  onUpdate: (updates: Partial<Equipment>) => void
  onRemove: () => void
}) {
  const [isExpanded, setIsExpanded] = useState(false)

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        onUpdate({ imageUrl: event.target?.result as string })
      }
      reader.readAsDataURL(file)
    }
  }

  return (
    <div
      style={{
        border: '1px solid #ddd',
        borderRadius: '4px',
        padding: '10px',
        backgroundColor: 'white',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <strong>{equipment.name}</strong>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          style={{ fontSize: '12px', padding: '2px 6px' }}
        >
          ×
        </button>
      </div>
      {isExpanded && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div>
            <label>Name:</label>
            <input
              type="text"
              value={equipment.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Image:</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              style={{ width: '100%' }}
            />
            {equipment.imageUrl && (
              <img
                src={equipment.imageUrl}
                alt={equipment.name}
                style={{ width: '100%', maxHeight: '100px', objectFit: 'contain', marginTop: '5px' }}
              />
            )}
          </div>
          <div>
            <label>Width (mm):</label>
            <input
              type="number"
              value={equipment.width}
              onChange={(e) => onUpdate({ width: parseFloat(e.target.value) || 0 })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Depth (mm):</label>
            <input
              type="number"
              value={equipment.depth}
              onChange={(e) => onUpdate({ depth: parseFloat(e.target.value) || 0 })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Zone Type:</label>
            <select
              value={equipment.zoneType}
              onChange={(e) => onUpdate({ zoneType: e.target.value as ZoneType })}
              style={{ width: '100%' }}
            >
              <option value="BAR">BAR</option>
              <option value="KITCHEN">KITCHEN</option>
            </select>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={equipment.mustAgainstWall}
                onChange={(e) => onUpdate({ mustAgainstWall: e.target.checked })}
              />
              Must Against Wall
            </label>
          </div>
          <div>
            <label>Facing Corridor:</label>
            <select
              value={equipment.facingCorridor}
              onChange={(e) => onUpdate({ facingCorridor: e.target.value as CorridorFacing })}
              style={{ width: '100%' }}
            >
              <option value="front">Front</option>
              <option value="back">Back</option>
            </select>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={equipment.allowRotation}
                onChange={(e) => onUpdate({ allowRotation: e.target.checked })}
              />
              Allow Rotation
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
