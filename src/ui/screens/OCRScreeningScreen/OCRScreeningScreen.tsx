import { useState } from 'react';
import { OcrModule } from '../../../modules/ocr/ocrModule';
import { db } from '../../../db';
// @ts-ignore
import { extractMedicalReport } from '../../../ml_engines/medicalOCR';
import { IconDocument, IconCamera, IconUpload, IconCheck, IconAlertCircle, IconRefresh } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';

export function OCRScreeningScreen({ onProceed }: { onProceed?: () => void } = {}) {
  const [statusMsg, setStatusMsg] = useState('Upload or capture a medical document.');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [rawText, setRawText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  
  const [isVerified, setIsVerified] = useState(false);
  const [savedResult, setSavedResult] = useState<any>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setIsProcessing(true);
    setStatusMsg('Processing image... This may take a few seconds.');
    setRawText('');
    setConfidence(null);
    setIsVerified(false);
    setSavedResult(null);

    try {
      const result = await extractMedicalReport(file);
      setConfidence(result.confidence);
      setRawText(result.rawText);
      setStatusMsg('OCR Complete. Awaiting human verification.');
    } catch (err: any) {
      console.error(err);
      setStatusMsg(err.message || 'Error processing image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = async () => {
    if (confidence === null) return;
    
    setIsProcessing(true);
    setStatusMsg('Saving verified document...');
    
    try {
      const ocrModule = new OcrModule();
      const signals = [{ timestamp: Date.now(), data: { rawText, confidence } }];
      
      const quality = await ocrModule.checkQuality(signals);
      const features = await ocrModule.extractFeatures(signals);
      const trust = await ocrModule.evaluate(quality, features, null);
      
      const docToSave = {
        profileId: 1, // TODO: Hardcoded profileId simplification
        type: 'MedicalReport',
        timestamp: Date.now(),
        ocrConfidence: confidence,
        ocrRawText: rawText,
        llmParsedFieldsJson: '{}', // Placeholder until LLM parses it
        humanVerified: true,
        verifiedAt: Date.now()
      };
      
      await db.medicalDocuments.add(docToSave as any);
      
      setIsVerified(true);
      setSavedResult({ ...docToSave, quality, features, trust });
      setStatusMsg('Document saved and verified successfully.');
    } catch (err: any) {
      console.error(err);
      setStatusMsg(`Error saving document: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconDocument size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Medical Report</h2>
        <p className="screen-instruction">Take a photo of any old medical paper.</p>
      </div>
      <div className={`status-bar ${statusMsg.includes('REJECTED') || statusMsg.includes('Error') ? 'error' : isVerified ? 'ok' : 'info'}`} style={{ marginBottom: 'var(--space-lg)' }}>{(statusMsg.includes('Error') || statusMsg.includes('REJECTED')) && <IconAlertCircle size={18} />}{isVerified && <IconCheck size={18} />}<span>{statusMsg}</span></div>
      {!isVerified && (
        <>
        {isProcessing ? (
          <div className="dropzone" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-md)', padding: 'var(--space-xl)', background: 'var(--primary-light)', border: '2px dashed var(--primary)', borderRadius: 'var(--radius-xl)', marginBottom: 'var(--space-lg)', minHeight: 160 }}>
            <div style={{ width: 36, height: 36, border: '3px solid var(--primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: 17 }}>Reading document...</span>
          </div>
        ) : (
          <>
          <div className="card" style={{ borderLeft: '4px solid var(--primary)', marginBottom: 'var(--space-md)' }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 'var(--space-sm)' }}>For a clearer read</p>
            <ul style={{ margin: 0, paddingLeft: 'var(--space-lg)', color: 'var(--text-body)', fontSize: 16, lineHeight: 1.7 }}>
              <li>Lay the paper flat in bright, even light.</li>
              <li>Avoid shadows and glare. Do not use the flash.</li>
              <li>Fill the frame with the page and hold steady.</li>
              <li>Printed text works best. Handwriting is not supported.</li>
            </ul>
          </div>
          <div className="pick-group">
            <label className="pick-option primary">
              <IconCamera size={32} color="currentColor" strokeWidth={1.5} />
              <span className="pick-title">Take photo</span>
              <span className="pick-sub">Use your camera</span>
              <input type="file" accept="image/*" capture="environment" onChange={handleFileChange} />
            </label>
            <label className="pick-option">
              <IconUpload size={32} color="currentColor" strokeWidth={1.5} />
              <span className="pick-title">Upload image</span>
              <span className="pick-sub">Choose from gallery or files</span>
              <input type="file" accept="image/*" onChange={handleFileChange} />
            </label>
          </div>
          </>
        )}
        </>
      )}
      {confidence !== null && !isVerified && (
        <div className="card flex-col gap-md">
          <div className="flex-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ color: 'var(--text-heading)' }}>Review &amp; Verify</h4>
            <span className={`ev-chip ${confidence >= 65 ? 'high' : 'limited'}`}>{confidence.toFixed(0)}% confidence</span>
          </div>
          {confidence < 65 && (<div className="status-bar warn"><IconAlertCircle size={18} /><span>Photo not clear. Type the important words or skip.</span></div>)}
          <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.5 }}>Review and correct this text before saving.</p>
          <textarea value={rawText} onChange={(e) => setRawText(e.target.value)} className="input-field" style={{ minHeight: 240 }} />
          <button className="btn-primary" onClick={handleConfirm} disabled={isProcessing || rawText.trim() === ''}><IconCheck size={22} />Confirm &amp; Save Document</button>
        </div>
      )}
      {isVerified && savedResult && (
        <div className="flex-col flex-1 gap-lg">
          <div className="status-bar ok"><IconCheck size={18} /><span>Document saved and verified.</span></div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Verified Document</p>
          
          <MetricCardRow
            trustTier={savedResult.trust?.tier || (savedResult.ocrConfidence >= 65 ? 'high' : 'limited')}
            metrics={[
              { 
                label: 'OCR Confidence', 
                value: Math.round(savedResult.ocrConfidence ?? 0), 
                unit: '%',
                flag: (savedResult.ocrConfidence ?? 0) < 65
              },
              { 
                label: 'Text Length', 
                value: savedResult.ocrRawText?.length ?? 0, 
                unit: 'chars' 
              }
            ]}
          />

          {onProceed && (
            <div style={{ marginTop: 'var(--space-md)' }}>
              <button className="btn-primary" onClick={onProceed}>
                View Clinical Results →
              </button>
            </div>
          )}

          <details style={{ marginTop: 'auto' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, fontWeight: 600 }}>Raw Data (Debug)</summary>
            <div className="debug-json" style={{ marginTop: 8 }}>{JSON.stringify(savedResult, null, 2)}</div>
          </details>
          <div style={{ marginTop: 'var(--space-md)' }}>
            <button className="btn-secondary" onClick={() => { setConfidence(null); setRawText(''); setIsVerified(false); setSavedResult(null); setStatusMsg('Upload or capture a medical document.'); }}><IconRefresh size={20} />Scan Another Document</button>
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}