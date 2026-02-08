import React, { useState } from 'react'
import RectangularLayoutSidebar from './components/RectangularLayoutSidebar'
import RectangularLayoutCanvas from './components/RectangularLayoutCanvas'
import BarLayoutSidebar from './components/BarLayoutSidebar'
import BarLayoutCanvas from './components/BarLayoutCanvas'
import './App.css'

type LayoutMode = 'site' | 'bar'

function App() {
  const [mode, setMode] = useState<LayoutMode>('site')

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw' }}>
      {mode === 'site' ? <RectangularLayoutSidebar /> : <BarLayoutSidebar />}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {mode === 'site' ? <RectangularLayoutCanvas /> : <BarLayoutCanvas />}
      </div>
      {/* Mode switcher button */}
      <button
        onClick={() => setMode(mode === 'site' ? 'bar' : 'site')}
        style={{
          position: 'fixed',
          top: '10px',
          right: '10px',
          padding: '8px 16px',
          backgroundColor: '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          zIndex: 1000,
        }}
      >
        {mode === 'site' ? '切换到吧台布局' : '切换到场地布局'}
      </button>
    </div>
  )
}

export default App
