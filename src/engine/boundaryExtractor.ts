/**
 * Boundary extraction from PDF and images
 * Extracts boundary polygon from PDF or image files
 */

import { extractGeometryFromPDF } from './pdfVectorExtractor'
import { waitForOpenCV } from './opencvLoader'

export interface BoundaryExtractionResult {
  points: Array<{ x: number; y: number }>
  source: 'PDF' | 'IMAGE' | 'JSON'
}

/**
 * Extract boundary from PDF file
 * Uses the same PDF processing as equipment extraction
 */
export async function extractBoundaryFromPDF(file: File): Promise<BoundaryExtractionResult> {
  try {
    const extracted = await extractGeometryFromPDF(file)
    
    // If PDF has vector paths, try to extract boundary from them
    if (extracted.svgPath && extracted.viewBox) {
      // Convert SVG path to boundary points
      // This is a simplified approach - for production, parse SVG path properly
      const points = extractPointsFromSVGPath(extracted.svgPath, extracted.viewBox)
      if (points.length >= 3) {
        return {
          points,
          source: 'PDF',
        }
      }
    }
    
    // If no vector paths, extract from image
    if (extracted.imageData) {
      const points = await extractBoundaryFromImage(extracted.imageData)
      return {
        points,
        source: 'PDF',
      }
    }
    
    throw new Error('Could not extract boundary from PDF')
  } catch (error) {
    throw new Error(`Failed to extract boundary from PDF: ${(error as Error).message}`)
  }
}

/**
 * Extract boundary from image file (PNG, JPG, etc.)
 * Returns points in pixel coordinates (user will input dimensions manually)
 */
export async function extractBoundaryFromImageFile(file: File): Promise<BoundaryExtractionResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const imageUrl = event.target?.result as string
        
        // Get image dimensions in pixels
        const img = new Image()
        img.onload = async () => {
          try {
            // Extract boundary in pixel coordinates
            const pixelPoints = await extractBoundaryFromImage(imageUrl)
            
            // Return pixel coordinates (will be scaled based on user input dimensions)
            resolve({
              points: pixelPoints,
              source: 'IMAGE',
            })
          } catch (error) {
            reject(error)
          }
        }
        img.onerror = () => reject(new Error('Failed to load image'))
        img.src = imageUrl
      } catch (error) {
        reject(error)
      }
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/**
 * Extract dimensions from filename
 * Format: "[5000x6000mm]_Floor.png" or "Floor_5000x6000.png"
 */
function extractDimensionsFromFilename(filename: string): { width: number; height: number } {
  // Try pattern: [5000x6000mm]
  const pattern1 = /\[(\d+)x(\d+)mm?\]/i
  const match1 = filename.match(pattern1)
  if (match1) {
    return {
      width: parseInt(match1[1], 10),
      height: parseInt(match1[2], 10),
    }
  }
  
  // Try pattern: 5000x6000 (without brackets)
  const pattern2 = /(\d+)x(\d+)/i
  const match2 = filename.match(pattern2)
  if (match2) {
    return {
      width: parseInt(match2[1], 10),
      height: parseInt(match2[2], 10),
    }
  }
  
  // Default: assume 1 pixel = 1mm (fallback)
  console.warn(`Could not extract dimensions from filename: ${filename}. Using 1:1 scale.`)
  return { width: 0, height: 0 } // Will be calculated from image size
}

/**
 * Convert pixel coordinates to millimeters
 */
function convertPixelsToMillimeters(
  pixelPoints: Array<{ x: number; y: number }>,
  imageWidthPx: number,
  imageHeightPx: number,
  realWidthMm: number,
  realHeightMm: number
): Array<{ x: number; y: number }> {
  // If dimensions not found in filename, estimate from image size
  // Assume reasonable default: 1 pixel ≈ 5mm for typical floor plans
  const scaleX = realWidthMm > 0 ? realWidthMm / imageWidthPx : imageWidthPx * 5
  const scaleY = realHeightMm > 0 ? realHeightMm / imageHeightPx : imageHeightPx * 5
  
  console.log(`Converting boundary: ${imageWidthPx}x${imageHeightPx}px → ${scaleX * imageWidthPx}x${scaleY * imageHeightPx}mm`)
  
  return pixelPoints.map(point => ({
    x: point.x * scaleX,
    y: point.y * scaleY,
  }))
}

/**
 * Extract boundary points from image using OpenCV.js
 * Uses robust thresholding and morphological operations
 */
