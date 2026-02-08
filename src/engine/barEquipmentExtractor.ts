/**
 * Extract multiple equipment items from a single PDF
 * Assumes PDF contains multiple equipment drawings
 */

import { extractGeometryFromPDF, type ExtractedGeometry } from './pdfVectorExtractor'

export interface ExtractedBarEquipment {
  name: string
  width: number      // mm
  depth: number      // mm
  geometry: ExtractedGeometry
  row: 'front' | 'back'  // Determined by position in PDF
}

/**
 * Extract all equipment from PDF
 * For MVP: Extract each page as a separate equipment item
 */
export async function extractBarEquipmentFromPDF(
  file: File
): Promise<ExtractedBarEquipment[]> {
  // Lazy load PDF.js
  const pdfjs = await import('pdfjs-dist')
  if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`
  }

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise
  const numPages = pdf.numPages

  const equipment: ExtractedBarEquipment[] = []

  // Process each page as a separate equipment item
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    try {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: 2.0 })

      // Extract text to find name and dimensions
      const textContent = await page.getTextContent()
      const name = extractEquipmentName(textContent.items)
      const dimensions = extractDimensionsFromText(textContent.items)

      // Extract geometry
      const operatorList = await page.getOperatorList()
      const svgPath = extractSVGPathFromOperators(operatorList, viewport, pdfjs)

      let geometry: ExtractedGeometry = {}
      
      if (svgPath.path) {
        geometry.svgPath = svgPath.path
        geometry.viewBox = svgPath.viewBox
      } else {
        // Fallback to image
        const imageData = await renderPageAsImage(page, viewport)
        if (imageData) {
          // Crop image to remove white padding
          const { cropImagePadding } = await import('./imageCropper')
          const cropped = await cropImagePadding(imageData.dataUrl)
          
          if (cropped) {
            geometry.imageData = cropped.dataUrl
            geometry.imageDimensions = {
              width: cropped.width,
              height: cropped.height,
            }
          } else {
            geometry.imageData = imageData.dataUrl
            geometry.imageDimensions = {
              width: imageData.width,
              height: imageData.height,
            }
          }
        }
      }

      // Use extracted dimensions or estimate from viewBox
      let width = dimensions?.width || 600  // Default 600mm
      let depth = dimensions?.depth || 500   // Default 500mm

      if (geometry.viewBox && !dimensions) {
        // Estimate from viewBox aspect ratio
        const aspectRatio = geometry.viewBox.width / geometry.viewBox.height
        if (aspectRatio > 1) {
          width = 800
          depth = 800 / aspectRatio
        } else {
          depth = 800
          width = 800 * aspectRatio
        }
      }

      // Determine row based on page number (odd = front, even = back)
      // Or based on position in PDF (top half = front, bottom half = back)
      const row: 'front' | 'back' = pageNum <= Math.ceil(numPages / 2) ? 'front' : 'back'

      equipment.push({
        name: name || `Equipment ${pageNum}`,
        width,
        depth,
        geometry,
        row,
      })
    } catch (error) {
      console.error(`Error processing page ${pageNum}:`, error)
    }
  }

  return equipment
}

/**
 * Extract equipment name from PDF text
 */
function extractEquipmentName(items: any[]): string | null {
  const text = items
    .map((item: any) => item.str || '')
    .join(' ')
    .trim()

  // Look for common patterns
  const patterns = [
    /equipment[:\s]+([^\n]+)/i,
    /name[:\s]+([^\n]+)/i,
    /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,  // Title case words at start
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match && match[1]) {
      return match[1].trim().substring(0, 50)  // Limit length
    }
  }

  // Return first line if it looks like a name
  const firstLine = text.split('\n')[0]?.trim()
  if (firstLine && firstLine.length > 2 && firstLine.length < 50) {
    return firstLine
  }

  return null
}

/**
 * Extract dimensions from PDF text content
 */
function extractDimensionsFromText(
  items: any[]
): { width: number; depth: number } | null {
  const text = items
    .map((item: any) => item.str || '')
    .join(' ')
    .toLowerCase()

  // Pattern: "600mm x 500mm" or "60cm x 50cm" or "0.6m x 0.5m"
  const patterns = [
    /(\d+(?:\.\d+)?)\s*mm\s*x\s*(\d+(?:\.\d+)?)\s*mm/i,
    /(\d+(?:\.\d+)?)\s*cm\s*x\s*(\d+(?:\.\d+)?)\s*cm/i,
    /(\d+(?:\.\d+)?)\s*m\s*x\s*(\d+(?:\.\d+)?)\s*m/i,
    /(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*mm/i,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) {
      let width = parseFloat(match[1])
      let depth = parseFloat(match[2])

      // Convert to mm
      if (text.includes('cm')) {
        width *= 10
        depth *= 10
      } else if (text.includes('m') && !text.includes('mm')) {
        width *= 1000
        depth *= 1000
      }

      return { width, depth }
    }
  }

  return null
}

/**
 * Extract SVG path from PDF operator list
 */
function extractSVGPathFromOperators(
  operatorList: any,
  viewport: any,
  pdfjs: any
): { path: string; viewBox: { x: number; y: number; width: number; height: number } } | { path?: undefined; viewBox?: undefined } {
  const commands: string[] = []
  let currentX = 0
  let currentY = 0
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  const OPS = pdfjs?.OPS || {
    moveTo: 21,
    lineTo: 22,
    curveTo: 23,
    closePath: 25,
  }

  for (let i = 0; i < operatorList.fnArray.length; i++) {
    const op = operatorList.fnArray[i]
    const args = operatorList.argsArray[i]

    switch (op) {
      case OPS.moveTo:
        currentX = args[0]
        currentY = viewport.height - args[1]
        commands.push(`M ${currentX} ${currentY}`)
        minX = Math.min(minX, currentX)
        minY = Math.min(minY, currentY)
        maxX = Math.max(maxX, currentX)
        maxY = Math.max(maxY, currentY)
        break

      case OPS.lineTo:
        currentX = args[0]
        currentY = viewport.height - args[1]
        commands.push(`L ${currentX} ${currentY}`)
        minX = Math.min(minX, currentX)
        minY = Math.min(minY, currentY)
        maxX = Math.max(maxX, currentX)
        maxY = Math.max(maxY, currentY)
        break

      case OPS.curveTo:
        const x1 = args[0]
        const y1 = viewport.height - args[1]
        const x2 = args[2]
        const y2 = viewport.height - args[3]
        currentX = args[4]
        currentY = viewport.height - args[5]
        commands.push(`C ${x1} ${y1} ${x2} ${y2} ${currentX} ${currentY}`)
        minX = Math.min(minX, x1, x2, currentX)
        minY = Math.min(minY, y1, y2, currentY)
        maxX = Math.max(maxX, x1, x2, currentX)
        maxY = Math.max(maxY, y1, y2, currentY)
        break

      case OPS.closePath:
        commands.push('Z')
        break
    }
  }

  if (commands.length === 0) {
    return {}
  }

  const path = commands.join(' ')
  const viewBox = {
    x: minX,
    y: minY,
    width: maxX - minX || 1,
    height: maxY - minY || 1,
  }

  return { path, viewBox }
}

/**
 * Render PDF page as image (fallback for raster content)
 */
async function renderPageAsImage(
  page: any,
  viewport: any
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height

    const context = canvas.getContext('2d')
    if (!context) return null

    await page.render({
      canvasContext: context,
      viewport: viewport,
    }).promise

    // Convert to transparent PNG
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      if (r > 240 && g > 240 && b > 240) {
        data[i + 3] = 0
      }
    }

    context.putImageData(imageData, 0, 0)
    const dataUrl = canvas.toDataURL('image/png')

    return {
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    }
  } catch (error) {
    console.error('Error rendering PDF page as image:', error)
    return null
  }
}
