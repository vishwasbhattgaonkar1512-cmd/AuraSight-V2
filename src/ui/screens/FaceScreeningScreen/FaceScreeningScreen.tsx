import { useEffect, useRef, useState } from 'react';
// @ts-ignore
import { initializeFaceMesh, processFaceFrame, cleanup, resetBuffers } from '../../../ml_engines/faceBiomarkers.js';
import { FaceModule } from '../../../modules/face/faceModule';
import { db } from '../../../db';
import { BaselineEngine } from '../../../core/baselineEngine';
import { IconFaceScan, IconAlertCircle, IconVolume } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

let isFaceMeshInitialized = false;

// Helpers to draw face landmarks
const MESH_CONNECTIONS = [
  // Left eye
  [33, 160], [160, 158], [158, 133], [133, 153], [153, 144], [144, 33],
  // Right eye
  [362, 385], [385, 387], [387, 263], [263, 373], [373, 380], [380, 362],
  // Left eyebrow
  [70, 63], [63, 105], [105, 66], [66, 107],
  // Right eyebrow
  [300, 293], [293, 334], [334, 296], [296, 336],
  // Mouth
  [61, 14], [14, 291], [291, 13], [13, 61],
];

export function FaceScreeningScreen({ onProceed, isSequence }: { onProceed?: () => void; isSequence?: boolean } = {}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isFaceMeshReady, setIsFaceMeshReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Loading AI model...');
  const [results, setResults] = useState<any>(null);
  
  const captureDurationMs = 15000;
  const isCapturingRef = useRef(false);

  useEffect(() => {
    // Speak instruction on mount
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Look at the camera. Keep your face in the oval.");
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }

    let stream: MediaStream | null = null;
    let isActive = true;
    
    async function setup() {
      try {
        if (!isFaceMeshInitialized) {
          isFaceMeshInitialized = true;
          initializeFaceMesh()
            .then(() => {
               if (isActive) setIsFaceMeshReady(true);
            })
            .catch((err: any) => {
              console.error(err);
              if (isActive) setStatusMsg('Error initializing face mesh.');
            });
        } else {
          setIsFaceMeshReady(true);
        }
        
        if (isActive) setStatusMsg(prev => prev === 'Error initializing face mesh.' ? prev : 'Waiting for camera...');
        
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (!isActive) {
           stream.getTracks().forEach(track => track.stop());
           return;
        }
        
        setHasPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
             videoRef.current?.play();
             if (isActive) setStatusMsg(prev => prev.includes('Error') ? prev : 'Camera ready. Position face in frame.');
          }
        }
      } catch (err: any) {
        if (!isActive) return;
        if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
          setHasPermission(false);
          setStatusMsg('Camera permission denied or camera not found. This module is required.');
        } else {
          setStatusMsg(`Error: ${err.message}`);
          console.error(err);
        }
      }
    }
    
    setup();
    
    return () => {
      isActive = false;
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const drawLandmarks = (landmarks: any[]) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    // Match canvas size to video render size
    canvas.width = video.clientWidth;
    canvas.height = video.clientHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Video is flipped horizontally (scaleX(-1)), so we must mirror X coordinates
    ctx.strokeStyle = 'rgba(0, 255, 200, 0.8)';
    ctx.fillStyle = 'rgba(0, 255, 200, 1)';
    ctx.lineWidth = 2;

    MESH_CONNECTIONS.forEach(([start, end]) => {
      const p1 = landmarks[start];
      const p2 = landmarks[end];
      if (p1 && p2) {
        ctx.beginPath();
        ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
        ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
        ctx.stroke();
      }
    });

    // Draw small dots at key points
    [33, 133, 362, 263, 61, 291, 13, 14, 1].forEach(idx => {
      const pt = landmarks[idx];
      if (pt) {
        ctx.beginPath();
        ctx.arc((1 - pt.x) * canvas.width, pt.y * canvas.height, 2.5, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
  };

  const handleStartCapture = async () => {
    if (!videoRef.current) return;
    setIsCapturing(true);
    isCapturingRef.current = true;
    setStatusMsg('Screening in progress. Please look at the camera...');
    setResults(null);
    resetBuffers();
    
    // Announce start
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance("Screening started. Follow the moving dot."));
    }

    const faceModule = new FaceModule();
    const startTime = Date.now();
    const collectedSignals: any[] = [];
    
    const loop = async () => {
      if (!isCapturingRef.current) {
        // Clear canvas if stopped
        if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        return;
      }
      
      const elapsed = Date.now() - startTime;
      if (elapsed >= captureDurationMs) {
         isCapturingRef.current = false;
         setIsCapturing(false);
         setStatusMsg('Screening complete. Analyzing...');
         
         if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
         }
         
         try {
           const quality = await faceModule.checkQuality(collectedSignals);
           const features = await faceModule.extractFeatures(collectedSignals);
           
           let baselineComparison: any = null;
             if (quality.passed) {
               const baselineEngine = new BaselineEngine();
               const profileId = 1; // Hardcoded profileId simplification
               const currentRaw = {
                 ear: features.find((f: any) => f.id === 'ear')?.value || 0,
                 mouthRigidity: features.find((f: any) => f.id === 'mouthRigidity')?.value || 0,
                 eyebrowRigidity: features.find((f: any) => f.id === 'eyebrowRigidity')?.value || 0,
                 facialAsymmetry: features.find((f: any) => f.id === 'facialAsymmetry')?.value || 0,
               };
               baselineComparison = await baselineEngine.getOrEstablishBaseline(profileId, currentRaw);
             }
           
           const trust = await faceModule.evaluate(quality, features, baselineComparison);
           
           const resultDoc = {
             isProvisionalBaseline: baselineComparison ? baselineComparison.isProvisionalBaseline : false,
             deltas: baselineComparison ? baselineComparison.deltas : undefined,
             sessionId: Date.now(),
             timestamp: Date.now(),
             earLeft: features.find((f: any) => f.id === 'ear')?.value || 0,
             earRight: features.find((f: any) => f.id === 'ear')?.value || 0,
             mouthRigidity: features.find((f: any) => f.id === 'mouthRigidity')?.value || 0,
             eyebrowRigidity: features.find((f: any) => f.id === 'eyebrowRigidity')?.value || 0,
             facialAsymmetry: features.find((f: any) => f.id === 'facialAsymmetry')?.value || 0,
             qualityScore: quality.score,
             qualityPassed: quality.passed,
             trustTier: trust.tier,
             confidenceScore: trust.confidenceScore,
             explanation: quality.reason || 'Completed',
           };
           
           await db.faceScreeningResults.add(resultDoc as any);
           setResults(resultDoc);
           setStatusMsg('Analysis saved successfully.');
           
           // Announce finish
           if ('speechSynthesis' in window) {
              window.speechSynthesis.speak(new SpeechSynthesisUtterance("Analysis saved successfully."));
           }
         } catch(e) {
           console.error(e);
           setStatusMsg('Error analyzing frames.');
         }
         return;
      }
      
      setProgress(Math.round((elapsed / captureDurationMs) * 100));
      
      try {
        const frameData = await processFaceFrame(videoRef.current);
        collectedSignals.push({ timestamp: Date.now(), data: frameData });
        if (frameData.landmarks) {
          drawLandmarks(frameData.landmarks);
        }
      } catch (err) {
        console.error('Frame processing error:', err);
      }
      
      if (isCapturingRef.current) {
        requestAnimationFrame(loop);
      }
    };
    
    loop();
  };

  const statusType = hasPermission === false ? 'error'
    : results ? 'ok'
    : isCapturing ? 'warn'
    : 'info';

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap">
          <IconFaceScan size={48} strokeWidth={1.5} />
        </div>
        <h2 className="screen-title">Face Check</h2>
        <p className="screen-instruction">Look at the camera. Keep your face in the oval.</p>
        <div className="audio-hint">
          <IconVolume size={16} color="var(--text-muted)" />
          Audio is playing
        </div>
      </div>

      <div className={`status-bar ${statusType}`} style={{ marginBottom: 'var(--space-lg)' }}>
        {hasPermission === false && <IconAlertCircle size={18} />}
        <span>{statusMsg}</span>
      </div>

      <div style={{
        position: 'relative',
        background: '#0A0F13',
        borderRadius: 'var(--radius-xl)',
        overflow: 'hidden',
        marginBottom: 'var(--space-lg)',
        aspectRatio: '3/4',
        boxShadow: 'var(--shadow-lg)',
        border: '2px solid var(--border)',
      }}>
        <video
          ref={videoRef}
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: 'block' }}
          playsInline
          muted
        />
        
        {/* Canvas for mesh overlay */}
        <canvas 
          ref={canvasRef}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        />

        {/* Face oval guide & Progress */}
        <svg
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          viewBox="0 0 300 400"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <mask id="oval-mask">
              <rect width="300" height="400" fill="white" />
              <ellipse cx="150" cy="180" rx="110" ry="150" fill="black" />
            </mask>
          </defs>
          <rect width="300" height="400" fill="rgba(0,0,0,0.35)" mask="url(#oval-mask)" />

          <ellipse
            cx="150" cy="180" rx="110" ry="150"
            fill="none"
            stroke={isCapturing ? 'white' : 'rgba(255,255,255,0.5)'}
            strokeWidth={isCapturing ? 3 : 2}
            strokeDasharray={isCapturing ? 'none' : '8 6'}
          />

          {isCapturing && (
            <ellipse
              cx="150" cy="180" rx="155" ry="115"
              fill="none"
              stroke="var(--secondary)"
              strokeWidth="5"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - progress}
              style={{ transition: 'stroke-dashoffset 0.15s linear', transformOrigin: '150px 180px', transform: 'rotate(-90deg)' }}
            />
          )}

          {[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy], i) => (
            <g key={i} transform={`translate(${150 + sx * 110} ${180 + sy * 150})`}>
              <line x1="0" y1="0" x2={sx * 16} y2="0" stroke="white" strokeWidth="3" strokeLinecap="round" />
              <line x1="0" y1="0" x2="0" y2={sy * 16} stroke="white" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </svg>

        {isCapturing && (
          <div style={{
            position: 'absolute', top: 16, right: 16,
            display: 'flex', alignItems: 'center', gap: 6,
            background: 'rgba(0,0,0,0.55)', borderRadius: 'var(--radius-full)',
            padding: '5px 10px', backdropFilter: 'blur(4px)'
          }}>
            <div style={{
              width: 9, height: 9, borderRadius: '50%',
              background: 'var(--alert)',
              boxShadow: '0 0 6px var(--alert)'
            }} />
            <span style={{ color: 'white', fontSize: 13, fontWeight: 600 }}>Recording</span>
          </div>
        )}

        {isCapturing && (
          <div style={{
            position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.65)', borderRadius: 'var(--radius-full)',
            padding: '6px 18px', backdropFilter: 'blur(4px)',
          }}>
            <span style={{ color: 'white', fontSize: 14, fontWeight: 700, letterSpacing: '0.5px' }}>
              {progress}%
            </span>
          </div>
        )}

        {hasPermission === false && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: 'var(--space-md)',
            padding: 'var(--space-xl)',
          }}>
            <IconAlertCircle size={48} color="var(--alert)" />
            <p style={{ color: 'white', textAlign: 'center', fontSize: 18, fontWeight: 600 }}>
              Camera access needed. Please allow camera in Settings.
            </p>
          </div>
        )}
      </div>

      <div style={{ marginTop: 'auto' }}>
        <button
          className="btn-primary"
          onClick={handleStartCapture}
          disabled={!hasPermission || !isFaceMeshReady || isCapturing}
          style={isCapturing ? { background: 'var(--primary-dark)' } : {}}
        >
          <IconFaceScan size={22} color="white" />
          {isCapturing ? `Screening... ${progress}%` : 'Start Face Check'}
        </button>
      </div>

      {results && (
        <div style={{ marginTop: 'var(--space-lg)' }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Analysis Result
          </p>
          
          <MetricCardRow 
            trustTier={results.trustTier}
            metrics={[
              { label: 'Eye Openness', value: ((results.earLeft + results.earRight) / 2).toFixed(2), unit: 'EAR' },
              { label: 'Facial Asymmetry', value: (results.facialAsymmetry || 0).toFixed(2) },
              { label: 'Mouth Rigidity', value: (results.mouthRigidity || 0).toFixed(4) }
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
            <div className="debug-json" style={{ marginTop: 8 }}>{JSON.stringify(results, null, 2)}</div>
          </details>
        </div>
      )}
    </div>
  );
}
