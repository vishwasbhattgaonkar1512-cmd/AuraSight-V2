import { useState, useEffect } from 'react';
import { SkinModule } from '../../../modules/skin/skinModule';
import { StorageRepository } from '../../../core/storageRepository';
// @ts-ignore
import { analyzeSkin, warmUpSkinModel } from '../../../ml_engines/skinGraphEngine';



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

export function SkinScreeningScreen() {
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
          const errMsg = "📷 No skin detected in this photo — please retake a clear photo of the skin area you want to check.";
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
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Skin Tracker</h2>
      
      <div style={{ padding: '15px', background: '#ffebee', border: '1px solid #ffcdd2', borderRadius: '8px', marginBottom: '20px' }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#c62828', textAlign: 'center' }}>
          ⚠️ Visual change tracking only — not a diagnosis
        </h3>
      </div>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#e0f7fa', borderRadius: '8px' }}>
        <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>Select Skin Photo</p>
        <input 
          type="file" 
          accept="image/*" 
          capture="environment" 
          onChange={handleFileChange}
          disabled={isProcessing}
          style={{ width: '100%' }}
        />
      </div>

      <div style={{ marginBottom: '20px', color: statusMsg.includes('Error') ? 'red' : '#333' }}>
        <strong>Status:</strong> {statusMsg}
      </div>
      
      {imagePreview && (
        <div style={{ marginBottom: '20px' }}>
          <img src={imagePreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px' }} />
        </div>
      )}

      {resultJson && (
        <div style={{ padding: '15px', background: '#f5f5f5', borderRadius: '8px', fontSize: '12px', overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 10px 0' }}>Raw Classification Result JSON</h3>
          <pre>{JSON.stringify(resultJson, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}