import { useState, useRef, useEffect } from 'react';
import { MotorModule } from '../../../modules/motor/motorModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';
import { IconFingerTap, IconVolume, IconCheck, IconRefresh } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

export function MotorTappingScreen({ onProceed, isSequence }: { onProceed?: () => void; isSequence?: boolean } = {}) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [taps, setTaps] = useState<number>(0);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Tap the circle to begin the 10-second test.');

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Tap the circle as fast as you can.");
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }, []);

  const captureDurationMs = 10000;
  const timestampsRef = useRef<number[]>([]);
  const timerRef = useRef<any>(null);
  const startTimeRef = useRef<number | null>(null);

  const handleTap = () => {
    if (results) return; // Prevent tapping if test is over

    const now = Date.now();
    timestampsRef.current.push(now);
    setTaps(timestampsRef.current.length);

    if (!isCapturing) {
      setIsCapturing(true);
      setStatusMsg('Test in progress. Keep tapping rapidly!');
      startTimeRef.current = now;
      
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current!;
        const remaining = Math.max(0, captureDurationMs - elapsed);
        setTimeLeft(Math.ceil(remaining / 1000));
        
        if (remaining <= 0) {
          finishCapture();
        }
      }, 100);
    }
  };

  const finishCapture = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsCapturing(false);
    setStatusMsg('Test complete. Analyzing...');
    
    try {
      const motorModule = new MotorModule();
      const signals = timestampsRef.current.map(ts => ({ timestamp: ts, data: null }));
      const quality = await motorModule.checkQuality(signals);
      
      if (!quality.passed) {
        setStatusMsg(`Quality Check Failed: ${quality.reason}`);
        const resultDoc = {
          sessionId: Date.now(),
          moduleId: 'motor',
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
      
      const features = await motorModule.extractFeatures(signals);
      
      let baselineComparison: any = null;
      if (quality.passed) {
        const baselineEngine = new BaselineEngine();
        const profileId = 1; // TODO: Hardcoded profileId simplification
        const currentRaw = {
          meanITI: features.find((f: any) => f.id === 'meanITI')?.value || 0,
          stdITI: features.find((f: any) => f.id === 'stdITI')?.value || 0,
          cvITI: features.find((f: any) => f.id === 'cvITI')?.value || 0,
        };
        baselineComparison = await baselineEngine.compareToBaseline(profileId, 'motor', currentRaw);
      }
      
      const trust = await motorModule.evaluate(quality, features, baselineComparison);
      
      const resultDoc = {
        isProvisionalBaseline: baselineComparison ? baselineComparison.isProvisionalBaseline : false,
        deltas: baselineComparison ? baselineComparison.deltas : undefined,
        sessionId: Date.now(),
        moduleId: 'motor',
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
    } catch (e: any) {
      console.error(e);
      setStatusMsg(`Error analyzing taps: ${e.message}`);
    }
  };

  const handleReset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsCapturing(false);
    setTimeLeft(10);
    setTaps(0);
    setResults(null);
    setStatusMsg('Tap the circle to begin the 10-second test.');
    timestampsRef.current = [];
    startTimeRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconFingerTap size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Finger Tapping</h2>
        <p className="screen-instruction">Tap the circle as fast as you can.</p>
        <div className="audio-hint"><IconVolume size={16} color="var(--text-muted)" />Audio is playing</div>
      </div>
      {!results ? (
        <div className="flex-col flex-1 gap-lg">
          <div className="flex-row gap-md">
            <div className="card flex-1 text-center" style={{ padding: 'var(--space-lg)' }}><p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 6 }}>Time Left</p><p style={{ fontSize: 'clamp(28px, 9vw, 36px)', fontWeight: 800, color: isCapturing ? 'var(--alert)' : 'var(--text-heading)', fontFamily: 'var(--font-heading)' }}>{timeLeft}s</p></div>
            <div className="card flex-1 text-center" style={{ padding: 'var(--space-lg)' }}><p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 6 }}>Taps</p><p style={{ fontSize: 'clamp(28px, 9vw, 36px)', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-heading)' }}>{taps}</p></div>
          </div>
          <div className={`status-bar ${isCapturing ? 'warn' : 'info'}`}><IconFingerTap size={18} /><span>{statusMsg}</span></div>
          <div className="flex-center" style={{ flex: 1, paddingBottom: 'var(--space-lg)' }}>
            <button className="action-orb" onPointerDown={handleTap} style={{ width: 220, height: 220, borderRadius: '50%', background: isCapturing ? 'var(--secondary)' : 'var(--primary)', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, userSelect: 'none', touchAction: 'none', WebkitTapHighlightColor: 'transparent', boxShadow: isCapturing ? '0 8px 32px rgba(232,163,61,0.4)' : '0 8px 32px rgba(15,107,102,0.35)' }} aria-label={isCapturing ? 'Tap now' : 'Start tapping test'}><IconFingerTap size={44} color="white" strokeWidth={1.25} /><span style={{ color: 'white', fontSize: 20, fontWeight: 700 }}>{isCapturing ? 'TAP!' : 'START'}</span></button>
          </div>
        </div>
      ) : (
        <div className="flex-col flex-1 gap-lg">
          <div className="status-bar ok"><IconCheck size={18} /><span>Analysis saved successfully.</span></div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Analysis Result</p>
          
          <MetricCardRow
            trustTier={results.trustTier}
            metrics={[
              { label: 'Taps Recorded', value: results.features?.find((f: any) => f.id === 'tapCount')?.value ?? 0 },
              { label: 'Avg Tap Interval', value: (results.features?.find((f: any) => f.id === 'meanITI')?.value ?? 0).toFixed(0), unit: 'ms' },
              { 
                label: 'Rhythm Variability', 
                value: (results.features?.find((f: any) => f.id === 'cvITI')?.value ?? 0).toFixed(2),
                flag: results.features?.find((f: any) => f.id === 'isBradykinesiaDetected')?.value === 1 || results.features?.find((f: any) => f.id === 'isArrhythmokinesiaDetected')?.value === 1
              }
            ]}
          />

          {onProceed && (
            <div style={{ marginBottom: 'var(--space-md)' }}>
              <button className="btn-primary" onClick={onProceed}>
                {isSequence ? 'Continue to Next Test →' : 'View Clinical Results →'}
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