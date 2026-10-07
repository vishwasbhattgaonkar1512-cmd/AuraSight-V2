import { useState, useRef, useEffect } from 'react';
import { MotorModule } from '../../../modules/motor/motorModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';

export function MotorTappingScreen() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [taps, setTaps] = useState<number>(0);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Tap the circle to begin the 10-second test.');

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
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif', textAlign: 'center' }}>
      <h2>Motor Tapping Screening</h2>
      <p style={{ color: '#555', marginBottom: '20px' }}>{statusMsg}</p>
      
      {!results ? (
        <div>
          <div style={{ marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' }}>
            Time Left: {timeLeft}s | Taps: {taps}
          </div>
          
          <button 
            onPointerDown={handleTap}
            style={{ 
              width: '200px', 
              height: '200px', 
              borderRadius: '50%', 
              background: isCapturing ? '#2e7d32' : '#0F6B66', 
              color: 'white', 
              border: 'none', 
              fontSize: '24px', 
              cursor: 'pointer',
              boxShadow: '0 4px 8px rgba(0,0,0,0.2)',
              userSelect: 'none',
              touchAction: 'none'
            }}
          >
            {isCapturing ? 'TAP!' : 'START'}
          </button>
        </div>
      ) : (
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