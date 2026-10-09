import { useState, useRef, useEffect } from 'react';
import { GaitModule } from '../../../modules/gait/gaitModule';
import { StorageRepository } from '../../../core/storageRepository';
// @ts-ignore
import { analyzeGaitData } from '../../../ml_engines/gaitBiomarkers';
import { IconWalking, IconAlertCircle, IconVolume, IconCheck } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

function computeAxisStats(readings: Array<{x: number, y: number, z: number}>) {
  if (readings.length === 0) return {};
  const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z'];
  const stats: Record<string, { min: number; max: number; range: number; avg: number }> = {};
  for (const axis of axes) {
    const values = readings.map(r => r[axis]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    stats[axis] = { min: Number(min.toFixed(3)), max: Number(max.toFixed(3)), range: Number((max - min).toFixed(3)), avg: Number(avg.toFixed(3)) };
  }
  return stats;
}

export function GaitScreeningScreen({ onProceed, isSequence }: { onProceed?: () => void; isSequence?: boolean } = {}) {
  const [statusMsg, setStatusMsg] = useState('Hold your phone and walk normally for 10 seconds.');
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultJson, setResultJson] = useState<any>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Walk ten steps holding the phone.");
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }, []);
  
  const readingsRef = useRef<Array<{x: number, y: number, z: number, timestamp: number}>>([]);
  const timerRef = useRef<any>(null);
  
  const [hasSensor, setHasSensor] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && !('DeviceMotionEvent' in window)) {
      setHasSensor(false);
      setStatusMsg('Gait tracking requires a motion sensor, not available here.');
    }
  }, []);

  const handleMotion = (e: DeviceMotionEvent) => {
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
      readingsRef.current.push({
        x: acc.x,
        y: acc.y,
        z: acc.z,
        timestamp: Date.now()
      });
    }
  };

  const startTest = async () => {
    if (!hasSensor) return;

    if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
      try {
        const permission = await (DeviceMotionEvent as any).requestPermission();
        if (permission !== 'granted') {
          setStatusMsg('Permission denied. Cannot track gait.');
          return;
        }
      } catch (err: any) {
        setStatusMsg(`Permission request error: ${err.message}`);
        return;
      }
    }

    setIsProcessing(true);
    setStatusMsg('Recording... Please walk normally.');
    setResultJson(null);
    setProgress(0);
    readingsRef.current = [];

    window.addEventListener('devicemotion', handleMotion);

    let elapsed = 0;
    timerRef.current = setInterval(() => {
      elapsed += 1;
      setProgress(elapsed);
      if (elapsed >= 10) {
        finishTest();
      }
    }, 1000);
  };

  const finishTest = async () => {
    clearInterval(timerRef.current);
    window.removeEventListener('devicemotion', handleMotion);
    setStatusMsg('Processing gait data...');
    
    try {
      const readings = readingsRef.current;
      
      const axisStats = computeAxisStats(readings);
      const rawResult = analyzeGaitData(readings);
      
      const gaitModule = new GaitModule();
      const signals = [{ timestamp: Date.now(), data: { readings, rawResult } }];
      
      const quality = await gaitModule.checkQuality(signals);
      const features = await gaitModule.extractFeatures(signals);
      const trust = await gaitModule.evaluate(quality, features, undefined);
      
      const resultDoc = {
        sessionId: Date.now(),
        moduleId: 'gait',
        timestamp: Date.now(),
        axisStats,
        qualityScore: quality.score,
        qualityPassed: quality.passed,
        trustTier: trust.tier,
        confidenceScore: trust.confidenceScore,
        explanation: quality.reason || '',
        data: { features, rawClassification: rawResult }
      };

      const storage = new StorageRepository();
      await storage.saveResult(resultDoc as any);
      
      setResultJson(resultDoc);
      setStatusMsg(quality.passed ? 'Gait analysis completed and saved.' : 'Gait analysis saved (low quality).');
      
    } catch (err: any) {
      console.error(err);
      setStatusMsg(err.message || 'Error processing gait data.');
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconWalking size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Walk Test</h2>
        <p className="screen-instruction">Walk 10 steps holding the phone.</p>
        <div className="audio-hint"><IconVolume size={16} color="var(--text-muted)" />Audio is playing</div>
      </div>
      {!hasSensor ? (
        <div className="card" style={{ border: '2px solid var(--alert)', background: 'var(--alert-light)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-md)', padding: 'var(--space-xl)' }}>
          <IconAlertCircle size={40} color="var(--alert)" />
          <p style={{ color: 'var(--alert)', fontWeight: 600, fontSize: 18 }}>{statusMsg}</p>
        </div>
      ) : (
        <div className="flex-col flex-1 gap-lg">
          {!isProcessing && !resultJson && (
            <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 'var(--space-sm)' }}>Before you start</p>
              <ul style={{ margin: 0, paddingLeft: 'var(--space-lg)', color: 'var(--text-body)', fontSize: 17, lineHeight: 1.8 }}>
                <li>Hold phone flat against your chest.</li>
                <li>Walk at a normal, steady pace.</li>
              </ul>
            </div>
          )}
          <div className={`status-bar ${isProcessing ? 'warn' : 'info'}`}><IconWalking size={18} /><span>{statusMsg}</span></div>
          <div className="flex-center" style={{ flex: 1, paddingBottom: 'var(--space-lg)' }}>
            {isProcessing ? (
              <div style={{ width: 160, height: 160, borderRadius: '50%', background: 'var(--alert)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', animation: 'pulseAlert 2s ease-in-out infinite', boxShadow: '0 8px 32px rgba(193,68,60,0.35)', gap: 8 }}>
                <IconWalking size={40} color="white" strokeWidth={1.25} />
                <span style={{ color: 'white', fontSize: 28, fontWeight: 800 }}>{10 - progress}s</span>
              </div>
            ) : (
              !resultJson && (
                <button className="btn-primary" onClick={startTest} style={{ width: '100%' }}>
                  <IconWalking size={22} />Start Walk Test
                </button>
              )
            )}
          </div>
        </div>
      )}
      {resultJson && (
        <div className="flex-col gap-lg">
          <div className="status-bar ok"><IconCheck size={18} /><span>{statusMsg}</span></div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Analysis Result</p>
          
          <MetricCardRow
            trustTier={resultJson.trustTier || 'insufficient'}
            metrics={[
              { 
                label: 'Steps/min (Cadence)', 
                value: (resultJson.data?.features?.find((f: any) => f.id === 'cadence')?.value ?? 0).toFixed(0),
                flag: resultJson.data?.features?.find((f: any) => f.id === 'isAsymmetricalGait')?.value === 1
              },
              { 
                label: 'Step Count', 
                value: resultJson.data?.features?.find((f: any) => f.id === 'stepCount')?.value ?? 0 
              },
              { 
                label: 'Postural Sway', 
                value: (resultJson.data?.features?.find((f: any) => f.id === 'posturalSway')?.value ?? 0).toFixed(2),
                flag: resultJson.data?.features?.find((f: any) => f.id === 'hasHighPosturalSway')?.value === 1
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

          <details style={{ marginTop: 'var(--space-md)' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, fontWeight: 600 }}>Raw Data (Debug)</summary>
            <div className="debug-json" style={{ marginTop: 8 }}>{JSON.stringify(resultJson, null, 2)}</div>
          </details>
        </div>
      )}
    </div>
  );
}