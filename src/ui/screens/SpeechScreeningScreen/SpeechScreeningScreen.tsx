import { useState, useRef, useEffect } from 'react';
import { SpeechModule } from '../../../modules/speech/speechModule';
import { StorageRepository } from '../../../core/storageRepository';
import { BaselineEngine } from '../../../core/baselineEngine';
// @ts-ignore
import { startSpeechAnalysis } from '../../../ml_engines/speechBiomarkers';
import { IconMicrophone, IconAlertCircle, IconVolume, IconCheck, IconRefresh } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

export function SpeechScreeningScreen({ onProceed, isSequence }: { onProceed?: () => void; isSequence?: boolean } = {}) {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [results, setResults] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState('Click Start to begin speech analysis.');

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Read this passage clearly.");
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }, []);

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

  const promptSentence = "The sun is bright today, and the birds are singing in the garden. I will walk to the market and buy fresh bread, apples and honey.";

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconMicrophone size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Speech Check</h2>
        <p className="screen-instruction">Read this passage clearly.</p>
        <div className="audio-hint"><IconVolume size={16} color="var(--text-muted)" />Audio is playing</div>
      </div>
      {!results ? (
        <div className="flex-col flex-1 gap-lg">
          <div className="card-elevated" style={{ textAlign: 'center', padding: 'var(--space-xl) var(--space-lg)' }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 'var(--space-md)' }}>Say this aloud</p>
            <h3 style={{ fontSize: 'clamp(18px, 5.2vw, 23px)', color: 'var(--text-heading)', fontFamily: 'var(--font-heading)', lineHeight: 1.5 }}>&#34;{promptSentence}&#34;</h3>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 'var(--space-md)', lineHeight: 1.4 }}>Start reading when the timer begins and keep a natural pace for the full {captureDurationMs / 1000} seconds. If you finish early, read it again.</p>
          </div>
          <div className={`status-bar ${hasPermission === false ? 'error' : isCapturing ? 'warn' : 'info'}`}>{hasPermission === false && <IconAlertCircle size={18} />}{isCapturing && <IconMicrophone size={18} />}<span>{statusMsg}</span></div>
          <div className="flex-center" style={{ flex: 1, paddingBottom: 'var(--space-lg)' }}>
            <button className="action-orb" onClick={startAnalysis} disabled={isCapturing} style={{ width: 176, height: 176, borderRadius: '50%', background: isCapturing ? 'var(--alert)' : 'var(--primary)', border: 'none', cursor: isCapturing ? 'default' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, animation: isCapturing ? 'pulseAlert 2s ease-in-out infinite' : 'none', boxShadow: isCapturing ? '0 8px 32px rgba(193,68,60,0.4)' : '0 8px 32px rgba(15,107,102,0.35)' }} aria-label={isCapturing ? 'Listening' : 'Start recording'}><IconMicrophone size={40} color="white" strokeWidth={1.5} />{isCapturing ? <span style={{ color: 'white', fontSize: 28, fontWeight: 700 }}>{timeLeft}s</span> : <span style={{ color: 'white', fontSize: 18, fontWeight: 700 }}>START</span>}</button>
          </div>
        </div>
      ) : (
        <div className="flex-col flex-1 gap-lg">
          <div className="status-bar ok"><IconCheck size={18} /><span>Analysis saved successfully.</span></div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Analysis Result</p>
          
          <MetricCardRow
            trustTier={results.trustTier}
            metrics={[
              { 
                label: 'Speech Clarity', 
                value: ((results.features?.find((f: any) => f.id === 'speechFraction')?.value ?? 0) * 100).toFixed(0), 
                unit: '%' 
              },
              { 
                label: 'Pauses Detected', 
                value: (results.features?.find((f: any) => f.id === 'pauseFrequency')?.value ?? 0).toFixed(1) 
              },
              { 
                label: 'Volume Level', 
                value: (results.features?.find((f: any) => f.id === 'averageVolume')?.value ?? 0).toFixed(2),
                flag: results.features?.find((f: any) => f.id === 'isHypophoniaDetected')?.value === 1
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