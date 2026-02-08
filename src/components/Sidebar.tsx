/**
 * Sidebar component for equipment upload and layout generation
 */

import React, { useRef, useState } from 'react'
import { useLayoutStore } from '../store/layoutStore'
import { generateLayout } from '../engine/layoutEngine'
import { extractGeometryFromPDF } from '../engine/pdfVectorExtractor'
import { extractBoundaryFromPDF, extractBoundaryFromImageFile } from '../engine/boundaryExtractor'
import type { Equipment } from '../types/equipment'
import type { Point } from '../types/geometry'

export default function Sidebar() {
  const barFileRef = useRef<HTMLInputElement>(null)
  const kitchenFileRef = useRef<HTMLInputElement>(null)
  const boundaryFileRef = useRef<HTMLInputElement>(null)

  const {
    barEquipment,
    kitchenEquipment,
    boundary,
    layout,
    setBarEquipment,
    setKitchenEquipment,
    setBoundary,
    setLayout,
  } = useLayoutStore()

  const [isGenerating, setIsGenerating] = useState(false)
  const [processingPDF, setProcessingPDF] = useState<string | null>(null)

  const handleBarEquipmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const equipmentList: Equipment[] = []

    for (const file of Array.from(files)) {
      if (file.type === 'application/pdf') {
        // Process PDF
        setProcessingPDF(file.name)
        try {
          const extracted = await extractGeometryFromPDF(file)
          
          // Create equipment from PDF
          const width = extracted.dimensions?.width || 600 // Default
          const depth = extracted.dimensions?.depth || 500

          let geometry
          if (extracted.svgPath && extracted.viewBox) {
            geometry = {
              type: 'SVG_PATH' as const,
              path: extracted.svgPath,
              viewBox: extracted.viewBox,
            }
          } else if (extracted.imageData) {
            geometry = {
              type: 'IMAGE_TEXTURE' as const,
              imageUrl: extracted.imageData,
              originalWidth: extracted.imageDimensions?.width || width,
              originalHeight: extracted.imageDimensions?.height || depth,
            }
          }

          const equipment: Equipment = {
            id: `bar-${Date.now()}-${Math.random()}`,
            name: file.name.replace('.pdf', ''),
            width,
            depth,
            zone: 'BAR',
            corridorFacing: 'FRONT',
            mustAgainstWall: true,
            canRotate: false,
            geometry,
            boundingBox: { width, depth },
          }

          equipmentList.push(equipment)
        } catch (error) {
          alert(`Error processing PDF ${file.name}: ${(error as Error).message}`)
        } finally {
          setProcessingPDF(null)
        }
      } else if (file.type === 'application/json') {
        // Process JSON
        const reader = new FileReader()
        reader.onload = (event) => {
          try {
            const json = JSON.parse(event.target?.result as string)
            const items: Equipment[] = Array.isArray(json) ? json : json.equipment || []
            // Ensure boundingBox exists for each item
            const normalizedItems = items.map(item => ({
              ...item,
              boundingBox: item.boundingBox || { width: item.width, depth: item.depth }
            }))
            equipmentList.push(...normalizedItems)
          } catch (error) {
            alert('Error parsing JSON: ' + (error as Error).message)
          }
        }
        reader.readAsText(file)
      }
    }

    if (equipmentList.length > 0) {
      setBarEquipment([...barEquipment, ...equipmentList])
      alert(`✓ Loaded ${equipmentList.length} bar equipment items`)
    }
  }

  const handleKitchenEquipmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const equipmentList: Equipment[] = []

    for (const file of Array.from(files)) {
      if (file.type === 'application/pdf') {
        // Process PDF
        setProcessingPDF(file.name)
        try {
          const extracted = await extractGeometryFromPDF(file)
          
          const width = extracted.dimensions?.width || 800
          const depth = extracted.dimensions?.depth || 700

          let geometry
          if (extracted.svgPath && extracted.viewBox) {
            geometry = {
              type: 'SVG_PATH' as const,
              path: extracted.svgPath,
              viewBox: extracted.viewBox,
            }
          } else if (extracted.imageData) {
            geometry = {
              type: 'IMAGE_TEXTURE' as const,
              imageUrl: extracted.imageData,
              originalWidth: extracted.imageDimensions?.width || width,
              originalHeight: extracted.imageDimensions?.height || depth,
            }
          }

          const equipment: Equipment = {
            id: `kitchen-${Date.now()}-${Math.random()}`,
            name: file.name.replace('.pdf', ''),
            width,
            depth,
            zone: 'KITCHEN',
            corridorFacing: 'FRONT',
            mustAgainstWall: true,
            canRotate: false,
            geometry,
            boundingBox: { width, depth },
          }

          equipmentList.push(equipment)
        } catch (error) {
          alert(`Error processing PDF ${file.name}: ${(error as Error).message}`)
        } finally {
          setProcessingPDF(null)
        }
      } else if (file.type === 'application/json') {
        const reader = new FileReader()
        reader.onload = (event) => {
          try {
            const json = JSON.parse(event.target?.result as string)
            const items: Equipment[] = Array.isArray(json) ? json : json.equipment || []
            // Ensure boundingBox exists for each item
            const normalizedItems = items.map(item => ({
              ...item,
              boundingBox: item.boundingBox || { width: item.width, depth: item.depth }
            }))
            equipmentList.push(...normalizedItems)
          } catch (error) {
            alert('Error parsing JSON: ' + (error as Error).message)
          }
        }
        reader.readAsText(file)
      }
    }

    if (equipmentList.length > 0) {
      setKitchenEquipment([...kitchenEquipment, ...equipmentList])
      alert(`✓ Loaded ${equipmentList.length} kitchen equipment items`)
    }
  }

  const handleBoundaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setProcessingPDF(file.name)

      if (file.type === 'application/pdf') {
        // Extract boundary from PDF
        const result = await extractBoundaryFromPDF(file)
        if (result.points.length < 3) {
          alert('Could not extract valid boundary from PDF. Please ensure the PDF contains a clear boundary drawing.')
          return
        }
        setBoundary(result.points)
        alert(`✓ Extracted boundary from PDF: ${result.points.length} points`)
      } else if (file.type.startsWith('image/')) {
        // Extract boundary from image
        const result = await extractBoundaryFromImageFile(file)
        if (result.points.length < 3) {
          alert('Could not detect boundary in image. Please ensure the image has clear edges.')
          return
        }
        setBoundary(result.points)
        alert(`✓ Extracted boundary from image: ${result.points.length} points`)
      } else if (file.type === 'application/json' || file.name.endsWith('.json')) {
        // Parse JSON boundary
        const reader = new FileReader()
        reader.onload = (event) => {
          try {
            const json = JSON.parse(event.target?.result as string)
            const boundary: Point[] = Array.isArray(json) ? json : json.boundary || json.points || []
            
            if (boundary.length < 3) {
              alert('Boundary must have at least 3 points')
              return
            }

            setBoundary(boundary)
            alert(`✓ Loaded boundary from JSON: ${boundary.length} points`)
          } catch (error) {
            alert('Error parsing boundary JSON: ' + (error as Error).message)
          }
        }
        reader.readAsText(file)
        return
      } else {
        alert('Unsupported file type. Please use PDF, PNG, JPG, or JSON.')
        return
      }
    } catch (error) {
      alert('Error processing boundary file: ' + (error as Error).message)
    } finally {
      setProcessingPDF(null)
    }
  }

  const handleGenerateLayout = () => {
    if (barEquipment.length === 0) {
      alert('Please upload bar equipment first')
      return
    }

    if (kitchenEquipment.length === 0) {
      alert('Please upload kitchen equipment first')
      return
    }

    if (!boundary || boundary.length < 3) {
      alert('Please upload boundary first')
      return
    }

    setIsGenerating(true)

    try {
      console.log('Generating layout with:', {
        boundaryPoints: boundary.length,
        barEquipmentCount: barEquipment.length,
        kitchenEquipmentCount: kitchenEquipment.length,
        boundarySample: boundary.slice(0, 3),
      })

      const result = generateLayout({
        boundary,
        barEquipment,
        kitchenEquipment,
      })

      console.log('Layout result:', {
        barZone: result.barZone,
        kitchenZone: result.kitchenZone,
        barEquipmentCount: result.barEquipment.length,
        kitchenEquipmentCount: result.kitchenEquipment.length,
        errors: result.errors,
      })

      setLayout(result)

      if (result.errors.length > 0) {
        alert('Layout generated with warnings:\n' + result.errors.join('\n'))
      } else {
        alert('✓ Layout generated successfully!')
      }
    } catch (error) {
      console.error('Layout generation error:', error)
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
      <h1 style={{ fontSize: '24px', marginBottom: '10px' }}>Planix</h1>

      {/* Step 1: Upload Bar Equipment */}
      <div>
        <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>1️⃣ Upload Bar Equipment</h2>
        <input
          ref={barFileRef}
          type="file"
          accept=".json,.pdf"
          multiple
          onChange={handleBarEquipmentUpload}
          style={{ width: '100%', marginBottom: '10px' }}
        />
        {processingPDF && (
          <p style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
            Processing PDF: {processingPDF}...
          </p>
        )}
        {barEquipment.length > 0 && (
          <div style={{ padding: '10px', backgroundColor: '#e8f5e9', borderRadius: '4px' }}>
            <p style={{ margin: 0, fontSize: '12px', color: '#2e7d32' }}>
              ✓ {barEquipment.length} items loaded
            </p>
          </div>
        )}
      </div>

      {/* Step 2: Upload Kitchen Equipment */}
      <div>
        <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>2️⃣ Upload Kitchen Equipment</h2>
        <input
          ref={kitchenFileRef}
          type="file"
          accept=".json,.pdf"
          multiple
          onChange={handleKitchenEquipmentUpload}
          style={{ width: '100%', marginBottom: '10px' }}
        />
        {processingPDF && (
          <p style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
            Processing PDF: {processingPDF}...
          </p>
        )}
        {kitchenEquipment.length > 0 && (
          <div style={{ padding: '10px', backgroundColor: '#e8f5e9', borderRadius: '4px' }}>
            <p style={{ margin: 0, fontSize: '12px', color: '#2e7d32' }}>
              ✓ {kitchenEquipment.length} items loaded
            </p>
          </div>
        )}
      </div>

      {/* Step 3: Upload Boundary */}
      <div>
        <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>3️⃣ Upload Floor Boundary</h2>
        <input
          ref={boundaryFileRef}
          type="file"
          accept=".json,.pdf,.png,.jpg,.jpeg"
          onChange={handleBoundaryUpload}
          style={{ width: '100%', marginBottom: '10px' }}
        />
        {processingPDF && (
          <p style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
            Processing: {processingPDF}...
          </p>
        )}
        {boundary && (
          <div style={{ padding: '10px', backgroundColor: '#e8f5e9', borderRadius: '4px' }}>
            <p style={{ margin: 0, fontSize: '12px', color: '#2e7d32' }}>
              ✓ {boundary.length} points loaded
            </p>
          </div>
        )}
      </div>

      {/* Step 4: Generate Layout */}
      <div>
        <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>4️⃣ Generate Layout</h2>
        <button
          onClick={handleGenerateLayout}
          disabled={isGenerating || barEquipment.length === 0 || kitchenEquipment.length === 0 || !boundary}
          style={{
            width: '100%',
            padding: '15px',
            backgroundColor: isGenerating ? '#ccc' : '#2196F3',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: isGenerating ? 'not-allowed' : 'pointer',
            fontSize: '16px',
            fontWeight: 'bold',
          }}
        >
          {isGenerating ? 'Generating...' : '✨ Generate Layout'}
        </button>

        {layout && (
          <div style={{ marginTop: '15px', padding: '10px', backgroundColor: '#fff', borderRadius: '4px' }}>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 'bold', color: '#2e7d32' }}>
              ✓ Layout Generated
            </p>
            <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#666' }}>
              Bar: {layout.barEquipment.length} items<br />
              Kitchen: {layout.kitchenEquipment.length} items
            </p>
            {layout.errors.length > 0 && (
              <div style={{ marginTop: '10px', padding: '8px', backgroundColor: '#ffebee', borderRadius: '4px' }}>
                <p style={{ margin: 0, fontSize: '12px', color: '#c62828', fontWeight: 'bold' }}>
                  Warnings:
                </p>
                {layout.errors.map((error, i) => (
                  <p key={i} style={{ margin: '5px 0 0 0', fontSize: '11px', color: '#c62828' }}>
                    • {error}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
