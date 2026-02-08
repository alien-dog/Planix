/**
 * Image cropping utilities
 * Removes white/transparent padding from images
 */

/**
 * Find the bounding box of non-transparent/non-white content in an image
 * Returns { x, y, width, height } or null if image is empty
 */
export function findContentBounds(
  imageData: ImageData,
  whiteThreshold: number = 240
): { x: number; y: number; width: number; height: number } | null {
  const data = imageData.data
  const width = imageData.width
  const height = imageData.height

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  // Find bounds of non-white/non-transparent pixels
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]
      const a = data[idx + 3]

      // Check if pixel is not transparent and not white
      const isWhite = r > whiteThreshold && g > whiteThreshold && b > whiteThreshold
      const isTransparent = a < 10

      if (!isWhite && !isTransparent) {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null // No content found
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  }
}

/**
 * Crop image to remove white/transparent padding
 * Returns cropped image as data URL
 */
export async function cropImagePadding(
  imageUrl: string,
  whiteThreshold: number = 240
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        // Create source canvas
        const sourceCanvas = document.createElement('canvas')
        sourceCanvas.width = img.width
        sourceCanvas.height = img.height
        const sourceCtx = sourceCanvas.getContext('2d')
        if (!sourceCtx) {
          reject(new Error('Could not get canvas context'))
          return
        }

        sourceCtx.drawImage(img, 0, 0)

        // Get image data and find content bounds
        const imageData = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height)
        const bounds = findContentBounds(imageData, whiteThreshold)

        if (!bounds) {
          // No content found, return original
          resolve({
            dataUrl: imageUrl,
            width: img.width,
            height: img.height,
          })
          return
        }

        // Create cropped canvas
        const croppedCanvas = document.createElement('canvas')
        croppedCanvas.width = bounds.width
        croppedCanvas.height = bounds.height
        const croppedCtx = croppedCanvas.getContext('2d')
        if (!croppedCtx) {
          reject(new Error('Could not get cropped canvas context'))
          return
        }

        // Draw cropped region
        croppedCtx.drawImage(
          sourceCanvas,
          bounds.x,
          bounds.y,
          bounds.width,
          bounds.height,
          0,
          0,
          bounds.width,
          bounds.height
        )

        const dataUrl = croppedCanvas.toDataURL('image/png')

        resolve({
          dataUrl,
          width: bounds.width,
          height: bounds.height,
        })
      } catch (error) {
        reject(error)
      }
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = imageUrl
  })
}
