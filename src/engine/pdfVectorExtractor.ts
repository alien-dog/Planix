/**
 * PDF vector extraction module
 * Extracts vector paths and images from PDF files
 */

// Lazy load PDF.js to avoid blocking initial render
let pdfjsLib: any = null

async function loadPdfJs() {
  if (pdfjsLib) return pdfjsLib
  
  try {
    // @ts-ignore - pdfjs-dist types may not be perfect
    pdfjsLib = await import('pdfjs-dist')
    
    // Configure PDF.js worker
    if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
      // Use local worker or CDN
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`
    }
    
    return pdfjsLib
  } catch (error) {
    console.error('Failed to load PDF.js:', error)
    throw new Error('PDF.js library failed to load. Please check your internet connection.')
  }
}

export interface ExtractedGeometry {
  svgPath?: string
  viewBox?: { x: number; y: number; width: number; height: number }
  imageData?: string  // Data URL
  imageDimensions?: { width: number; height: number }
  dimensions?: { width: number; depth: number }  // mm, extracted from text
}

/**
 * Extract geometry from PDF file
 */
export async function extractGeometryFromPDF(
  file: File
): Promise<ExtractedGeometry> {
  // Lazy load PDF.js
  const pdfjs = await loadPdfJs()
  
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise

  const result: ExtractedGeometry = {}

  // Process first page (MVP: assume equipment drawing is on first page)
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 2.0 })

  // Extract text to find dimensions
  const textContent = await page.getTextContent()
  const dimensions = extractDimensionsFromText(textContent.items)
  if (dimensions) {
    result.dimensions = dimensions
  }

  // Extract vector paths
  const operatorList = await page.getOperatorList()
  const svgPath = extractSVGPathFromOperators(operatorList, viewport, pdfjs)
  if (svgPath.path) {
    result.svgPath = svgPath.path
    result.viewBox = svgPath.viewBox
  }

  // If no vector paths, try extracting as image
  if (!result.svgPath) {
    const imageData = await renderPageAsImage(page, viewport)
    if (imageData) {
      result.imageData = imageData.dataUrl
      result.imageDimensions = {
        width: imageData.width,
        height: imageData.height,
      }
    }
  }

  return result
}

/**
 * Extract dimensions from PDF text content
 * Looks for patterns like "600mm x 500mm" or "60cm x 50cm"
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

  // PDF.js operator constants (fallback if not available)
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
        currentY = viewport.height - args[1] // Flip Y
        commands.push(`M ${currentX} ${currentY}`)
        minX = Math.min(minX, currentX)
        minY = Math.min(minY, currentY)
        maxX = Math.max(maxX, currentX)
        maxY = Math.max(maxY, currentY)
        break

      // @ts-ignore
      case OPS.lineTo:
        currentX = args[0]
        currentY = viewport.height - args[1]
        commands.push(`L ${currentX} ${currentY}`)
        minX = Math.min(minX, currentX)
        minY = Math.min(minY, currentY)
        maxX = Math.max(maxX, currentX)
        maxY = Math.max(maxY, currentY)
        break

      // @ts-ignore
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

      // @ts-ignore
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
    
    // Make white background transparent
    const data = imageData.data
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      
      // If pixel is white/light, make transparent
      if (r > 240 && g > 240 && b > 240) {
        data[i + 3] = 0 // Alpha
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
