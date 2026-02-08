/**
 * OpenCV.js loader utility
 * Handles loading and initialization of OpenCV.js
 */

declare global {
  interface Window {
    cv: any
  }
}

let opencvReady = false
let opencvLoading = false
const opencvReadyCallbacks: Array<() => void> = []

/**
 * Wait for OpenCV.js to be ready
 */
export function waitForOpenCV(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (opencvReady && window.cv) {
      resolve()
      return
    }

    if (opencvLoading) {
      opencvReadyCallbacks.push(() => resolve())
      return
    }

    // Check if OpenCV is already loaded
    if (window.cv && window.cv.Mat) {
      opencvReady = true
      resolve()
      return
    }

    // Wait for script to load
    opencvLoading = true
    const checkInterval = setInterval(() => {
      if (window.cv && window.cv.Mat) {
        opencvReady = true
        opencvLoading = false
        clearInterval(checkInterval)
        opencvReadyCallbacks.forEach(cb => cb())
        opencvReadyCallbacks.length = 0
        resolve()
      }
    }, 100)

    // Timeout after 30 seconds
    setTimeout(() => {
      if (!opencvReady) {
        clearInterval(checkInterval)
        opencvLoading = false
        reject(new Error('OpenCV.js failed to load within 30 seconds'))
      }
    }, 30000)
  })
}

// Global callback for OpenCV.js ready
if (typeof window !== 'undefined') {
  (window as any).onOpenCvReady = () => {
    if (window.cv && window.cv.Mat) {
      opencvReady = true
      opencvLoading = false
      opencvReadyCallbacks.forEach(cb => cb())
      opencvReadyCallbacks.length = 0
    }
  }
}
