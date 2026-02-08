/**
 * Zustand store for bar layout
 */

import { create } from 'zustand'
import type { BarLayoutConfig, BarEquipment, BarLayoutResult } from '../types/barLayout'

interface BarLayoutState {
  // Bar configuration
  config: BarLayoutConfig
  
  // Equipment library (extracted from PDF)
  equipment: BarEquipment[]
  
  // Generated layout
  layout: BarLayoutResult | null

  // Actions
  setConfig: (config: BarLayoutConfig) => void
  setEquipment: (equipment: BarEquipment[]) => void
  addEquipment: (equipment: BarEquipment) => void
  updateEquipment: (id: string, updates: Partial<BarEquipment>) => void
  removeEquipment: (id: string) => void
  setLayout: (layout: BarLayoutResult) => void
  reset: () => void
}

const defaultConfig: BarLayoutConfig = {
  barWidth: 5000,
  barDepth: 2000,
  equipmentGap: 100,
}

const initialState = {
  config: defaultConfig,
  equipment: [],
  layout: null,
}

export const useBarLayoutStore = create<BarLayoutState>((set) => ({
  ...initialState,

  setConfig: (config) => set({ config }),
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