async function extractBoundaryFromImage(imageUrl: string): Promise<Array<{ x: number; y: number }>> {
  // Wait for OpenCV.js to be ready
  await waitForOpenCV()
  
  const cv = (window as any).cv
  if (!cv) {
    throw new Error('OpenCV.js is not available')
  }

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Could not get canvas context'))
          return
        }

        ctx.drawImage(img, 0, 0)
        
        // Convert canvas to OpenCV Mat
        const src = cv.imread(canvas)
        const gray = new cv.Mat()
        cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY)
        
        // Step 1: Apply fixed threshold (THRESH_BINARY_INV, value = 200)
        // Replace adaptiveThreshold with fixed threshold
        const threshold = new cv.Mat()
        cv.threshold(gray, threshold, 200, 255, cv.THRESH_BINARY_INV)
        
        // Step 2: Apply strong morphological closing with 9x9 kernel
        const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(9, 9))
        const closed = new cv.Mat()
        cv.morphologyEx(threshold, closed, cv.MORPH_CLOSE, kernel)
        
        // Step 3: Apply dilation to merge double wall lines
        const dilated = new cv.Mat()
        cv.dilate(closed, dilated, kernel, new cv.Point(-1, -1), 2)
        
        // Step 4: Find contours - RETR_EXTERNAL only (no internal contours)
        const contours = new cv.MatVector()
        const hierarchy = new cv.Mat()
        cv.findContours(dilated, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
        
        console.log(`Found ${contours.size()} external contours`)
        
        // Step 5: Filter contours - only keep contours with area > 20% of image area
        const imageArea = img.width * img.height
        const minArea = imageArea * 0.2
        
        let largestContour: any = null
        let largestArea = 0
        let validContours = 0
        
        for (let i = 0; i < contours.size(); i++) {
          const contour = contours.get(i)
          const area = cv.contourArea(contour)
          
          if (area > minArea) {
            validContours++
            if (area > largestArea) {
              largestArea = area
              largestContour = contour
            }
          }
        }
        
        console.log(`Valid contours (area > 20%): ${validContours}, largest area: ${largestArea.toFixed(0)} (${(largestArea / imageArea * 100).toFixed(1)}% of image)`)
        
        if (!largestContour) {
          src.delete()
          gray.delete()
          threshold.delete()
          closed.delete()
          dilated.delete()
          kernel.delete()
          contours.delete()
          hierarchy.delete()
          reject(new Error('No valid boundary contour found (area < 20% of image)'))
          return
        }
        
        // Step 6: Select largest remaining contour (already selected above)
        // Step 7: Simplify polygon using approxPolyDP with epsilon = 0.02 * perimeter
        const perimeter = cv.arcLength(largestContour, true)
        const epsilon = 0.02 * perimeter
        const approx = new cv.Mat()
        cv.approxPolyDP(largestContour, approx, epsilon, true)
        
        // Step 8: Return only this polygon (no other contours)
        const points: Array<{ x: number; y: number }> = []
        for (let i = 0; i < approx.rows; i++) {
          const point = approx.intPtr(i, 0)
          points.push({ x: point[0], y: point[1] })
        }
        
        // Cleanup all OpenCV resources
        src.delete()
        gray.delete()
        threshold.delete()
        closed.delete()
        dilated.delete()
        kernel.delete()
        contours.delete()
        hierarchy.delete()
        approx.delete()
        
        if (points.length < 3) {
          reject(new Error('Simplified boundary has less than 3 points'))
          return
        }
        
        console.log(`Boundary detection complete: ${points.length} points after simplification (epsilon = ${epsilon.toFixed(1)})`)
        
        // Return only the single largest polygon - no other contours
        resolve(points)
      } catch (error) {
        reject(error)
      }
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = imageUrl
  })
}

// Old boundary detection functions removed - now using OpenCV.js

/**
 * Simplify point array by removing duplicates and closing polygon
 */
function simplifyPoints(points: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  if (points.length === 0) return []
  
  const simplified: Array<{ x: number; y: number }> = []
  const threshold = 5 // Minimum distance between points
  
  for (let i = 0; i < points.length; i++) {
    const point = points[i]
    const lastPoint = simplified[simplified.length - 1]
    
    if (!lastPoint) {
      simplified.push(point)
      continue
    }
    
    const distance = Math.sqrt(
      Math.pow(point.x - lastPoint.x, 2) + Math.pow(point.y - lastPoint.y, 2)
    )
    
    if (distance > threshold) {
      simplified.push(point)
    }
  }
  
  // Close polygon if not already closed
  if (simplified.length > 0) {
    const first = simplified[0]
    const last = simplified[simplified.length - 1]
    const distance = Math.sqrt(
      Math.pow(first.x - last.x, 2) + Math.pow(first.y - last.y, 2)
    )
    
    if (distance > threshold) {
      simplified.push({ x: first.x, y: first.y })
    }
  }
  
  return simplified
}

/**
 * Extract points from SVG path (simplified)
 * For production, use a proper SVG path parser
 */
function extractPointsFromSVGPath(
  path: string,
  viewBox: { x: number; y: number; width: number; height: number }
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = []
  
  // Simple regex to extract coordinates from SVG path
  // This is a basic implementation
  const coordPattern = /([ML])\s+([-\d.]+)\s+([-\d.]+)/gi
  let match
  
  while ((match = coordPattern.exec(path)) !== null) {
    const x = parseFloat(match[2])
    const y = parseFloat(match[3])
    points.push({ x, y })
  }
  
  // If no points found, create a rectangle from viewBox
  if (points.length === 0) {
    points.push(
      { x: viewBox.x, y: viewBox.y },
      { x: viewBox.x + viewBox.width, y: viewBox.y },
      { x: viewBox.x + viewBox.width, y: viewBox.y + viewBox.height },
      { x: viewBox.x, y: viewBox.y + viewBox.height },
      { x: viewBox.x, y: viewBox.y } // Close
    )
  }
  
  return points
}
