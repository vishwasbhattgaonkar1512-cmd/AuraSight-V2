import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { db } from '../../../db';
import { QRPassport } from '../../../core/qrPassport';

const WORDS = [
  'apple', 'river', 'stone', 'cloud', 'eagle', 'flame', 'glass', 'heart',
  'ocean', 'pearl', 'raven', 'shark', 'tiger', 'vapor', 'wheat', 'zebra'
];

function generatePassphrase(): string {
  const selected = [];
  for (let i = 0; i < 6; i++) {
    selected.push(WORDS[Math.floor(Math.random() * WORDS.length)]);
  }
  return selected.join('-');
}

export function QRPassportScreen() {
  const [passphrase] = useState(generatePassphrase());
  
  const [qrImages, setQrImages] = useState<string[]>([]);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [status, setStatus] = useState('Loading latest screening result...');

  useEffect(() => {
    async function loadAndEncrypt() {
      try {
        const latestResult = await db.faceScreeningResults.orderBy('timestamp').reverse().first();
        if (!latestResult) {
          setStatus('No face screening results found in local database.');
          return;
        }

        setStatus('Encrypting payload...');
        const passport = new QRPassport();
        const encrypted = await passport.encryptPayload(latestResult, passphrase);
        const chunked = passport.chunkForQR(encrypted, 1500);
        

        const urls = await Promise.all(
          chunked.map(chunk => QRCode.toDataURL(chunk, { width: 600, margin: 2, errorCorrectionLevel: 'M' }))
        );
        setQrImages(urls);
        setStatus('Ready to share.');
      } catch (err: any) {
        setStatus(`Encryption failed: ${err.message}`);
      }
    }
    loadAndEncrypt();
  }, [passphrase]);

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Share Offline QR Passport</h2>
      <p style={{ color: '#555' }}>Status: {status}</p>

      {qrImages.length > 0 && (
        <div style={{ background: '#f5f5f5', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 15px 0' }}>Security Passphrase</h3>
          <p style={{ fontSize: '18px', fontWeight: 'bold', letterSpacing: '1px', color: '#0F6B66', margin: '0 0 20px 0' }}>
            {passphrase}
          </p>
          <p style={{ fontSize: '12px', color: '#666', marginBottom: '20px' }}>
            The receiver must enter this exact passphrase to decrypt your health data.
          </p>

          <div>
            <img src={qrImages[currentChunkIndex]} alt={`QR Code ${currentChunkIndex + 1}`} style={{ display: 'block', margin: '0 auto', border: '1px solid #ccc' }} id="qr-code-image" />
          </div>

          <div style={{ marginTop: '15px' }}>
            <p>Chunk {currentChunkIndex + 1} of {qrImages.length}</p>
            {qrImages.length > 1 && (
              <div>
                <button 
                  onClick={() => setCurrentChunkIndex(c => Math.max(0, c - 1))}
                  disabled={currentChunkIndex === 0}
                  style={{ marginRight: '10px' }}
                >
                  Previous
                </button>
                <button 
                  onClick={() => setCurrentChunkIndex(c => Math.min(qrImages.length - 1, c + 1))}
                  disabled={currentChunkIndex === qrImages.length - 1}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

