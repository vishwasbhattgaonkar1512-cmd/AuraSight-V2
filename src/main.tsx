import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

import { HubScreen } from './ui/screens/HubScreen/HubScreen'
import { FaceScreeningScreen } from './ui/screens/FaceScreeningScreen/FaceScreeningScreen'
import { QRPassportScreen } from './ui/screens/QRPassportScreen/QRPassportScreen'
import { QRScanScreen } from './ui/screens/QRScanScreen/QRScanScreen'
import { MotorTappingScreen } from './ui/screens/MotorTappingScreen/MotorTappingScreen'
import { SpeechScreeningScreen } from './ui/screens/SpeechScreeningScreen/SpeechScreeningScreen'
import { CognitiveScreeningScreen } from './ui/screens/CognitiveScreeningScreen/CognitiveScreeningScreen'
import { OCRScreeningScreen } from './ui/screens/OCRScreeningScreen/OCRScreeningScreen'
import { SkinScreeningScreen } from './ui/screens/SkinScreeningScreen/SkinScreeningScreen'
import { GaitScreeningScreen } from './ui/screens/GaitScreeningScreen/GaitScreeningScreen'
import { ResultsScreen } from './ui/screens/ResultsScreen/ResultsScreen'
import { HistoryScreen } from './ui/screens/HistoryScreen/HistoryScreen'
import {
  IconQrCode, IconScan, IconCheck,
  IconHub, IconHistory, IconChevronLeft
} from './ui/components/Icons'

type Route = 'hub' | 'face' | 'motor' | 'speech' | 'gait' | 'cognitive' | 'results' | 'history' | 'share' | 'scan' | 'ocr' | 'skin';

// Keep only important sections in the top navigation (responsive 5 items on mobile)
const NAV_ITEMS: { id: Route; label: string; Icon: React.ComponentType<any> }[] = [
  { id: 'hub',       label: 'Hub',       Icon: IconHub       },
  { id: 'results',   label: 'Results',   Icon: IconCheck     },
  { id: 'history',   label: 'History',   Icon: IconHistory   },
  { id: 'share',     label: 'Passport',  Icon: IconQrCode    },
  { id: 'scan',      label: 'Scan QR',   Icon: IconScan      },
];

const SEQUENCE_STEPS: Route[] = ['face', 'motor', 'speech', 'gait', 'cognitive'];

const ASSESSMENT_TITLES: Record<string, string> = {
  face: 'Face Check',
  motor: 'Finger Tapping',
  speech: 'Speech Check',
  gait: 'Walk Test',
  cognitive: 'Memory & Reaction',
  skin: 'Skin Tracker',
  ocr: 'Medical Report OCR'
};

