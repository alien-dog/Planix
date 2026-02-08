/**
 * Zustand store for layout state
 */

import { create } from 'zustand'
import type { Point, Rectangle } from '../types/geometry'
import type { Equipment, PlacedEquipment } from '../types/equipment'
import type { LayoutResult } from '../engine/layoutEngine'

interface LayoutState {
  // Equipment libraries
  barEquipment: Equipment[]
  kitchenEquipment: Equipment[]

  // Boundary (in millimeters)
  boundary: Point[] | null
  
  // Scale: millimeters per pixel
  scale: number | null

  // Generated layout
  layout: LayoutResult | null

  // Actions
  setBarEquipment: (equipment: Equipment[]) => void
  setKitchenEquipment: (equipment: Equipment[]) => void
  setBoundary: (boundary: Point[]) => void
  setScale: (scale: number) => void
  setLayout: (layout: LayoutResult) => void
  reset: () => void
}

const initialState = {
  barEquipment: [],
  kitchenEquipment: [],
  boundary: null,
  scale: null,
  layout: null,
}

export const useLayoutStore = create<LayoutState>((set) => ({
  ...initialState,

  setBarEquipment: (equipment) => set({ barEquipment: equipment }),
  setKitchenEquipment: (equipment) => set({ kitchenEquipment: equipment }),
  setBoundary: (boundary) => set({ boundary }),
  setScale: (scale) => set({ scale }),
  setLayout: (layout) => set({ layout }),
  reset: () => set(initialState),
}))
