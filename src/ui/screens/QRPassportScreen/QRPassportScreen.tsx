import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { db } from '../../../db';
import { QRPassport } from '../../../core/qrPassport';
import { compactPassport } from '../../../core/passportCodec';
import { computeClinicalFirewallVerdict } from '../../../core/clinicalFirewall';
import {
  IconQrCode, IconLock, IconAirplane, IconChevronLeft,
  IconChevronRight, IconCheck, IconShare, IconCopy, IconEye, IconEyeOff
} from '../../components/Icons';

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

// Max characters of extracted report text carried in the passport.
const MAX_OCR_CHARS = 6000;
// One QR code should carry the whole passport. 1400 characters at low error
// correction is QR version 27 (121x121 modules), which phones still scan from a
// screen. Report text is trimmed to fit. (A 2500-char code cannot even be
// encoded once data grows.)
const MAX_SINGLE_QR_CHARS = 1400;
const QR_HEADER_CHARS = 4;   // the "1/1:" prefix

export function QRPassportScreen() {
  const [passphrase] = useState(generatePassphrase());
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const [qrImages, setQrImages] = useState<string[]>([]);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [status, setStatus] = useState('Loading latest screening result...');

  useEffect(() => {
    async function loadAndEncrypt() {
      try {
        const [latestFace, moduleResults, latestOcr, verdict] = await Promise.all([
          db.faceScreeningResults.orderBy('timestamp').reverse().first(),
          db.moduleResults.toArray(),
          db.medicalDocuments.orderBy('timestamp').reverse().first(),
          computeClinicalFirewallVerdict().catch(() => null)
        ]);

        const latestByModule: Record<string, any> = {};
        for (const row of moduleResults) {
          if (!latestByModule[row.moduleId] || row.timestamp > latestByModule[row.moduleId].timestamp) {
            latestByModule[row.moduleId] = row;
          }
        }

        const hasAnyData = latestFace || Object.keys(latestByModule).length > 0 || latestOcr;
        if (!hasAnyData) {
          setStatus('No screening results found in local database. Please complete a test first.');
          return;
        }

        setStatus('Encrypting multi-modal evidence bundle...');

        // Build lean, essential payload for fast single-QR transmission
        const compactFace = latestFace ? {
          earLeft: Number(latestFace.earLeft?.toFixed(2) ?? 0),
          earRight: Number(latestFace.earRight?.toFixed(2) ?? 0),
          facialAsymmetry: Number(latestFace.facialAsymmetry?.toFixed(2) ?? 0),
          mouthRigidity: Number(latestFace.mouthRigidity?.toFixed(4) ?? 0),
          trustTier: latestFace.trustTier || 'high'
        } : null;

        const compactModules: Record<string, any> = {};
        if (latestByModule.motor) {
          compactModules.motor = {
            trustTier: latestByModule.motor.trustTier || 'moderate',
            features: [
              { id: 'tapCount', value: latestByModule.motor.features?.find((f: any) => f.id === 'tapCount')?.value ?? 0 },
              { id: 'meanITI', value: Number((latestByModule.motor.features?.find((f: any) => f.id === 'meanITI')?.value ?? 0).toFixed(0)) },
              { id: 'cvITI', value: Number((latestByModule.motor.features?.find((f: any) => f.id === 'cvITI')?.value ?? 0).toFixed(2)) },
              { id: 'isBradykinesiaDetected', value: latestByModule.motor.features?.find((f: any) => f.id === 'isBradykinesiaDetected')?.value ?? 0 },
              { id: 'isArrhythmokinesiaDetected', value: latestByModule.motor.features?.find((f: any) => f.id === 'isArrhythmokinesiaDetected')?.value ?? 0 }
            ]
          };
        }
        if (latestByModule.speech) {
          compactModules.speech = {
            trustTier: latestByModule.speech.trustTier || 'moderate',
            features: [
              { id: 'speechFraction', value: Number((latestByModule.speech.features?.find((f: any) => f.id === 'speechFraction')?.value ?? 0).toFixed(2)) },
              { id: 'pauseFrequency', value: Number((latestByModule.speech.features?.find((f: any) => f.id === 'pauseFrequency')?.value ?? 0).toFixed(1)) },
              { id: 'averageVolume', value: Number((latestByModule.speech.features?.find((f: any) => f.id === 'averageVolume')?.value ?? 0).toFixed(2)) },
              { id: 'isHypophoniaDetected', value: latestByModule.speech.features?.find((f: any) => f.id === 'isHypophoniaDetected')?.value ?? 0 }
            ]
          };
        }
        if (latestByModule.gait) {
          const gaitFeatures = latestByModule.gait.data?.features || latestByModule.gait.features || [];
          compactModules.gait = {
            trustTier: latestByModule.gait.trustTier || 'moderate',
            data: {
              features: [
                { id: 'cadence', value: Number((gaitFeatures.find((f: any) => f.id === 'cadence')?.value ?? 0).toFixed(0)) },
                { id: 'stepCount', value: gaitFeatures.find((f: any) => f.id === 'stepCount')?.value ?? 0 },
                { id: 'posturalSway', value: Number((gaitFeatures.find((f: any) => f.id === 'posturalSway')?.value ?? 0).toFixed(2)) },
                { id: 'isAsymmetricalGait', value: gaitFeatures.find((f: any) => f.id === 'isAsymmetricalGait')?.value ?? 0 },
                { id: 'hasHighPosturalSway', value: gaitFeatures.find((f: any) => f.id === 'hasHighPosturalSway')?.value ?? 0 }
              ]
            }
          };
        }
        if (latestByModule.cognitive) {
          const cogFeatures = latestByModule.cognitive.features || [];
          compactModules.cognitive = {
            trustTier: latestByModule.cognitive.trustTier || 'moderate',
            features: [
              { id: 'errorRate', value: Number((cogFeatures.find((f: any) => f.id === 'errorRate')?.value ?? 0).toFixed(2)) },
              { id: 'meanReactionTime', value: Number((cogFeatures.find((f: any) => f.id === 'meanReactionTime')?.value ?? 0).toFixed(0)) },
              { id: 'tapCount', value: cogFeatures.find((f: any) => f.id === 'tapCount')?.value ?? 10 },
              { id: 'isCognitiveFatigueDetected', value: cogFeatures.find((f: any) => f.id === 'isCognitiveFatigueDetected')?.value ?? 0 },
              { id: 'isCognitiveImpairmentDetected', value: cogFeatures.find((f: any) => f.id === 'isCognitiveImpairmentDetected')?.value ?? 0 }
            ]
          };
        }
        if (latestByModule.skin) {
          compactModules.skin = {
            trustTier: latestByModule.skin.trustTier || 'insufficient',
            data: {
              rawClassification: {
                className: latestByModule.skin.data?.rawClassification?.className || 'Normal',
                confidence: Number((latestByModule.skin.data?.rawClassification?.confidence ?? (latestByModule.skin.confidenceScore ? latestByModule.skin.confidenceScore / 100 : 0)).toFixed(2))
              },
              features: [
                { id: 'notSkinDetected', value: latestByModule.skin.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value ?? 0 }
              ]
            }
          };
        }

        const passportData = {
          type: 'AuraSightPassport',
          version: 2,
          timestamp: Date.now(),
          verdict: verdict ? { level: verdict.level, label: verdict.label } : null,
          face: compactFace,
          modules: compactModules,
          ocr: latestOcr ? {
            ocrConfidence: Math.round(latestOcr.ocrConfidence ?? 0),
            // Extracted report text. It is trimmed below so everything fits ONE QR code;
            // the true length is sent too so the scanner can say when text was cut.
            ocrRawText: ((latestOcr as any).ocrRawText ? (latestOcr as any).ocrRawText.slice(0, MAX_OCR_CHARS) : ''),
            ocrTextLength: ((latestOcr as any).ocrRawText ? (latestOcr as any).ocrRawText.length : 0),
            timestamp: latestOcr.timestamp
          } : null
        };

        const passport = new QRPassport();

        // Pack the passport (short field names, values in fixed order) so more of
        // the report text fits, then aim for ONE QR code: keep as much text as fits.
        const packed = compactPassport(passportData);
        let shortenedNote = '';
        const ocrFull: string = packed.o?.t || '';
        const fits = async (n: number) => {
          if (packed.o) packed.o.t = ocrFull.slice(0, n);
          return (await passport.estimateEncryptedLength(packed)) + QR_HEADER_CHARS <= MAX_SINGLE_QR_CHARS;
        };
        if (packed.o && ocrFull.length > 0 && !(await fits(ocrFull.length))) {
          let lo = 0, hi = ocrFull.length;
          while (lo < hi) {                              // largest text length that still fits
            const mid = Math.ceil((lo + hi) / 2);
            if (await fits(mid)) lo = mid; else hi = mid - 1;
          }
          // cut at a line/word boundary where possible
          let cut = lo;
          const boundary = Math.max(ocrFull.lastIndexOf('\n', lo), ocrFull.lastIndexOf(' ', lo));
          if (boundary > lo * 0.8) cut = boundary;
          packed.o.t = ocrFull.slice(0, cut).trimEnd();
          shortenedNote = ` Report text shortened to fit one QR code (${packed.o.t.length} of ${packed.o.n} characters).`;
        }

        const encrypted = await passport.encryptPayload(packed, passphrase);
        // Normally exactly one chunk. Only if the screening data alone is too big
        // do we fall back to several codes.
        const chunked = passport.chunkForQR(encrypted, MAX_SINGLE_QR_CHARS - QR_HEADER_CHARS);

        const urls = await Promise.all(
          chunked.map(chunk => QRCode.toDataURL(chunk, { width: 720, margin: 2, errorCorrectionLevel: 'L' }))
        );
        setQrImages(urls);
        setStatus('Ready to share.' + shortenedNote);
      } catch (err: any) {
        setStatus(`Encryption failed: ${err.message}`);
      }
    }
    loadAndEncrypt();
  }, [passphrase]);

  const handleCopyPassphrase = async () => {
    try {
      await navigator.clipboard.writeText(passphrase);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy
      const el = document.createElement('textarea');
      el.value = passphrase;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShareQR = async () => {
    const activeUrl = qrImages[currentChunkIndex];
    if (!activeUrl) return;

    try {
      const filename = `aurasight-passport-qr-${currentChunkIndex + 1}.png`;
      const res = await fetch(activeUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'AuraSight Clinical Passport QR',
          text: `AuraSight Encrypted Medical Evidence (Passphrase: ${passphrase})`
        });
        setShareMsg('QR code shared successfully.');
      } else {
        // Fallback: download QR image directly
        const link = document.createElement('a');
        link.href = activeUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setShareMsg('QR code image downloaded.');
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Sharing failed:', err);
        setShareMsg('Sharing failed: downloading image instead.');
        const link = document.createElement('a');
        link.href = activeUrl;
        link.download = `aurasight-qr-${currentChunkIndex + 1}.png`;
        link.click();
      }
    }

    setTimeout(() => setShareMsg(null), 3000);
  };

  const maskedPassphrase = '••••••••-••••••••-••••••••';

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconQrCode size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">QR Passport</h2>
        <p className="screen-instruction">Doctor scans this QR. No internet needed.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 14px', background: 'var(--primary-light)', borderRadius: 'var(--radius-full)', fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>
          <IconAirplane size={14} color="var(--primary)" />
          Works in Airplane Mode
        </div>
      </div>

      <div className={`status-bar ${status.includes('failed') || status.includes('No face') ? 'error' : status === 'Ready to share.' ? 'ok' : 'info'}`} style={{ marginBottom: 'var(--space-lg)' }}>
        {status === 'Ready to share.' && <IconCheck size={18} />}
        <span>{status}</span>
      </div>

      {shareMsg && (
        <div className="status-bar ok" style={{ marginBottom: 'var(--space-md)' }}>
          <IconCheck size={18} />
          <span>{shareMsg}</span>
        </div>
      )}

      {qrImages.length > 0 && (
        <div className="flex-col gap-lg flex-1">
          {/* Security Passphrase Card with API/Password Toggle & Copy Button */}
          <div className="card" style={{ borderLeft: '4px solid var(--primary)', padding: 'var(--space-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-sm)' }}>
              <div className="flex-row gap-sm" style={{ alignItems: 'center' }}>
                <IconLock size={18} color="var(--primary)" />
                <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                  Security Passphrase
                </p>
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  className="btn-ghost"
                  onClick={() => setShowPassphrase(!showPassphrase)}
                  style={{ padding: '4px 8px', fontSize: 13, gap: 4, height: 32 }}
                  title={showPassphrase ? 'Hide Passphrase' : 'Show Passphrase'}
                  aria-label={showPassphrase ? 'Hide Passphrase' : 'Show Passphrase'}
                >
                  {showPassphrase ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                  <span>{showPassphrase ? 'Hide' : 'Show'}</span>
                </button>

                <button
                  className="btn-ghost"
                  onClick={handleCopyPassphrase}
                  style={{
                    padding: '4px 8px',
                    fontSize: 13,
                    gap: 4,
                    height: 32,
                    color: copied ? 'var(--ev-high)' : 'var(--text-muted)'
                  }}
                  title="Copy Passphrase"
                  aria-label="Copy Passphrase"
                >
                  {copied ? <IconCheck size={16} color="var(--ev-high)" /> : <IconCopy size={16} />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Passphrase field */}
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 17,
                fontWeight: 700,
                color: showPassphrase ? 'var(--primary)' : 'var(--text-muted)',
                letterSpacing: showPassphrase ? '1px' : '2px',
                wordBreak: 'break-all',
                background: 'var(--bg)',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                marginBottom: 'var(--space-sm)',
                userSelect: 'all'
              }}
            >
              {showPassphrase ? passphrase : maskedPassphrase}
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              The doctor must enter this passphrase to open and decrypt your data.
            </p>
          </div>

          {/* QR Code Presentation */}
          <div className="card-elevated" style={{ textAlign: 'center', padding: 'var(--space-xl)' }}>
            <img
              src={qrImages[currentChunkIndex]}
              alt={`QR Code ${currentChunkIndex + 1} of ${qrImages.length}`}
              style={{ display: 'block', margin: '0 auto', maxWidth: '100%', borderRadius: 'var(--radius-md)' }}
              id="qr-code-image"
            />

            {qrImages.length > 1 && (
              <div className="flex-row gap-md" style={{ alignItems: 'center', justifyContent: 'center', marginTop: 'var(--space-lg)' }}>
                <button
                  className="btn-ghost"
                  onClick={() => setCurrentChunkIndex(c => Math.max(0, c - 1))}
                  disabled={currentChunkIndex === 0}
                  aria-label="Previous QR chunk"
                >
                  <IconChevronLeft size={20} />
                </button>
                <span style={{ fontWeight: 700, color: 'var(--text-muted)', fontSize: 15 }}>
                  {currentChunkIndex + 1} of {qrImages.length}
                </span>
                <button
                  className="btn-ghost"
                  onClick={() => setCurrentChunkIndex(c => Math.min(qrImages.length - 1, c + 1))}
                  disabled={currentChunkIndex === qrImages.length - 1}
                  aria-label="Next QR chunk"
                >
                  <IconChevronRight size={20} />
                </button>
              </div>
            )}

            {/* Share QR Code Image button */}
            <div style={{ marginTop: 'var(--space-lg)' }}>
              <button className="btn-primary" onClick={handleShareQR} style={{ width: '100%' }}>
                <IconShare size={20} color="white" />
                Share QR Code Image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
