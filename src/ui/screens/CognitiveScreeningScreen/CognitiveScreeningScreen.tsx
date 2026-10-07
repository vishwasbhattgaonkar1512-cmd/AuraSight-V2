import { useState, useRef, useEffect, useCallback } from 'react';
import { CognitiveModule } from '../../../modules/cognitive/cognitiveModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';

const TOTAL_TRIALS = 10;
const TIMEOUT_MS = 3000;
const INTER_TRIAL_MS = 500;

export function CognitiveScreeningScreen() {
  const [testState, setTestState] = useState<'idle' | 'running' | 'done'>('idle');
  const [currentTrial, setCurrentTrial] = useState(0);
  const [currentColor, setCurrentColor] = useState<'BLUE' | 'ORANGE' | null>(null);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Color Match Task: Tap the button matching the square color as fast as possible.');

  const trialsRef = useRef<any[]>([]);
  const trialStartTimeRef = useRef<number>(0);
  const timeoutRef = useRef<any>(null);
  const interTrialRef = useRef<any>(null);

  const startNextTrial = useCallback((trialIdx: number) => {
    setCurrentColor(null);
    setStatusMsg(`Trial ${trialIdx + 1} of ${TOTAL_TRIALS}`);

    // Random delay before showing color (500ms to 1500ms)
    const delay = INTER_TRIAL_MS + Math.random() * 1000;
    
    interTrialRef.current = setTimeout(() => {
      const color = Math.random() > 0.5 ? 'BLUE' : 'ORANGE';
      setCurrentColor(color);
      trialStartTimeRef.current = performance.now();
      
      // Enforce max wait time per trial
      timeoutRef.current = setTimeout(() => {
        recordResponse(color, 'TIMEOUT', TIMEOUT_MS, trialIdx);
      }, TIMEOUT_MS);
      
    }, delay);
  }, []);

  const startGame = () => {
    if (testState !== 'idle') return;
    trialsRef.current = [];
    setResults(null);
    setTestState('running');
    setCurrentTrial(0);
    startNextTrial(0);
  };

  const handleTap = (givenAnswer: string) => {
    if (testState !== 'running' || !currentColor) return;
    
    // Clear the timeout so we don't trigger the auto-fail
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    
    const rt = performance.now() - trialStartTimeRef.current;
    recordResponse(currentColor, givenAnswer, rt, currentTrial);
  };

  const recordResponse = (expectedAnswer: string, givenAnswer: string, rt: number, trialIdx: number) => {
    trialsRef.current.push({
      expectedAnswer,
      givenAnswer,
      reactionTimeMs: rt
    });

    if (trialIdx + 1 >= TOTAL_TRIALS) {
      finishGame();
    } else {
      setCurrentTrial(trialIdx + 1);
      startNextTrial(trialIdx + 1);
    }
  };

  const finishGame = async () => {
    setTestState('done');
    setCurrentColor(null);
    setStatusMsg('Test complete. Analyzing...');
    
    try {
      const cogModule = new CognitiveModule();
      // Map to RawSignal
      const signals = trialsRef.current.map(t => ({ timestamp: Date.now(), data: t }));
      
      const quality = await cogModule.checkQuality(signals);
      if (!quality.passed) {
        setStatusMsg(`Quality Check Failed: ${quality.reason}`);
        // Save failed result
        const resultDoc = {
          sessionId: Date.now(),
          moduleId: 'cognitive',
          timestamp: Date.now(),
          qualityScore: quality.score,
          qualityPassed: quality.passed,
          trustTier: 'insufficient',
          confidenceScore: 0,
          explanation: quality.reason,
          features: []
        };
        const repo = new StorageRepository();
        await repo.saveResult(resultDoc as any);
        setResults(resultDoc);
        return;
      }
      
      const features = await cogModule.extractFeatures(signals);
      
      let baselineComparison: any = null;
      if (quality.passed) {
        const baselineEngine = new BaselineEngine();
        const profileId = 1; // TODO: Hardcoded profileId simplification
        const currentRaw = {
          errorRate: features.find((f: any) => f.id === 'errorRate')?.value || 0,
          meanReactionTime: features.find((f: any) => f.id === 'meanReactionTime')?.value || 0,
        };
        baselineComparison = await baselineEngine.compareToBaseline(profileId, 'cognitive', currentRaw);
      }
      
      const trust = await cogModule.evaluate(quality, features, baselineComparison);
      
      const resultDoc = {
        isProvisionalBaseline: baselineComparison ? baselineComparison.isProvisionalBaseline : false,
        deltas: baselineComparison ? baselineComparison.deltas : undefined,
        sessionId: Date.now(),
        moduleId: 'cognitive',
        timestamp: Date.now(),
        qualityScore: quality.score,
        qualityPassed: quality.passed,
        trustTier: trust.tier,
        confidenceScore: trust.confidenceScore,
        explanation: quality.reason,
        features: features
      };
      
      const repo = new StorageRepository();
      await repo.saveResult(resultDoc as any);
      setResults(resultDoc);
      setStatusMsg('Analysis saved successfully.');
    } catch (err: any) {
      console.error(err);
      setStatusMsg(`Error analyzing task: ${err.message}`);
    }
  };

  const handleReset = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (interTrialRef.current) clearTimeout(interTrialRef.current);
    setTestState('idle');
    setResults(null);
    setStatusMsg('Color Match Task: Tap the button matching the square color as fast as possible.');
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (interTrialRef.current) clearTimeout(interTrialRef.current);
    };
  }, []);

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif', textAlign: 'center' }}>
      <h2>Cognitive Screening</h2>
      <p style={{ color: '#555', marginBottom: '20px', minHeight: '40px' }}>{statusMsg}</p>
      
      {testState === 'idle' && (
        <button 
          onClick={startGame}
          style={{ padding: '15px 30px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '8px', fontSize: '20px', cursor: 'pointer' }}
        >
          START TEST
        </button>
      )}

      {testState === 'running' && (
        <div>
          <div style={{ 
            width: '200px', 
            height: '200px', 
            margin: '0 auto 30px auto', 
            borderRadius: '16px',
            background: currentColor === 'BLUE' ? '#1976D2' : currentColor === 'ORANGE' ? '#F57C00' : '#E0E0E0',
            transition: currentColor ? 'none' : 'background 0.2s',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }} />
          
          <div style={{ display: 'flex', justifyContent: 'center', gap: '20px' }}>
            <button 
              onPointerDown={() => handleTap('BLUE')}
              disabled={!currentColor}
              style={{ 
                flex: 1, padding: '20px', background: '#1976D2', color: 'white', border: 'none', borderRadius: '8px', fontSize: '20px',
                opacity: currentColor ? 1 : 0.5, cursor: currentColor ? 'pointer' : 'default', touchAction: 'none'
              }}
            >
              BLUE
            </button>
            <button 
              onPointerDown={() => handleTap('ORANGE')}
              disabled={!currentColor}
              style={{ 
                flex: 1, padding: '20px', background: '#F57C00', color: 'white', border: 'none', borderRadius: '8px', fontSize: '20px',
                opacity: currentColor ? 1 : 0.5, cursor: currentColor ? 'pointer' : 'default', touchAction: 'none'
              }}
            >
              ORANGE
            </button>
          </div>
        </div>
      )}

      {testState === 'done' && results && (
        <div style={{ textAlign: 'left' }}>
          <div style={{ marginTop: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '8px', fontSize: '12px', overflowX: 'auto' }}>
            <h3>Analysis Results (JSON)</h3>
            <pre>{JSON.stringify(results, null, 2)}</pre>
          </div>
          <button 
            onClick={handleReset}
            style={{ marginTop: '20px', padding: '10px 20px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', width: '100%' }}
          >
            Run Test Again
          </button>
        </div>
      )}
    </div>
  );
}