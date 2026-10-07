import { useState, useEffect } from 'react';
import { XaiModule } from '../../../modules/xai/xaiModule';
import { db } from '../../../db';

export function XAIExplainerScreen() {
  const [sessionGroups, setSessionGroups] = useState<{ day: string; moduleCount: number; modules: string[] }[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>('');
  const [downloadAccepted, setDownloadAccepted] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Select a session and accept the download warning to start.');
  const [progressData, setProgressData] = useState<{ progress: number; text: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [rawEvidence, setRawEvidence] = useState<any>(null);
  
  useEffect(() => {
    async function loadSessions() {
      const results = await db.moduleResults.toArray();
      const faceResults = await db.faceScreeningResults.toArray();
      const ocrResults = await db.medicalDocuments.toArray();

      const dayGroups = new Map<string, { modules: Set<string>; rowIds: number[] }>();

      function dayKey(ts: number) {
        const d = new Date(ts);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      }

      results.forEach(r => {
        const key = dayKey(r.timestamp);
        if (!dayGroups.has(key)) dayGroups.set(key, { modules: new Set(), rowIds: [] });
        dayGroups.get(key)!.modules.add(r.moduleId);
      });
      faceResults.forEach(r => {
        const key = dayKey(r.timestamp);
        if (!dayGroups.has(key)) dayGroups.set(key, { modules: new Set(), rowIds: [] });
        dayGroups.get(key)!.modules.add('face');
      });
      ocrResults.forEach(r => {
        const key = dayKey((r as any).timestamp);
        if (!dayGroups.has(key)) dayGroups.set(key, { modules: new Set(), rowIds: [] });
        dayGroups.get(key)!.modules.add('ocr');
      });

      const groups = Array.from(dayGroups.entries())
        .map(([day, info]) => ({ day, moduleCount: info.modules.size, modules: Array.from(info.modules) }))
        .sort((a, b) => b.day.localeCompare(a.day));

      setSessionGroups(groups);
    }
    loadSessions();
  }, []);

  const handleStart = async () => {
    if (!selectedDateKey) {
      setStatusMsg('Please select a session first.');
      return;
    }
    if (!downloadAccepted) {
      setStatusMsg('Please explicitly accept the ~300MB download warning.');
      return;
    }

    setIsProcessing(true);
    setStatusMsg('Initializing Clinical AI...');
    setResult(null);
    setRawEvidence(null);
    setProgressData(null);

    try {
      const xaiModule = new XaiModule();
      const signals = await xaiModule.collect(selectedDateKey, (p) => {
        setProgressData(p);
      });
      
      const signalData = signals[0].data;
      setRawEvidence(signalData.inputData);
      
      const quality = await xaiModule.checkQuality(signals);
      if (!quality.passed) {
        setStatusMsg(`Aborted: ${quality.reason}`);
        setIsProcessing(false);
        return;
      }

      const features = await xaiModule.extractFeatures(signals);
      const trust = await xaiModule.evaluate(quality, features, undefined);
      
      setResult({
        summary: signalData.finalSummary,
        isFallback: signalData.isFallback,
        trust
      });
      setStatusMsg('Analysis Complete.');
    } catch (err: any) {
      console.error(err);
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setProgressData(null);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2>Clinical Summary Explainer (XAI)</h2>
      <div style={{ marginBottom: '20px', padding: '15px', background: '#fff9c4', borderRadius: '8px', border: '1px solid #fbc02d' }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#f57f17' }}>⚠ Model Download Warning</h4>
        <p style={{ fontSize: '14px', margin: '0 0 10px 0' }}>This module will download a Qwen2-0.5B AI model (~300MB) the first time it is run. It requires Wi-Fi and may take a few minutes.</p>
        <label style={{ fontSize: '14px', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={downloadAccepted} onChange={(e) => setDownloadAccepted(e.target.checked)} disabled={isProcessing} style={{ marginRight: '10px' }} />
          <strong>I understand and authorize the 300MB model download.</strong>
        </label>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px' }}>Select Session to Summarize:</label>
        <select value={selectedDateKey} onChange={(e) => setSelectedDateKey(e.target.value)} disabled={isProcessing} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
          <option value="">-- Choose a Session --</option>
          {sessionGroups.map(g => {
            const parts = g.day.split('-');
            const formattedDate = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : g.day;
            return (
              <option key={g.day} value={g.day}>
                {formattedDate} — {g.moduleCount} modules: {g.modules.join(', ')}
              </option>
            );
          })}
        </select>
      </div>
      
      <button onClick={handleStart} disabled={isProcessing || !downloadAccepted || !selectedDateKey} style={{ width: '100%', padding: '15px', background: '#0F6B66', color: '#fff', border: 'none', borderRadius: '4px', cursor: (isProcessing || !downloadAccepted || !selectedDateKey) ? 'not-allowed' : 'pointer', fontSize: '16px', opacity: (isProcessing || !downloadAccepted || !selectedDateKey) ? 0.6 : 1 }}>
        {isProcessing ? 'Generating Summary...' : 'Generate Clinical Summary'}
      </button>

      <div style={{ marginTop: '20px', color: statusMsg.includes('Error') ? 'red' : '#333' }}>
        <strong>Status:</strong> {statusMsg}
      </div>

      {progressData && (
        <div style={{ marginTop: '15px' }}>
          <div style={{ fontSize: '12px', marginBottom: '5px' }}>{progressData.text}</div>
          <div style={{ width: '100%', background: '#ccc', height: '10px', borderRadius: '5px' }}>
            <div style={{ width: `${Math.max(0, Math.min(100, progressData.progress * 100))}%`, background: '#0F6B66', height: '10px', borderRadius: '5px' }}></div>
          </div>
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', gap: '20px', marginTop: '30px', flexDirection: 'row', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 400px', padding: '15px', background: result.isFallback ? '#ffebee' : '#e8f5e9', border: `2px solid ${result.isFallback ? '#f44336' : '#4caf50'}`, borderRadius: '8px' }}>
            <h3 style={{ margin: '0 0 15px 0', color: result.isFallback ? '#c62828' : '#2e7d32' }}>{result.isFallback ? '⚠ Safe Static Fallback' : '✓ AI Generated Summary'}</h3>
            {result.isFallback && <p style={{ fontSize: '12px', color: '#c62828', fontWeight: 'bold' }}>Note: The LLM output was intercepted and discarded by the Hallucination Validation Layer.</p>}
            <p><strong>Overall Summary:</strong><br/>{result.summary.overallSummary}</p>
            <p><strong>Highlights:</strong></p>
            <ul>{result.summary.biomarkerHighlights?.map((h: string, i: number) => <li key={i}>{h}</li>)}</ul>
            <p><strong>Extracted Labs:</strong></p>
            <pre style={{ fontSize: '12px', background: '#fff', padding: '10px' }}>{JSON.stringify(result.summary.extractedLabs, null, 2)}</pre>
            <p><strong>Recommendation:</strong><br/>{result.summary.recommendation}</p>
            {result.summary._flaggedNumbers && <div style={{ marginTop: '15px', fontSize: '11px', color: '#666' }}><em>Internal Diagnostic - Flagged Hallucinations: {JSON.stringify(result.summary._flaggedNumbers)}</em></div>}
          </div>
          <div style={{ flex: '1 1 300px', padding: '15px', background: '#f5f5f5', border: '1px solid #ccc', borderRadius: '8px', overflowX: 'auto' }}>
            <h3 style={{ margin: '0 0 15px 0' }}>Raw Evidence Data</h3>
            <pre style={{ fontSize: '10px', maxHeight: '500px', overflowY: 'auto' }}>{JSON.stringify(rawEvidence, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}