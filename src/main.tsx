import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

import { FaceScreeningScreen } from './ui/screens/FaceScreeningScreen/FaceScreeningScreen'
import { QRPassportScreen } from './ui/screens/QRPassportScreen/QRPassportScreen'
import { QRScanScreen } from './ui/screens/QRScanScreen/QRScanScreen'
import { MotorTappingScreen } from './ui/screens/MotorTappingScreen/MotorTappingScreen'
import { SpeechScreeningScreen } from './ui/screens/SpeechScreeningScreen/SpeechScreeningScreen'
import { CognitiveScreeningScreen } from './ui/screens/CognitiveScreeningScreen/CognitiveScreeningScreen'
import { OCRScreeningScreen } from './ui/screens/OCRScreeningScreen/OCRScreeningScreen'
import { SkinScreeningScreen } from './ui/screens/SkinScreeningScreen/SkinScreeningScreen'
import { GaitScreeningScreen } from './ui/screens/GaitScreeningScreen/GaitScreeningScreen'
import { XAIExplainerScreen } from './ui/screens/XAIExplainerScreen/XAIExplainerScreen'
import { ResultsScreen } from './ui/screens/ResultsScreen/ResultsScreen'

function App() {
  const [route, setRoute] = useState<'results' | 'face' | 'share' | 'scan' | 'motor' | 'speech' | 'cognitive' | 'ocr' | 'skin' | 'gait' | 'xai'>('results');
  const [resultsRefreshKey, setResultsRefreshKey] = useState(0);
  
  const navStyle = { padding: '10px 20px', background: '#333', color: 'white', border: 'none', cursor: 'pointer', marginRight: '5px' };
  
  return (
    <div style={{ background: '#f0f0f0', minHeight: '100vh' }}>
       <div style={{ padding: '10px', background: '#222', textAlign: 'center' }}>
          <button style={navStyle} onClick={() => { setRoute('results'); setResultsRefreshKey(k => k + 1); }}>Today's Results</button>
          <button style={navStyle} onClick={() => setRoute('face')}>Face Screening</button>
          <button style={navStyle} onClick={() => setRoute('share')}>Share QR</button>
          <button style={navStyle} onClick={() => setRoute('scan')}>Scan QR</button>
          <button style={navStyle} onClick={() => setRoute('motor')}>Motor Tapping</button>
          <button style={navStyle} onClick={() => setRoute('speech')}>Speech Screening</button>
          <button style={navStyle} onClick={() => setRoute('cognitive')}>Cognitive Screening</button>
          <button style={navStyle} onClick={() => setRoute('ocr')}>Medical OCR</button>
          <button style={navStyle} onClick={() => setRoute('skin')}>Skin Tracker</button>
          <button style={navStyle} onClick={() => setRoute('gait')}>Gait Screening</button>
          <button style={navStyle} onClick={() => setRoute('xai')}>AI Summary</button>
       </div>
       {route === 'results' && <ResultsScreen key={resultsRefreshKey} onNavigateToShareQR={() => setRoute('share')} />}
       {route === 'face' && <FaceScreeningScreen />}
       {route === 'share' && <QRPassportScreen />}
       {route === 'scan' && <QRScanScreen />}
       {route === 'motor' && <MotorTappingScreen />}
       {route === 'speech' && <SpeechScreeningScreen />}
       {route === 'cognitive' && <CognitiveScreeningScreen />}
       {route === 'ocr' && <OCRScreeningScreen />}
       {route === 'skin' && <SkinScreeningScreen />}
       {route === 'gait' && <GaitScreeningScreen />}
       {route === 'xai' && <XAIExplainerScreen />}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

