import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { QRPassport } from '../../../core/qrPassport';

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
          videoRef.current.setAttribute('playsinline', 'true'); // Required for iOS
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
      console.log('Using scanner: BarcodeDetector');
    } else {
      console.log('Using scanner: jsQR');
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
          console.warn('BarcodeDetector failed, falling back to jsQR', e);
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
              console.log('QR chunk scanned:', idx, 'of', total);
              if (Object.keys(next).length === total) {
                console.log('All chunks captured!');
                setStatusMsg('All chunks captured! Enter passphrase to decrypt.');
              } else {
                setStatusMsg(`Scanned ${Object.keys(next).length} of ${total} chunks. Switch to next QR code.`);
              }
              return next;
            });
          }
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
      console.log('Decryption successful');
      setDecryptedData(data);
      setStatusMsg('Decryption successful.');
    } catch (err: any) {
      console.log('Decryption failed:', err.message);
      setStatusMsg(`Decryption failed: ${err.message}`);
      setDecryptedData(null);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Scan Offline QR Passport</h2>
      
      {!isComplete && (
        <>
          <div style={{ marginBottom: '15px', color: hasPermission === false ? 'red' : '#333' }}>
            <strong>Status:</strong> {statusMsg}
          </div>
          <div style={{ position: 'relative', width: '100%', height: '300px', background: '#000', borderRadius: '8px', overflow: 'hidden' }}>
            <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted playsInline />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
          </div>
        </>
      )}

      {isComplete && !decryptedData && (
        <div style={{ background: '#f5f5f5', padding: '20px', borderRadius: '8px', marginTop: '20px' }}>
          <h3 style={{ margin: '0 0 15px 0' }}>All Chunks Captured</h3>
          <p style={{ color: statusMsg.includes('failed') ? 'red' : '#333', marginBottom: '15px' }}>{statusMsg}</p>
          <input 
            type="text" 
            placeholder="Enter Passphrase" 
            value={passphrase} 
            onChange={e => setPassphrase(e.target.value)}
            style={{ padding: '10px', width: '100%', boxSizing: 'border-box', marginBottom: '15px' }}
          />
          <button 
            onClick={handleDecrypt}
            style={{ padding: '10px 20px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', width: '100%' }}
          >
            Decrypt Data
          </button>
        </div>
      )}

      {decryptedData && (
        <div style={{ marginTop: '20px', padding: '15px', background: '#e8f5e9', borderRadius: '8px', fontSize: '12px' }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#2e7d32' }}>Decrypted Evidence Data</h3>
          <pre style={{ overflowX: 'auto' }}>{JSON.stringify(decryptedData, null, 2)}</pre>
          <button 
            onClick={() => {
              setScannedChunks({});
              setTotalChunks(null);
              setDecryptedData(null);
              setPassphrase('');
              setStatusMsg('Waiting for camera...');
            }}
            style={{ padding: '8px 16px', background: '#2e7d32', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '15px' }}
          >
            Scan Another
          </button>
        </div>
      )}
    </div>
  );
}



