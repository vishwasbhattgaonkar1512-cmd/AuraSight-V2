import { useState, useRef, useEffect, useCallback } from 'react';
import { CognitiveModule } from '../../../modules/cognitive/cognitiveModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';
import { IconBrain, IconVolume, IconCheck, IconRefresh } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

const TOTAL_TRIALS = 10;
const TIMEOUT_MS = 3000;
const INTER_TRIAL_MS = 500;

export function CognitiveScreeningScreen({ onProceed, isSequence }: { onProceed?: () => void; isSequence?: boolean } = {}) {
  const [testState, setTestState] = useState<'idle' | 'running' | 'done'>('idle');
  const [currentTrial, setCurrentTrial] = useState(0);
  const [currentColor, setCurrentColor] = useState<'BLUE' | 'ORANGE' | null>(null);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Color Match Task: Tap the button matching the square color as fast as possible.');

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Touch the matching colour fast.");
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }, []);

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
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconBrain size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Memory Test</h2>
        <p className="screen-instruction">Touch the matching colour fast.</p>
        <div className="audio-hint"><IconVolume size={16} color="var(--text-muted)" />Audio is playing</div>
      </div>
      <div className={`status-bar ${testState === 'done' ? 'ok' : testState === 'running' ? 'warn' : 'info'}`} style={{ marginBottom: 'var(--space-lg)' }}>{testState === 'done' && <IconCheck size={18} />}{testState === 'running' && <IconBrain size={18} />}<span>{statusMsg}</span></div>
      {testState === 'idle' && (
        <div className="flex-col flex-1">
          <div className="card flex-col gap-md" style={{ marginBottom: 'var(--space-lg)', textAlign: 'center', alignItems: 'center' }}>
            <IconBrain size={40} color="var(--primary)" />
            <p style={{ color: 'var(--text-body)', fontSize: 17, lineHeight: 1.6 }}>A coloured square will appear. Tap the matching colour button below as fast as you can.</p>
          </div>
          <div className="flex-center flex-1"><button className="btn-primary" onClick={startGame}><IconBrain size={22} />Start Test</button></div>
        </div>
      )}
      {testState === 'running' && (
        <div className="flex-col flex-1" style={{ justifyContent: 'space-between' }}>
          <div style={{ width: '100%', aspectRatio: '1', maxWidth: 260, maxHeight: 260, margin: '0 auto', borderRadius: 'var(--radius-xl)', background: currentColor === 'BLUE' ? '#1565C0' : currentColor === 'ORANGE' ? '#E65100' : 'var(--border)', boxShadow: currentColor ? 'var(--shadow-lg)' : 'none', transition: 'background 0.05s' }} />
          <div className="flex-row gap-md" style={{ paddingBottom: 'var(--space-lg)' }}>
            <button onPointerDown={() => handleTap('BLUE')} disabled={!currentColor} style={{ flex: 1, height: 100, background: '#1565C0', border: 'none', borderRadius: 'var(--radius-xl)', opacity: currentColor ? 1 : 0.35, cursor: currentColor ? 'pointer' : 'default', touchAction: 'none', boxShadow: currentColor ? '0 6px 20px rgba(21,101,192,0.45)' : 'none', transition: 'opacity 0.15s' }} aria-label="Blue" />
            <button onPointerDown={() => handleTap('ORANGE')} disabled={!currentColor} style={{ flex: 1, height: 100, background: '#E65100', border: 'none', borderRadius: 'var(--radius-xl)', opacity: currentColor ? 1 : 0.35, cursor: currentColor ? 'pointer' : 'default', touchAction: 'none', boxShadow: currentColor ? '0 6px 20px rgba(230,81,0,0.45)' : 'none', transition: 'opacity 0.15s' }} aria-label="Orange" />
          </div>
        </div>
      )}
      {testState === 'done' && results && (
        <div className="flex-col flex-1 gap-lg">
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Analysis Result</p>
          
          <MetricCardRow
            trustTier={results.trustTier}
            metrics={[
              { 
                label: 'Error Rate', 
                value: ((results.features?.find((f: any) => f.id === 'errorRate')?.value ?? 0) * 100).toFixed(0), 
                unit: '%',
                flag: (results.features?.find((f: any) => f.id === 'isCognitiveFatigueDetected')?.value === 1) || 
                      (results.features?.find((f: any) => f.id === 'isCognitiveImpairmentDetected')?.value === 1)
              },
              { 
                label: 'Reaction Time', 
                value: (results.features?.find((f: any) => f.id === 'meanReactionTime')?.value ?? 0).toFixed(0), 
                unit: 'ms' 
              },
              { 
                label: 'Trials Completed', 
                value: results.features?.find((f: any) => f.id === 'tapCount')?.value ?? TOTAL_TRIALS 
              }
            ]}
          />

          {onProceed && (
            <div style={{ marginBottom: 'var(--space-md)' }}>
              <button className="btn-primary" onClick={onProceed}>
                {isSequence ? 'Finish Sequence & View Results →' : 'View Clinical Results →'}
              </button>
            </div>
          )}

          <details style={{ marginTop: 'auto' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, fontWeight: 600 }}>Raw Data (Debug)</summary>
            <div className="debug-json" style={{ marginTop: 8 }}>{JSON.stringify(results, null, 2)}</div>
          </details>
          <div style={{ marginTop: 'var(--space-md)' }}><button className="btn-secondary" onClick={handleReset}><IconRefresh size={20} />Run Test Again</button></div>
        </div>
      )}
    </div>
  );
}