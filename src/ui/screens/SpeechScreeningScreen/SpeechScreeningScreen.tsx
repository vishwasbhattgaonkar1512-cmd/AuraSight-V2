import { useState, useRef, useEffect } from 'react';
import { SpeechModule } from '../../../modules/speech/speechModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';
// @ts-ignore
import { startSpeechAnalysis } from '../../../ml_engines/speechBiomarkers';

export function SpeechScreeningScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Click Start to begin speech analysis.');

  const captureDurationMs = 10000;
  const timerRef = useRef<any>(null);

  const startAnalysis = async () => {
    if (results) return;

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasPermission(true);
      setIsCapturing(true);
      setStatusMsg('Listening... Please speak naturally.');
      setTimeLeft(10);
      
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, captureDurationMs - elapsed);
        setTimeLeft(Math.ceil(remaining / 1000));
      }, 100);

      // The engine takes the MediaStream directly and blocks until durationMs is reached.
      // It also cleans up the MediaStream tracks natively when it finishes.
      const rawResult = await startSpeechAnalysis(stream, captureDurationMs);
      
      if (timerRef.current) clearInterval(timerRef.current);
      setIsCapturing(false);
      setStatusMsg('Analysis complete. Processing...');
      
      const speechModule = new SpeechModule();
      const signals = [{ timestamp: Date.now(), data: rawResult }];
      
      const quality = await speechModule.checkQuality(signals);
      if (!quality.passed) {
        setStatusMsg(`Quality Check Failed: ${quality.reason}`);
        const resultDoc = {
          sessionId: Date.now(),
          moduleId: 'speech',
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
      
      const features = await speechModule.extractFeatures(signals);
      
      let baselineComparison: any = null;
      if (quality.passed) {
        const baselineEngine = new BaselineEngine();
        const profileId = 1; // TODO: Hardcoded profileId simplification
        const currentRaw = {
          averageVolume: features.find((f: any) => f.id === 'averageVolume')?.value || 0,
          pauseFrequency: features.find((f: any) => f.id === 'pauseFrequency')?.value || 0,
          speechFraction: features.find((f: any) => f.id === 'speechFraction')?.value || 0,
        };
        baselineComparison = await baselineEngine.compareToBaseline(profileId, 'speech', currentRaw);
      }
      
      const trust = await speechModule.evaluate(quality, features, baselineComparison);
      
      const resultDoc = {
        isProvisionalBaseline: baselineComparison ? baselineComparison.isProvisionalBaseline : false,
        deltas: baselineComparison ? baselineComparison.deltas : undefined,
        sessionId: Date.now(),
        moduleId: 'speech',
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
      if (timerRef.current) clearInterval(timerRef.current);
      setIsCapturing(false);
      
      if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
        setHasPermission(false);
        setStatusMsg('Microphone permission denied or microphone not found. This module is required.');
      } else {
        setStatusMsg(`Error: ${err.message}`);
        console.error(err);
      }
      
      // Failsafe cleanup just in case the engine threw before stopping tracks
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    }
  };

  const handleReset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsCapturing(false);
    setTimeLeft(10);
    setResults(null);
    setStatusMsg('Click Start to begin speech analysis.');
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif', textAlign: 'center' }}>
      <h2>Speech Screening</h2>
      <div style={{ marginBottom: '15px', color: hasPermission === false ? 'red' : '#333' }}>
        <strong>Status:</strong> {statusMsg}
      </div>
      
      {!results ? (
        <div>
          <div style={{ marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' }}>
            Time Left: {timeLeft}s
          </div>
          
          <button 
            onClick={startAnalysis}
            disabled={isCapturing}
            style={{ 
              width: '200px', 
              height: '200px', 
              borderRadius: '50%', 
              background: isCapturing ? '#d32f2f' : '#0F6B66', 
              color: 'white', 
              border: 'none', 
              fontSize: '24px', 
              cursor: isCapturing ? 'default' : 'pointer',
              boxShadow: '0 4px 8px rgba(0,0,0,0.2)'
            }}
          >
            {isCapturing ? 'LISTENING' : 'START'}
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