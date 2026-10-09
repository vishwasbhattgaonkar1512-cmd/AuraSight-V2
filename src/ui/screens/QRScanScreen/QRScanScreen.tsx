import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { QRPassport } from '../../../core/qrPassport';
import { expandPassport } from '../../../core/passportCodec';
import {
  IconScan, IconLock, IconCheck, IconAlertCircle, IconRefresh,
  IconFaceScan, IconFingerTap, IconMicrophone, IconWalking,
  IconBrain, IconDocument, IconSkin
} from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

export function QRScanScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [statusMsg, setStatusMsg] = useState('Waiting for camera...');
  const [scannedChunks, setScannedChunks] = useState<Record<number, string>>({});
  const [totalChunks, setTotalChunks] = useState<number | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [decryptedData, setDecryptedData] = useState<any>(null);

  const chunksLength = Object.keys(scannedChunks).length;
  const isComplete = totalChunks !== null && chunksLength === totalChunks;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let isActive = true;

    async function setupCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' }
        });
        if (!isActive) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        setHasPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.play();
          requestAnimationFrame(scanLoop);
          setStatusMsg('Point camera at QR code...');
        }
      } catch (err: any) {
        if (!isActive) return;
        setHasPermission(false);
        setStatusMsg('Camera permission denied or camera not found.');
      }
    }

    const hasBarcodeDetector = 'BarcodeDetector' in window;
    let detector: any = null;
    if (hasBarcodeDetector) {
      detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
    }

    async function scanLoop() {
      if (!isActive || !videoRef.current || !canvasRef.current || videoRef.current.readyState !== videoRef.current.HAVE_ENOUGH_DATA) {
        if (isActive && !isComplete) requestAnimationFrame(scanLoop);
        return;
      }

      if (isComplete) return;

      const canvas = canvasRef.current;
      const video = videoRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      let rawData: string | null = null;

      if (hasBarcodeDetector && detector) {
        try {
          const barcodes = await detector.detect(canvas);
          if (barcodes.length > 0) {
            rawData = barcodes[0].rawValue;
          }
        } catch (e) {
          console.warn('BarcodeDetector fallback to jsQR', e);
        }
      }

      if (!rawData) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' });
        rawData = code ? code.data : null;
      }

      if (rawData) {
        const data = rawData;
        if (data.includes('/') && data.includes(':')) {
          const [header] = data.split(':');
          const [idxStr, totalStr] = header.split('/');
          const idx = parseInt(idxStr, 10);
          const total = parseInt(totalStr, 10);

          if (!isNaN(idx) && !isNaN(total)) {
            setTotalChunks(total);
            setScannedChunks(prev => {
              if (prev[idx]) return prev;
              const next = { ...prev, [idx]: data };
              if (Object.keys(next).length === total) {
                setStatusMsg(total === 1 ? 'QR code captured! Enter passphrase to decrypt.' : 'All chunks captured! Enter passphrase to decrypt.');
              } else {
                setStatusMsg(`Scanned ${Object.keys(next).length} of ${total} chunks. Switch to next QR code.`);
              }
              return next;
            });
          }
        } else {
          // Fallback: direct unchunked payload
          setTotalChunks(1);
          setScannedChunks({ 1: `1/1:${data}` });
          setStatusMsg('QR code captured! Enter passphrase to decrypt.');
        }
      }

      if (!isComplete && isActive) {
        requestAnimationFrame(scanLoop);
      }
    }

    setupCamera();

    return () => {
      isActive = false;
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [isComplete]);

  const handleDecrypt = async () => {
    if (!passphrase) {
      setStatusMsg('Please enter a passphrase.');
      return;
    }

    try {
      const passport = new QRPassport();
      const chunksArray = Object.values(scannedChunks);
      const reassembledBase64 = passport.reassembleFromChunks(chunksArray);
      const data = await passport.decryptPayload(reassembledBase64, passphrase.trim());
      setDecryptedData(expandPassport(data));
      setStatusMsg('Decryption successful.');
    } catch (err: any) {
      console.error('Decryption failed:', err);
      setStatusMsg(`Decryption failed: ${err.message || 'Incorrect passphrase'}`);
      setDecryptedData(null);
    }
  };

  const handleReset = () => {
    setScannedChunks({});
    setTotalChunks(null);
    setDecryptedData(null);
    setPassphrase('');
    setStatusMsg('Waiting for camera...');
  };

  // Extract structured tests from decrypted payload
  const isBundle = decryptedData?.type === 'AuraSightPassport' || (decryptedData?.modules !== undefined || decryptedData?.face !== undefined);
  const verdict = decryptedData?.verdict;
  const face = isBundle ? decryptedData?.face : (decryptedData?.earLeft !== undefined ? decryptedData : null);
  const modules = decryptedData?.modules || {};
  const motor = modules?.motor;
  const speech = modules?.speech;
  const gait = modules?.gait;
  const cognitive = modules?.cognitive;
  const skin = modules?.skin;
  const ocr = decryptedData?.ocr;

  const dateFormatted = decryptedData?.timestamp ? new Date(decryptedData.timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) : null;

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconScan size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Scan QR</h2>
        <p className="screen-instruction">Point camera at the patient's QR passport.</p>
      </div>

      {!isComplete && (
        <>
          <div className={`status-bar ${hasPermission === false ? 'error' : 'info'}`} style={{ marginBottom: 'var(--space-lg)' }}>
            {hasPermission === false && <IconAlertCircle size={18} />}
            {hasPermission !== false && <IconScan size={18} />}
            <span>{statusMsg}</span>
          </div>

          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '4/3',
              background: '#0A0F13',
              borderRadius: 'var(--radius-xl)',
              overflow: 'hidden',
              marginBottom: 'var(--space-lg)',
              boxShadow: 'var(--shadow-lg)',
              border: '2px solid var(--border)'
            }}
          >
            <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} muted playsInline />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <div style={{ position: 'absolute', left: '10%', right: '10%', height: 3, background: 'var(--secondary)', boxShadow: '0 0 12px var(--secondary)', borderRadius: 2, top: '50%', animation: 'scanLine 2s ease-in-out infinite' }} />
          </div>

          {totalChunks && (
            <div className="card" style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 'var(--space-sm)' }}>
                QR Chunks Captured
              </p>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                {Array.from({ length: totalChunks }, (_, i) => (
                  <div
                    key={i}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 'var(--radius-sm)',
                      background: scannedChunks[i + 1] ? 'var(--ev-high)' : 'var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {scannedChunks[i + 1] && <IconCheck size={16} color="white" />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {isComplete && !decryptedData && (
        <div className="card flex-col gap-md">
          <div className="flex-row gap-sm" style={{ alignItems: 'center', marginBottom: 'var(--space-sm)' }}>
            <IconLock size={22} color="var(--primary)" />
            <h3 style={{ color: 'var(--text-heading)' }}>All chunks captured!</h3>
          </div>
          <div className={`status-bar ${statusMsg.includes('failed') ? 'error' : 'info'}`}>
            <span>{statusMsg}</span>
          </div>
          <input
            type="text"
            className="input-field"
            placeholder="Enter patient passphrase..."
            value={passphrase}
            onChange={e => setPassphrase(e.target.value)}
          />
          <button className="btn-primary" onClick={handleDecrypt}>
            <IconLock size={20} />
            Decrypt Patient Data
          </button>
        </div>
      )}

      {decryptedData && (
        <div className="flex-col flex-1 gap-lg">
          <div className="status-bar ok">
            <IconCheck size={18} />
            <span>Decryption successful. Multi-modal evidence verified.</span>
          </div>

          {/* 1. Clinical Firewall Status Card */}
          {verdict && (
            <div
              className="card-elevated"
              style={{
                textAlign: 'center',
                padding: 'var(--space-xl) var(--space-lg)',
                border: `2px solid ${verdict.level === 'doctor' ? 'var(--alert)' : verdict.level === 'watch' ? 'var(--ev-moderate)' : 'var(--ev-high)'}`,
                background: verdict.level === 'doctor' ? 'rgba(193, 68, 60, 0.08)' : verdict.level === 'watch' ? 'rgba(201, 162, 39, 0.08)' : 'rgba(62, 142, 90, 0.08)',
                borderRadius: 'var(--radius-xl)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-sm)' }}>
                <span className={`ev-chip ${verdict.level === 'doctor' ? 'alert' : verdict.level === 'watch' ? 'moderate' : 'high'}`}>
                  {verdict.level === 'doctor' ? 'Clinical Review Recommended' : verdict.level === 'watch' ? 'Moderate Evidence' : 'High Evidence'}
                </span>
              </div>
              <h3 style={{ fontSize: 26, color: 'var(--text-heading)', fontFamily: 'var(--font-heading)', margin: '6px 0' }}>
                {verdict.label}
              </h3>
              {dateFormatted && (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  Assessed on {dateFormatted}
                </p>
              )}
            </div>
          )}

          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Verified Clinical Observations
          </p>

          {/* 2. Face Screening Card */}
          {face && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconFaceScan size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Face Screening</h4>
              </div>
              <MetricCardRow
                trustTier={face.trustTier || 'high'}
                metrics={[
                  { label: 'Eye Openness', value: ((face.earLeft + face.earRight) / 2).toFixed(2), unit: 'EAR' },
                  { label: 'Facial Asymmetry', value: (face.facialAsymmetry || 0).toFixed(2) },
                  { label: 'Mouth Rigidity', value: (face.mouthRigidity || 0).toFixed(4) }
                ]}
              />
            </div>
          )}

          {/* 3. Finger Tapping (Motor) Card */}
          {motor && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconFingerTap size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Finger Tapping (Motor)</h4>
              </div>
              <MetricCardRow
                trustTier={motor.trustTier || 'moderate'}
                metrics={[
                  { label: 'Taps Recorded', value: motor.features?.find((f: any) => f.id === 'tapCount')?.value ?? 0 },
                  { label: 'Avg Tap Interval', value: (motor.features?.find((f: any) => f.id === 'meanITI')?.value ?? 0).toFixed(0), unit: 'ms' },
                  {
                    label: 'Rhythm Variability',
                    value: (motor.features?.find((f: any) => f.id === 'cvITI')?.value ?? 0).toFixed(2),
                    flag: motor.features?.find((f: any) => f.id === 'isBradykinesiaDetected')?.value === 1 || motor.features?.find((f: any) => f.id === 'isArrhythmokinesiaDetected')?.value === 1
                  }
                ]}
              />
            </div>
          )}

          {/* 4. Speech Screening Card */}
          {speech && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconMicrophone size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Speech Screening</h4>
              </div>
              <MetricCardRow
                trustTier={speech.trustTier || 'moderate'}
                metrics={[
                  {
                    label: 'Speech Clarity',
                    value: ((speech.features?.find((f: any) => f.id === 'speechFraction')?.value ?? 0) * 100).toFixed(0),
                    unit: '%'
                  },
                  {
                    label: 'Pauses Detected',
                    value: (speech.features?.find((f: any) => f.id === 'pauseFrequency')?.value ?? 0).toFixed(1)
                  },
                  {
                    label: 'Volume Level',
                    value: (speech.features?.find((f: any) => f.id === 'averageVolume')?.value ?? 0).toFixed(2),
                    flag: speech.features?.find((f: any) => f.id === 'isHypophoniaDetected')?.value === 1
                  }
                ]}
              />
            </div>
          )}

          {/* 5. Gait Screening Card */}
          {gait && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconWalking size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Gait Screening</h4>
              </div>
              <MetricCardRow
                trustTier={gait.trustTier || 'moderate'}
                metrics={[
                  {
                    label: 'Steps/min (Cadence)',
                    value: (gait.data?.features?.find((f: any) => f.id === 'cadence')?.value ?? 0).toFixed(0),
                    flag: gait.data?.features?.find((f: any) => f.id === 'isAsymmetricalGait')?.value === 1
                  },
                  {
                    label: 'Step Count',
                    value: gait.data?.features?.find((f: any) => f.id === 'stepCount')?.value ?? 0
                  },
                  {
                    label: 'Postural Sway',
                    value: (gait.data?.features?.find((f: any) => f.id === 'posturalSway')?.value ?? 0).toFixed(2),
                    flag: gait.data?.features?.find((f: any) => f.id === 'hasHighPosturalSway')?.value === 1
                  }
                ]}
              />
            </div>
          )}

          {/* 6. Cognitive Screening Card */}
          {cognitive && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconBrain size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Cognitive Screening</h4>
              </div>
              <MetricCardRow
                trustTier={cognitive.trustTier || 'moderate'}
                metrics={[
                  {
                    label: 'Error Rate',
                    value: ((cognitive.features?.find((f: any) => f.id === 'errorRate')?.value ?? 0) * 100).toFixed(0),
                    unit: '%',
                    flag: cognitive.features?.find((f: any) => f.id === 'isCognitiveFatigueDetected')?.value === 1 || cognitive.features?.find((f: any) => f.id === 'isCognitiveImpairmentDetected')?.value === 1
                  },
                  {
                    label: 'Reaction Time',
                    value: (cognitive.features?.find((f: any) => f.id === 'meanReactionTime')?.value ?? 0).toFixed(0),
                    unit: 'ms'
                  },
                  {
                    label: 'Trials Completed',
                    value: cognitive.features?.find((f: any) => f.id === 'tapCount')?.value ?? 10
                  }
                ]}
              />
            </div>
          )}

          {/* 7. Skin Tracker Card */}
          {skin && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconSkin size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Skin Tracker</h4>
              </div>
              <MetricCardRow
                trustTier={skin.trustTier || 'insufficient'}
                metrics={[
                  {
                    label: 'Detected Pattern',
                    value: (skin.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value === 1)
                      ? 'No Skin Detected'
                      : (skin.data?.rawClassification?.className || 'Inconclusive'),
                    flag: (skin.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value === 1) || skin.trustTier === 'insufficient'
                  },
                  {
                    label: 'Confidence',
                    value: Math.round((skin.data?.rawClassification?.confidence ?? (skin.confidenceScore ? skin.confidenceScore / 100 : 0)) * 100),
                    unit: '%'
                  }
                ]}
              />
            </div>
          )}

          {/* 8. Medical Report OCR Card */}
          {ocr && (
            <div className="card flex-col gap-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <IconDocument size={22} color="var(--primary)" />
                <h4 style={{ fontSize: 17, color: 'var(--text-heading)' }}>Medical Report OCR</h4>
              </div>
              <MetricCardRow
                trustTier={ocr.ocrConfidence >= 65 ? 'high' : 'limited'}
                metrics={[
                  {
                    label: 'OCR Confidence',
                    value: Math.round(ocr.ocrConfidence ?? 0),
                    unit: '%',
                    flag: (ocr.ocrConfidence ?? 0) < 65
                  },
                  {
                    label: 'Text Length',
                    value: ocr.ocrTextLength ?? ocr.ocrRawText?.length ?? 0,
                    unit: 'chars'
                  }
                ]}
              />
              {(ocr.ocrRawText || ocr.ocrTextLength > 0) && (
                <div
                  style={{
                    background: 'var(--bg)',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    fontSize: 13,
                    color: 'var(--text-body)',
                    marginTop: 4,
                    maxHeight: 360,
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    lineHeight: 1.5
                  }}
                >
                  <strong style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>
                    Extracted Text:
                  </strong>
                  {ocr.ocrRawText}
                  {ocr.ocrTextLength > (ocr.ocrRawText?.length ?? 0) && (
                    <em style={{ display: 'block', marginTop: 8, color: 'var(--text-muted)' }}>
                      Showing the first {ocr.ocrRawText?.length ?? 0} of {ocr.ocrTextLength} characters (the rest did not fit in one QR code; the full text is on the patient's device).
                    </em>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 9. Collapsed Raw Debug Section */}
          <details style={{ marginTop: 'var(--space-md)' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, fontWeight: 600 }}>
              Raw Encrypted Payload (Debug)
            </summary>
            <div className="debug-json" style={{ marginTop: 8 }}>
              {JSON.stringify(decryptedData, null, 2)}
            </div>
          </details>

          {/* 10. Action Button */}
          <button className="btn-secondary" onClick={handleReset} style={{ marginTop: 'var(--space-md)' }}>
            <IconRefresh size={20} />
            Scan Another QR
          </button>
        </div>
      )}

      <style>{`@keyframes scanLine { 0% { top: 20%; } 50% { top: 80%; } 100% { top: 20%; } }`}</style>
    </div>
  );
}
