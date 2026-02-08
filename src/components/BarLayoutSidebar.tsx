/**
 * Sidebar for bar layout configuration
 */

import React, { useState, useRef } from 'react'
import { useBarLayoutStore } from '../store/barLayoutStore'
import { generateBarLayout } from '../engine/barLayoutGenerator'
import { extractBarEquipmentFromPDF } from '../engine/barEquipmentExtractor'
import type { BarLayoutConfig, BarEquipment } from '../types/barLayout'

export default function BarLayoutSidebar() {
  const {
    config,
    equipment,
    layout,
    setConfig,
    setEquipment,
    addEquipment,
    updateEquipment,
    removeEquipment,
    setLayout,
  } = useBarLayoutStore()

  const [isGenerating, setIsGenerating] = useState(false)
  const [processingPDF, setProcessingPDF] = useState<string | null>(null)
  const [selectedEquipment, setSelectedEquipment] = useState<Set<string>>(new Set())
  const pdfFileRef = useRef<HTMLInputElement>(null)

  const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf')
    if (pdfFiles.length === 0) {
      alert('请上传PDF文件')
      return
    }

    try {
      const allExtracted: BarEquipment[] = []
      
      for (const file of pdfFiles) {
        setProcessingPDF(file.name)
        const extracted = await extractBarEquipmentFromPDF(file)
        
        // Convert to BarEquipment format and append to existing equipment
        const barEquipment: BarEquipment[] = extracted.map((eq, index) => ({
          id: `eq-${Date.now()}-${Math.random()}-${index}`,
          name: eq.name,
          width: eq.width,
          depth: eq.depth,
          geometry: eq.geometry,
          row: eq.row,
        }))
        
        allExtracted.push(...barEquipment)
      }

      // Append to existing equipment instead of replacing
      setEquipment([...equipment, ...allExtracted])
      setProcessingPDF(null)
      alert(`✓ 已提取 ${allExtracted.length} 个设备（共 ${equipment.length + allExtracted.length} 个）`)
      
      // Reset file input to allow uploading same files again
      if (pdfFileRef.current) {
        pdfFileRef.current.value = ''
      }
    } catch (error) {
      alert('提取设备时出错: ' + (error as Error).message)
      setProcessingPDF(null)
    }
  }

  const handleGenerateLayout = () => {
    if (equipment.length === 0) {
      alert('Please import equipment from PDF first')
      return
    }

    setIsGenerating(true)
    try {
      const result = generateBarLayout(config, equipment)
      setLayout(result)
      
      if (result.errors.length > 0) {
        alert('Layout generated with warnings:\n' + result.errors.join('\n'))
      } else {
        alert(`✓ Layout generated! Front: ${result.frontRow.length} items, Back: ${result.backRow.length} items`)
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
      <h2 style={{ margin: 0 }}>吧台布局</h2>

      {/* Bar Configuration */}
      <section>
        <h3>吧台配置</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label>吧台宽度 (mm):</label>
            <input
              type="number"
              value={config.barWidth}
              onChange={(e) => setConfig({
                ...config,
                barWidth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>吧台深度 (mm):</label>
            <input
              type="number"
              value={config.barDepth}
              onChange={(e) => setConfig({
                ...config,
                barDepth: parseFloat(e.target.value) || 0,
              })}
              style={{ width: '100%' }}
            />
          </div>
          <p style={{ fontSize: '11px', color: '#999', fontStyle: 'italic', marginTop: '5px' }}>
            过道宽度将自动计算（前后排之间的剩余空间）
          </p>
        </div>
      </section>

      {/* Equipment Import */}
      <section>
        <h3>导入设备 PDF</h3>
        <div style={{ marginBottom: '15px', padding: '10px', backgroundColor: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>上传设备 PDF:</label>
          <input
            ref={pdfFileRef}
            type="file"
            accept=".pdf"
            multiple
            onChange={handlePDFUpload}
            style={{ width: '100%', marginBottom: '5px' }}
          />
          {processingPDF && (
            <p style={{ fontSize: '12px', color: '#666', margin: '5px 0' }}>
              处理中: {processingPDF}...
            </p>
          )}
          <p style={{ fontSize: '11px', color: '#999', marginTop: '5px', fontStyle: 'italic' }}>
            支持多文件上传，每个PDF的每页作为一个设备
          </p>
        </div>
      </section>

      {/* Equipment List */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <h3 style={{ margin: 0 }}>设备列表 ({equipment.length})</h3>
          {selectedEquipment.size > 0 && (
            <div style={{ display: 'flex', gap: '5px' }}>
              <button
                onClick={() => {
                  selectedEquipment.forEach(id => updateEquipment(id, { row: 'front' }))
                  setSelectedEquipment(new Set())
                }}
                style={{ fontSize: '11px', padding: '4px 8px', backgroundColor: '#0066cc', color: 'white', border: 'none', borderRadius: '3px', cursor: 'pointer' }}
              >
                批量设为前排
              </button>
              <button
                onClick={() => {
                  selectedEquipment.forEach(id => updateEquipment(id, { row: 'back' }))
                  setSelectedEquipment(new Set())
                }}
                style={{ fontSize: '11px', padding: '4px 8px', backgroundColor: '#cc6600', color: 'white', border: 'none', borderRadius: '3px', cursor: 'pointer' }}
              >
                批量设为后排
              </button>
              <button
                onClick={() => setSelectedEquipment(new Set())}
                style={{ fontSize: '11px', padding: '4px 8px', border: '1px solid #ddd', borderRadius: '3px', cursor: 'pointer' }}
              >
                取消选择
              </button>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' }}>
          {equipment.map((eq) => (
            <div
              key={eq.id}
              style={{
                border: selectedEquipment.has(eq.id) ? '2px solid #007bff' : '1px solid #ddd',
                borderRadius: '4px',
                padding: '10px',
                backgroundColor: selectedEquipment.has(eq.id) ? '#f0f8ff' : 'white',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={selectedEquipment.has(eq.id)}
                    onChange={(e) => {
                      const newSelected = new Set(selectedEquipment)
                      if (e.target.checked) {
                        newSelected.add(eq.id)
                      } else {
                        newSelected.delete(eq.id)
                      }
                      setSelectedEquipment(newSelected)
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                  <div style={{ flex: 1 }}>
                    <strong>{eq.name}</strong>
                    <div style={{ fontSize: '12px', color: '#666' }}>
                      {eq.width}mm × {eq.depth}mm | {eq.row === 'front' ? '前排' : '后排'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => removeEquipment(eq.id)}
                  style={{ fontSize: '12px', padding: '2px 6px' }}
                >
                  ×
                </button>
              </div>
              <div style={{ marginTop: '8px', display: 'flex', gap: '5px' }}>
                <button
                  onClick={() => updateEquipment(eq.id, { row: eq.row === 'front' ? 'back' : 'front' })}
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  切换排
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Generate Layout */}
      <section>
        <button
          onClick={handleGenerateLayout}
          disabled={equipment.length === 0 || isGenerating}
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
          {isGenerating ? '生成中...' : '✨ 生成吧台布局'}
        </button>
        {layout && (
          <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
            <div>前排: {layout.frontRow.length} 个设备</div>
            <div>后排: {layout.backRow.length} 个设备</div>
          </div>
        )}
      </section>
    </div>
  )
}
