import { useState, useEffect } from 'react';
import { SkinModule } from '../../../modules/skin/skinModule';
import { StorageRepository } from '../../../core/storageRepository';
// @ts-ignore
import { analyzeSkin, warmUpSkinModel } from '../../../ml_engines/skinGraphEngine';
import { IconSkin, IconCamera, IconUpload, IconCheck, IconAlertCircle } from '../../components/Icons';
import { MetricCardRow } from '../../components/MetricCard';



// TODO (Provisional Heuristic): This is an untuned, lightweight pre-check using basic image statistics 
// to catch obviously non-skin images (like walls or furniture). It is NOT a trained classifier.
// It will have false positives/negatives (e.g. pale rashes, certain lighting) and needs real-world calibration.
function estimateSkinLikePixelRatio(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d')!;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let skinLikeCount = 0;
  const totalPixels = width * height;
  // Sample every 4th pixel for speed
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i+1], b = data[i+2];
    // Simple skin-tone heuristic (not perfect, just a sanity filter)
    const max = Math.max(r,g,b), min = Math.min(r,g,b);
    const isSkinLike = r > 60 && g > 30 && b > 15 &&
      (max - min) > 15 && Math.abs(r - g) > 10 && r > g && r > b;
    if (isSkinLike) skinLikeCount++;
  }
  return skinLikeCount / (totalPixels / 4);
}

export function SkinScreeningScreen({ onProceed }: { onProceed?: () => void } = {}) {
  const [statusMsg, setStatusMsg] = useState('Upload or capture a skin photo.');
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultJson, setResultJson] = useState<any>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    // Cache/warm up model on mount
    warmUpSkinModel().catch(console.error);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setIsProcessing(true);
    setStatusMsg('Processing image...');
    setResultJson(null);
    
    const url = URL.createObjectURL(file);
    setImagePreview(url);

    try {
      // 1. tf.browser.fromPixels requires HTMLImageElement, Canvas, or Video
      const img = new Image();
      img.src = url;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // 1.5 Provisional Skin Tone Heuristic Pre-Check
      const c = document.createElement('canvas');
      c.width = Math.min(img.naturalWidth || img.width, 300);
      c.height = Math.min(img.naturalHeight || img.height, 300);
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const ratio = estimateSkinLikePixelRatio(c);
        if (ratio < 0.15) { // Provisional threshold
          const errMsg = "No skin detected in this photo - please retake a clear photo of the skin area you want to check.";
          setStatusMsg(errMsg);
          
          const resultDoc = {
            sessionId: Date.now(),
            moduleId: 'skin',
            timestamp: Date.now(),
            qualityScore: 0,
            qualityPassed: false,
            trustTier: 'insufficient',
            confidenceScore: 0,
            explanation: "This photo does not appear to contain visible skin. Please retake the photo of the skin area.",
            data: { 
              features: [
                { id: 'notSkinDetected', value: 1, confidence: 90 },
                { id: 'skinLikePixelRatio', value: ratio, confidence: 90 }
              ], 
              rawClassification: null 
            }
          };
          const storage = new StorageRepository();
          await storage.saveResult(resultDoc as any);
          setResultJson(resultDoc);
          return;
        }
      }

      // 2. Classify - pass raw image directly, NO normalization here!
      const rawResult = await analyzeSkin(img);
      
      // 3. Process via AuraModule
      const skinModule = new SkinModule();
      const signals = [{ timestamp: Date.now(), data: rawResult }];
      
      const quality = await skinModule.checkQuality(signals);
      const features = await skinModule.extractFeatures(signals);
      const trust = await skinModule.evaluate(quality, features, undefined);
      
      const resultDoc = {
        sessionId: Date.now(),
        moduleId: 'skin',
        timestamp: Date.now(),
        qualityScore: quality.score,
        qualityPassed: quality.passed,
        trustTier: trust.tier,
        confidenceScore: trust.confidenceScore,
        explanation: quality.reason || '',
        data: { features, rawClassification: rawResult }
      };

      // TODO: If a previous photo of the "same" tagged area exists in mediaRefs,
      // load it for comparison here. (Skipping for v1 to keep core tracking simple)
      
      const storage = new StorageRepository();
      await storage.saveResult(resultDoc);
      
      setResultJson(resultDoc);
      setStatusMsg(quality.passed ? 'Classification successful and saved.' : 'Low confidence classification saved.');
      
    } catch (err: any) {
      console.error(err);
      setStatusMsg(err.message || 'Error processing image.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="screen-container">
      <div className="screen-header">
        <div className="screen-icon-wrap"><IconSkin size={48} strokeWidth={1.5} /></div>
        <h2 className="screen-title">Skin Tracker</h2>
        <p className="screen-instruction">This is visual tracking only.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 14px', background: 'var(--ev-limited-bg)', borderRadius: 'var(--radius-full)', fontSize: 13, fontWeight: 700, color: 'var(--ev-limited)' }}><IconAlertCircle size={14} color="var(--ev-limited)" />Not a medical test</div>
      </div>
      <div className={`status-bar ${statusMsg.includes('Error') || statusMsg.includes('No skin') ? 'error' : isProcessing ? 'info' : resultJson ? 'ok' : 'info'}`} style={{ marginBottom: 'var(--space-lg)' }}>{(statusMsg.includes('Error') || statusMsg.includes('No skin')) && <IconAlertCircle size={18} />}{resultJson && !statusMsg.includes('Error') && <IconCheck size={18} />}<span>{statusMsg}</span></div>
      {imagePreview && (<div style={{ marginBottom: 'var(--space-lg)', borderRadius: 'var(--radius-xl)', overflow: 'hidden', border: '2px solid var(--border)', boxShadow: 'var(--shadow-md)' }}><img src={imagePreview} alt="Skin photo preview" style={{ width: '100%', maxHeight: 280, objectFit: 'cover', display: 'block' }} /></div>)}
      {isProcessing ? (
          <div className="dropzone" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-md)', padding: 'var(--space-xl)', background: 'var(--primary-light)', border: '2px dashed var(--primary)', borderRadius: 'var(--radius-xl)', marginBottom: 'var(--space-lg)', minHeight: 140 }}>
            <div style={{ width: 36, height: 36, border: '3px solid var(--primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: 17 }}>Analysing skin...</span>
          </div>
        ) : (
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
        )}
      {resultJson && (
        <div className="flex-col gap-lg">
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Classification Result</p>
          
          <MetricCardRow
            trustTier={resultJson.trustTier || 'insufficient'}
            metrics={[
              { 
                label: 'Detected Pattern', 
                value: (resultJson.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value === 1) 
                  ? 'No Skin Detected' 
                  : (resultJson.data?.rawClassification?.className || 'Inconclusive'),
                flag: (resultJson.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value === 1) || 
                      (resultJson.trustTier === 'insufficient') || (resultJson.trustTier === 'limited')
              },
              { 
                label: 'Confidence', 
                value: (resultJson.data?.features?.find((f: any) => f.id === 'notSkinDetected')?.value === 1)
                  ? 0
                  : Math.round((resultJson.data?.rawClassification?.confidence ?? (resultJson.confidenceScore ? resultJson.confidenceScore / 100 : 0)) * 100), 
                unit: '%',
                flag: (resultJson.trustTier === 'insufficient')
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

          <details style={{ marginTop: 'var(--space-md)' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, fontWeight: 600 }}>Raw Data (Debug)</summary>
            <div className="debug-json" style={{ marginTop: 8 }}>{JSON.stringify(resultJson, null, 2)}</div>
          </details>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}