function App() {
  const [route, setRoute] = useState<Route>('hub');
  const [resultsRefreshKey, setResultsRefreshKey] = useState(0);
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string | undefined>(undefined);

  // Multi-test sequence state
  const [sequenceState, setSequenceState] = useState<{ isActive: boolean; stepIndex: number }>({
    isActive: false,
    stepIndex: 0
  });

  const handleStartSequence = () => {
    setSequenceState({ isActive: true, stepIndex: 0 });
    setSelectedHistoryDate(undefined);
    setRoute('face');
  };

  const handleCancelSequence = () => {
    setSequenceState({ isActive: false, stepIndex: 0 });
  };

  const handleAssessmentProceed = () => {
    if (sequenceState.isActive) {
      const nextIndex = sequenceState.stepIndex + 1;
      if (nextIndex < SEQUENCE_STEPS.length) {
        setSequenceState({ isActive: true, stepIndex: nextIndex });
        setRoute(SEQUENCE_STEPS[nextIndex]);
      } else {
        // Sequence completed! Final step navigates to unified Results
        setSequenceState({ isActive: false, stepIndex: 0 });
        setSelectedHistoryDate(undefined);
        setResultsRefreshKey(k => k + 1);
        setRoute('results');
      }
    } else {
      // Individual assessment finished: navigate to Results
      setSelectedHistoryDate(undefined);
      setResultsRefreshKey(k => k + 1);
      setRoute('results');
    }
  };

  const handleSelectHistorySession = (dateKey: string) => {
    setSelectedHistoryDate(dateKey);
    setResultsRefreshKey(k => k + 1);
    setRoute('results');
  };

  const handleNavClick = (id: Route) => {
    // If navigating away manually, exit sequence mode
    if (sequenceState.isActive && id !== route) {
      setSequenceState({ isActive: false, stepIndex: 0 });
    }
    if (id === 'results') {
      setSelectedHistoryDate(undefined);
      setResultsRefreshKey(k => k + 1);
    }
    setRoute(id);
  };

  const isAssessmentRoute = ['face', 'motor', 'speech', 'gait', 'cognitive', 'skin', 'ocr'].includes(route);

  return (
    <div className="flex-col" style={{ minHeight: '100svh', background: 'var(--bg)' }}>
      {/* ── Responsive Top Navigation Bar ── */}
      <nav className="nav-strip" role="navigation" aria-label="Main sections">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          // Highlight Hub if viewing an assessment launched from Hub
          const active = id === 'hub' ? (route === 'hub' || isAssessmentRoute) : route === id;
          return (
            <button
              key={id}
              className={`nav-pill${active ? ' active' : ''}`}
              onClick={() => handleNavClick(id)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} color={active ? 'var(--primary)' : 'var(--text-muted)'} strokeWidth={active ? 2 : 1.5} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── Sequence Coordination Banner (when running multi-test sequence) ── */}
      {sequenceState.isActive && (
        <div
          style={{
            background: 'var(--bg-card)',
            borderBottom: '1.5px solid var(--border)',
            padding: '10px 16px',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          <div
            style={{
              maxWidth: 540,
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="ev-chip high" style={{ fontSize: 11, padding: '2px 8px' }}>
                Step {sequenceState.stepIndex + 1} of {SEQUENCE_STEPS.length}
              </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-heading)' }}>
                {ASSESSMENT_TITLES[SEQUENCE_STEPS[sequenceState.stepIndex]] || 'Assessment'}
              </span>
            </div>
            <button
              className="btn-ghost"
              onClick={handleCancelSequence}
              style={{ fontSize: 12, padding: '4px 8px', minHeight: 30 }}
            >
              Exit Sequence
            </button>
          </div>
        </div>
      )}

      {/* ── Sub-header Breadcrumb when running an individual assessment ── */}
      {!sequenceState.isActive && isAssessmentRoute && (
        <div
          style={{
            background: 'var(--bg-card)',
            borderBottom: '1.5px solid var(--border)',
            padding: '8px 16px',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          <div
            style={{
              maxWidth: 540,
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <button
              className="btn-ghost"
              onClick={() => setRoute('hub')}
              style={{ padding: '4px 8px', fontSize: 13, gap: 4, minHeight: 32 }}
            >
              <IconChevronLeft size={16} /> Back to Hub
            </button>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
              {ASSESSMENT_TITLES[route] || 'Assessment'}
            </span>
          </div>
        </div>
      )}

      {/* ── Screen Content ── */}
      <main className="flex-1">
        {route === 'hub' && (
          <HubScreen
            onStartSequence={handleStartSequence}
            onSelectModule={(mod) => {
              setSequenceState({ isActive: false, stepIndex: 0 });
              setRoute(mod as Route);
            }}
            onNavigateToResults={() => {
              setSelectedHistoryDate(undefined);
              setResultsRefreshKey(k => k + 1);
              setRoute('results');
            }}
            onNavigateToHistory={() => setRoute('history')}
            onNavigateToShare={() => setRoute('share')}
          />
        )}
        {route === 'results' && (
          <ResultsScreen
            key={resultsRefreshKey}
            dateKey={selectedHistoryDate}
            onNavigateToShareQR={() => setRoute('share')}
            onBackToHistory={() => {
              setSelectedHistoryDate(undefined);
              setRoute('history');
            }}
          />
        )}
        {route === 'history' && (
          <HistoryScreen
            onSelectSession={handleSelectHistorySession}
            onNavigateToHub={() => setRoute('hub')}
          />
        )}
        {route === 'face' && (
          <FaceScreeningScreen
            onProceed={handleAssessmentProceed}
            isSequence={sequenceState.isActive}
          />
        )}
        {route === 'motor' && (
          <MotorTappingScreen
            onProceed={handleAssessmentProceed}
            isSequence={sequenceState.isActive}
          />
        )}
        {route === 'speech' && (
          <SpeechScreeningScreen
            onProceed={handleAssessmentProceed}
            isSequence={sequenceState.isActive}
          />
        )}
        {route === 'gait' && (
          <GaitScreeningScreen
            onProceed={handleAssessmentProceed}
            isSequence={sequenceState.isActive}
          />
        )}
        {route === 'cognitive' && (
          <CognitiveScreeningScreen
            onProceed={handleAssessmentProceed}
            isSequence={sequenceState.isActive}
          />
        )}
        {route === 'skin' && (
          <SkinScreeningScreen
            onProceed={handleAssessmentProceed}
          />
        )}
        {route === 'ocr' && (
          <OCRScreeningScreen
            onProceed={handleAssessmentProceed}
          />
        )}
        {route === 'share' && <QRPassportScreen />}
        {route === 'scan'  && <QRScanScreen />}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
