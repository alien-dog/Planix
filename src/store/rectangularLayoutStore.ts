/**
 * Zustand store for rectangular layout
 */

import { create } from 'zustand'
import type {
  SiteConfig,
  ZoneConfig,
  Equipment,
  LayoutResult,
} from '../types/layout'

interface RectangularLayoutState {
  // Site configuration
  site: SiteConfig | null
  
  // Site shape (imported image/PDF) - visual reference only
  siteShapeImage: string | null  // Image URL or data URL
  siteShapeBounds: { width: number; height: number } | null  // Pixel dimensions
  siteBoundary: Array<{ x: number; y: number }> | null  // Extracted boundary points in pixels
  
  // Zone configuration
  zoneConfig: ZoneConfig
  
  // Equipment library
  equipment: Equipment[]
  
  // Generated layout
  layout: LayoutResult | null

  // Actions
  setSite: (site: SiteConfig) => void
  setSiteShape: (imageUrl: string, bounds: { width: number; height: number }, boundary?: Array<{ x: number; y: number }>) => void
  setSiteBoundary: (boundary: Array<{ x: number; y: number }> | null) => void
  clearSiteShape: () => void
  setZoneConfig: (config: ZoneConfig) => void
  setEquipment: (equipment: Equipment[]) => void
  addEquipment: (equipment: Equipment) => void
  updateEquipment: (id: string, updates: Partial<Equipment>) => void
  removeEquipment: (id: string) => void
  setLayout: (layout: LayoutResult) => void
  reset: () => void
}

const defaultZoneConfig: ZoneConfig = {
  barDepth: 1200,
  kitchenDepth: 1800,
  corridorWidth: 1200,
  equipmentGap: 100,
}

const initialState = {
  site: null,
  siteShapeImage: null,
  siteShapeBounds: null,
  siteBoundary: null,
  zoneConfig: defaultZoneConfig,
  equipment: [],
  layout: null,
}

export const useRectangularLayoutStore = create<RectangularLayoutState>((set) => ({
  ...initialState,

  setSite: (site) => set({ site }),
  setSiteShape: (imageUrl, bounds, boundary) => set({ 
    siteShapeImage: imageUrl, 
    siteShapeBounds: bounds,
    siteBoundary: boundary || null,
  }),
  setSiteBoundary: (boundary) => set({ siteBoundary: boundary }),
  clearSiteShape: () => set({ siteShapeImage: null, siteShapeBounds: null, siteBoundary: null }),
  setZoneConfig: (config) => set({ zoneConfig: config }),
  setEquipment: (equipment) => set({ equipment }),
  addEquipment: (equipment) => set((state) => ({
    equipment: [...state.equipment, equipment],
  })),
  updateEquipment: (id, updates) => set((state) => ({
    equipment: state.equipment.map(eq =>
      eq.id === id ? { ...eq, ...updates } : eq
    ),
  })),
  removeEquipment: (id) => set((state) => ({
    equipment: state.equipment.filter(eq => eq.id !== id),
  })),
  setLayout: (layout) => set({ layout }),
  reset: () => set(initialState),
}))
