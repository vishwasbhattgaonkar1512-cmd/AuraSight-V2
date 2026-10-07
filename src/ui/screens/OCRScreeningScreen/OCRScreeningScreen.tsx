import { useState } from 'react';
import { OcrModule } from '../../../modules/ocr/ocrModule';
import { db } from '../../../db';
// @ts-ignore
import { extractMedicalReport } from '../../../ml_engines/medicalOCR';

export function OCRScreeningScreen() {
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
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Medical OCR</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#e0f7fa', borderRadius: '8px' }}>
        <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>Select Document Image</p>
        <input 
          type="file" 
          accept="image/*" 
          capture="environment" 
          onChange={handleFileChange}
          disabled={isProcessing}
          style={{ width: '100%' }}
        />
      </div>

      <div style={{ marginBottom: '20px', color: statusMsg.includes('REJECTED') || statusMsg.includes('Error') ? 'red' : '#333' }}>
        <strong>Status:</strong> {statusMsg}
      </div>

      {isProcessing && <div style={{ marginBottom: '20px', fontStyle: 'italic' }}>Loading Tesseract engine and parsing...</div>}

      {confidence !== null && !isVerified && (
        <div style={{ padding: '15px', background: '#fff9c4', borderRadius: '8px', marginBottom: '20px' }}>
          <h3 style={{ margin: '0 0 10px 0' }}>Human Verification Required</h3>
          
          <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between' }}>
            <span><strong>Confidence:</strong> {confidence.toFixed(1)}%</span>
            {confidence < 65 && (
               <span style={{ color: 'red', fontWeight: 'bold' }}>Low confidence - please review carefully</span>
            )}
          </div>
          
          <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#555' }}>
            Please review and correct this text before saving. AI transcription may contain errors.
          </p>
          
          <textarea 
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            style={{ width: '100%', height: '300px', padding: '10px', boxSizing: 'border-box', fontFamily: 'monospace', marginBottom: '15px' }}
          />
          
          <button 
            onClick={handleConfirm}
            disabled={isProcessing || rawText.trim() === ''}
            style={{ padding: '10px 20px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', width: '100%', fontSize: '16px' }}
          >
            Confirm & Save Document
          </button>
        </div>
      )}

      {isVerified && savedResult && (
        <div style={{ textAlign: 'left', marginTop: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '8px', fontSize: '12px', overflowX: 'auto' }}>
          <h3>Verified Document Saved</h3>
          <pre>{JSON.stringify(savedResult, null, 2)}</pre>
          <button 
            onClick={() => {
              setConfidence(null);
              setRawText('');
              setIsVerified(false);
              setSavedResult(null);
              setStatusMsg('Upload or capture a medical document.');
            }}
            style={{ marginTop: '20px', padding: '10px 20px', background: '#0F6B66', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', width: '100%' }}
          >
            Scan Another Document
          </button>
        </div>
      )}
    </div>
  );
}