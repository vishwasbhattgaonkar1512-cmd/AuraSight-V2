import { useEffect, useRef, useState } from 'react';
// @ts-ignore
import { initializeFaceMesh, processFaceFrame, cleanup, resetBuffers } from '../../../ml_engines/faceBiomarkers.js';
import { FaceModule } from '../../../modules/face/faceModule';
import { db } from '../../../db';
import { BaselineEngine } from '../../../core/baselineEngine';

let isFaceMeshInitialized = false;

export function FaceScreeningScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isFaceMeshReady, setIsFaceMeshReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Loading AI model...');
  const [results, setResults] = useState<any>(null);
  
  const captureDurationMs = 15000;
  const isCapturingRef = useRef(false);

  useEffect(() => {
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

  const handleStartCapture = async () => {
    if (!videoRef.current) return;
    setIsCapturing(true);
    isCapturingRef.current = true;
    setStatusMsg('Screening in progress. Please look at the camera...');
    setResults(null);
    resetBuffers();
    
    const faceModule = new FaceModule();
    const startTime = Date.now();
    const collectedSignals: any[] = [];
    
    const loop = async () => {
      if (!isCapturingRef.current) return;
      
      const elapsed = Date.now() - startTime;
      if (elapsed >= captureDurationMs) {
         isCapturingRef.current = false;
         setIsCapturing(false);
         setStatusMsg('Screening complete. Analyzing...');
         
         try {
           const quality = await faceModule.checkQuality(collectedSignals);
           const features = await faceModule.extractFeatures(collectedSignals);
           
           let baselineComparison: any = null;
             if (quality.passed) {
               const baselineEngine = new BaselineEngine();
               const profileId = 1; // TODO: Hardcoded profileId simplification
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
           
           console.log('Quality JSON:', JSON.stringify(quality));
           console.log('Features JSON:', JSON.stringify(features));
           console.log('Trust JSON:', JSON.stringify(trust));
           console.log('ResultDoc JSON:', JSON.stringify(resultDoc));
           
           await db.faceScreeningResults.add(resultDoc as any);
           setResults(resultDoc);
           setStatusMsg('Analysis saved successfully.');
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
      } catch (err) {
        console.error('Frame processing error:', err);
      }
      
      if (isCapturingRef.current) {
        requestAnimationFrame(loop);
      }
    };
    
    loop();
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Face Screening</h2>
      <div style={{ marginBottom: '15px', color: hasPermission === false ? 'red' : '#333' }}>
        <strong>Status:</strong> {statusMsg}
        {!isFaceMeshReady && hasPermission !== false && (
          <span style={{ marginLeft: '10px', color: '#666' }}>(Loading AI model...)</span>
        )}
      </div>
      <div style={{ position: 'relative', background: '#000', height: '300px', borderRadius: '8px', overflow: 'hidden' }}>
        <video 
          ref={videoRef} 
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} 
          playsInline 
          muted 
        />
        {isCapturing && (
          <div style={{ position: 'absolute', bottom: 0, left: 0, height: '4px', background: '#0F6B66', width: `${progress}%` }} />
        )}
      </div>
      <div style={{ marginTop: '20px' }}>
        <button 
          onClick={handleStartCapture} 
          disabled={!hasPermission || !isFaceMeshReady || isCapturing}
          style={{ padding: '10px 20px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '4px', cursor: (hasPermission && isFaceMeshReady && !isCapturing) ? 'pointer' : 'not-allowed', opacity: (hasPermission && isFaceMeshReady && !isCapturing) ? 1 : 0.5 }}
        >
          {isCapturing ? 'Screening...' : 'Start Screening'}
        </button>
      </div>
      {results && (
        <div style={{ marginTop: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '8px', fontSize: '12px' }}>
          <h3>Analysis Results (JSON)</h3>
          <pre>{JSON.stringify(results, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}





