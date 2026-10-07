import { useState, useRef, useEffect } from 'react';
import { GaitModule } from '../../../modules/gait/gaitModule';
import { StorageRepository } from '../../../core/storageRepository';
// @ts-ignore
import { analyzeGaitData } from '../../../ml_engines/gaitBiomarkers';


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

export function GaitScreeningScreen() {
  const [statusMsg, setStatusMsg] = useState('Gait tracking requires a mobile device. Hold your phone and walk normally for 10 seconds.');
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultJson, setResultJson] = useState<any>(null);
  const [progress, setProgress] = useState(0);
  
  const readingsRef = useRef<Array<{x: number, y: number, z: number, timestamp: number}>>([]);
  const timerRef = useRef<any>(null);
  
  const [hasSensor, setHasSensor] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && !('DeviceMotionEvent' in window)) {
      setHasSensor(false);
      setStatusMsg('Gait tracking requires a mobile device with a motion sensor — this feature is not available on this device.');
    }
  }, []);

  const handleMotion = (e: DeviceMotionEvent) => {
    // Favor accelerationIncludingGravity as the ML engine automatically mean-centers to strip gravity.
    // If not available, fallback to acceleration.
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

    // Check for iOS 13+ permission API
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

    // 10 second timer for collection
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
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Gait Screening</h2>
      
      {!hasSensor ? (
        <div style={{ padding: '15px', background: '#ffebee', color: '#c62828', borderRadius: '8px', marginBottom: '20px' }}>
          <strong>Error:</strong> {statusMsg}
        </div>
      ) : (
        <>
          {!isProcessing && !resultJson && hasSensor && (
            <div style={{ padding: '15px', background: '#fff3e0', border: '1px solid #ffb74d', borderRadius: '8px', marginBottom: '20px' }}>
              <h3 style={{ margin: '0 0 10px 0', color: '#e65100' }}>📱 Hold Your Phone Correctly</h3>
              <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '14px', color: '#555' }}>
                <li style={{ marginBottom: '4px' }}>Hold the phone <strong>upright (portrait)</strong>, screen facing you</li>
                <li style={{ marginBottom: '4px' }}>Hold it <strong>against your chest</strong>, steady, not swinging loosely</li>
                <li style={{ marginBottom: '4px' }}>Walk at a <strong>normal, comfortable pace</strong> — not too fast, not too slow</li>
                <li>Incorrect orientation (flat, tilted, in pocket) will produce inaccurate results</li>
              </ul>
            </div>
          )}
          <div style={{ marginBottom: '20px', padding: '15px', background: '#e0f7fa', borderRadius: '8px' }}>
            <p style={{ margin: '0 0 10px 0' }}>{statusMsg}</p>
            {isProcessing ? (
              <div style={{ width: '100%', background: '#ccc', height: '10px', borderRadius: '5px' }}>
                <div style={{ width: `${(progress / 10) * 100}%`, background: '#0F6B66', height: '10px', borderRadius: '5px' }}></div>
              </div>
            ) : (
              <button 
                onClick={startTest}
                style={{ width: '100%', padding: '10px', background: '#0F6B66', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px' }}
              >
                Start Walk Test
              </button>
            )}
          </div>
        </>
      )}

      {resultJson && (
        <div style={{ padding: '15px', background: '#f5f5f5', borderRadius: '8px', fontSize: '12px', overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 10px 0' }}>Gait Analysis Result</h3>
          <pre>{JSON.stringify(resultJson, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}