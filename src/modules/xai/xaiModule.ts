import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';
import { db } from '../../db';
import { CreateMLCEngine } from '@mlc-ai/web-llm';

export class XaiModule implements AuraModule {
  moduleId = 'xai';
  displayName = 'Clinical Summary (XAI)';
  private static cachedEngine: any = null;

  private validateNoDiagnosticLanguage(outputData: any): { passed: boolean; reason: string } {
    let text = JSON.stringify(outputData).toLowerCase();
    if (outputData && outputData._raw) {
      text += ' ' + String(outputData._raw).toLowerCase();
    }

    const forbiddenPatterns = [
      'diagnos', 'malignan', 'cancer', 'tumou?r', 'carcinoma',
      'leukemia', 'leukaemia', 'disease', 'disorder', 'syndrome',
      'has been found to have', 'suffering from', 'patient has',
      'condition is', 'confirmed case', 'positive for'
    ];

    for (const pattern of forbiddenPatterns) {
      const regex = new RegExp(pattern, 'i');
      if (regex.test(text)) {
        return {
          passed: false,
          reason: `Output contained diagnostic/disease language ("${pattern}"), which is strictly forbidden. This is a safety-critical block, not a formatting issue.`
        };
      }
    }
    return { passed: true, reason: '' };
  }

  private validateModuleNamesReferenced(outputData: any, distinctModules: string[]): { passed: boolean; reason: string } {
    const summaryText = JSON.stringify(outputData).toLowerCase();
    const moduleKeywords: Record<string, string[]> = {
      face: ['face', 'facial'],
      motor: ['motor', 'tapping', 'finger'],
      speech: ['speech', 'voice', 'speaking'],
      cognitive: ['cognitive', 'memory', 'reaction'],
      ocr: ['lab', 'document', 'report'],
      skin: ['skin'],
      gait: ['gait', 'walk', 'walking']
    };
    const actualModules = new Set(distinctModules);
    const allKeywordGroups = Object.entries(moduleKeywords);
    for (const [moduleId, keywords] of allKeywordGroups) {
      if (actualModules.has(moduleId)) continue;
      const mentioned = keywords.some(kw => summaryText.includes(kw));
      if (mentioned) {
        return { passed: false, reason: `Summary mentions "${moduleId}"-related content, but this module was not actually completed in this session.` };
      }
    }
    return { passed: true, reason: '' };
  }

  private buildImprovedPrompt(biomarkerData: any, rawOcrText: string): string {
    const hasOcr = rawOcrText && rawOcrText.trim().length > 0;

    const availableModules: string[] = [];
    if (biomarkerData.face && biomarkerData.face.length > 0) availableModules.push('face');
    if (biomarkerData.results) {
      const resultModules = new Set(biomarkerData.results.map((r: any) => r.moduleId));
      availableModules.push(...Array.from(resultModules) as string[]);
    }
    if (hasOcr) availableModules.push('ocr/medical document');

    const moduleList = availableModules.join(', ');

    return `You are a strict clinical JSON generator for an offline health-screening tool.

RULES (follow exactly):
1. You have received data for ONLY these modules: [${moduleList}].
2. Do NOT mention, invent, guess, or reference ANY module, test, or
   assessment type that is not in this exact list. For example, if
   "motor" is not in [${moduleList}], never write the word "motor"
   or "tapping" anywhere in your response.
3. Never diagnose any disease. Only describe what was measured, in
   plain, calm, everyday language a non-doctor can understand.
4. ${hasOcr
      ? 'Medical document text is provided below — extract real lab values from it into "extractedLabs".'
      : 'No medical document was provided. "extractedLabs" MUST be exactly {}.'}
5. Every number in your response MUST come directly from the data
   below. Never invent or estimate a number.
6. Output MUST be ONLY this exact JSON structure, nothing else, no
   markdown, no commentary:
{"extractedLabs": {}, "outOfRange": [], "biomarkerHighlights": [], "overallSummary": "", "recommendation": "Please consult a qualified doctor for interpretation and advice."}

Digital biomarker data (JSON):
${JSON.stringify(biomarkerData)}

Medical document text:
${hasOcr ? rawOcrText : '(none provided)'}

Write "overallSummary" as 2-4 plain-language sentences describing
ONLY the modules in [${moduleList}]. Write "biomarkerHighlights" as
one short sentence per module in [${moduleList}], in plain language.`;
  }

  private validateStructuralCompleteness(inputData: any, outputData: any): { passed: boolean; reason: string } {
    if (!outputData) return { passed: false, reason: "Output is entirely missing." };
    const summary = outputData.overallSummary?.trim();
    if (!summary || summary === '' || summary.toLowerCase() === 'no summary provided' || summary === 'string') {
      return { passed: false, reason: "Model failed to generate a descriptive overallSummary." };
    }
    const rawOcr = (inputData.rawOcrText || '').trim();
    const extractedLabsKeys = Object.keys(outputData.extractedLabs || {});
    if (rawOcr === '' && extractedLabsKeys.length > 0) {
      return { passed: false, reason: "Model misclassified biomarker data as lab values (raw OCR text was empty)." };
    }
    return { passed: true, reason: "" };
  }

  private validateAgainstHallucination(inputData: any, outputData: any): { passed: boolean; flaggedNumbers: number[] } {
    if (!outputData || outputData._parseError) return { passed: false, flaggedNumbers: [] };
    const inputStr = JSON.stringify(inputData);
    const numRegex = /\b\d+(?:\.\d+)?\b/g;
    const inputMatches = inputStr.match(numRegex) || [];
    const inputNumbers = inputMatches.map(Number);

    const { recommendation, _raw, ...restOutput } = outputData;
    let outputStr = JSON.stringify(restOutput);
    outputStr = outputStr.replace(/(^|\n|\\n)\s*\d+\.\s/g, ' ');

    const outputMatches = outputStr.match(numRegex) || [];
    const outputNumbers = outputMatches.map(Number);
    const flaggedNumbers: number[] = [];

    for (const outNum of outputNumbers) {
      let found = false;
      for (const inNum of inputNumbers) {
        if (Math.abs(outNum - inNum) < 0.01) {
          found = true;
          break;
        }
      }
      if (!found) flaggedNumbers.push(outNum);
    }
    if (flaggedNumbers.length > 0) {
      console.warn('HALLUCINATION CHECK: flagged numbers not in input:', flaggedNumbers);
      return { passed: false, flaggedNumbers };
    }
    return { passed: true, flaggedNumbers: [] };
  }

  private async runImprovedLLMCall(
    biomarkerData: any,
    rawOcrText: string,
    progressCallback?: (p: {progress: number, text: string}) => void
  ): Promise<any> {
    const MODEL = 'Qwen2-0.5B-Instruct-q4f16_1-MLC';
    if (!XaiModule.cachedEngine) {
      XaiModule.cachedEngine = await CreateMLCEngine(MODEL, {
        initProgressCallback: progressCallback
      });
    }
    const prompt = this.buildImprovedPrompt(biomarkerData, rawOcrText);
    let reply;
    try {
      reply = await XaiModule.cachedEngine.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 600
      });
    } catch (err: any) {
      console.error('LLM Engine Error (Device Lost / Disposed):', err);
      if (XaiModule.cachedEngine && typeof XaiModule.cachedEngine.unload === 'function') {
        try { await XaiModule.cachedEngine.unload(); } catch(e) {}
      }
      XaiModule.cachedEngine = null;
      return { _parseError: true, _raw: 'LLM Engine Crash: ' + err.message };
    }
    const text = reply.choices[0]?.message?.content || '';
    const cleaned = text.replace(/```json|```/gi, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      return { _parseError: true, _raw: text };
    }
  }

  async collect(dateKey?: string, progressCallback?: (p: {progress: number, text: string}) => void): Promise<RawSignal[]> {
    const allResults = await db.moduleResults.toArray();
    const faceResults = await db.faceScreeningResults.toArray();
    const medDocs = await db.medicalDocuments.toArray();
    
    function dayKey(ts: number) {
      const d = new Date(ts);
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }

    const relevantResults = dateKey ? allResults.filter(r => dayKey(r.timestamp) === dateKey) : allResults;
    const relevantFace = dateKey ? faceResults.filter(r => dayKey(r.timestamp) === dateKey) : faceResults;
    const relevantDocs = dateKey ? medDocs.filter(r => dayKey((r as any).timestamp) === dateKey) : medDocs;

    const distinctModules = new Set<string>();
    relevantResults.forEach(r => distinctModules.add(r.moduleId));
    relevantFace.forEach(() => distinctModules.add('face'));
    relevantDocs.forEach(() => distinctModules.add('ocr'));

    const inputData = {
      biomarkerData: { results: relevantResults, face: relevantFace },
      rawOcrText: relevantDocs.map(d => (d as any).ocrRawText).join('\n')
    };

    if (distinctModules.size < 2) {
      return [{
        timestamp: Date.now(),
        data: { inputData, distinctModules: Array.from(distinctModules), llmRan: false, finalSummary: null, isFallback: false }
      }];
    }

    const rawOutput = await this.runImprovedLLMCall(inputData.biomarkerData, inputData.rawOcrText, progressCallback);
    
    console.log('RAW LLM OUTPUT (before any validation):', JSON.stringify(rawOutput, null, 2));

    const diagCheck = this.validateNoDiagnosticLanguage(rawOutput);
    let finalSummary;
    let isFallback = false;
    let fallbackReason = '';

    if (!diagCheck.passed) {
      console.warn('DIAGNOSIS LANGUAGE DETECTED IN RAW LLM TEXT:', diagCheck.reason);
      isFallback = true;
      fallbackReason = diagCheck.reason;
      finalSummary = {
        overallSummary: fallbackReason,
        biomarkerHighlights: Array.from(distinctModules).map(m => `${m} assessment was completed.`),
        extractedLabs: { "Notice": "Please refer to the raw document text below for accurate lab values." },
        outOfRange: [],
        recommendation: "Please consult a qualified doctor with your raw reports.",
        _safetyFailure: diagCheck.reason
      };
    } else {
      const structCheck = this.validateStructuralCompleteness(inputData, rawOutput);
      const hallCheck = this.validateAgainstHallucination(inputData, rawOutput);
      const moduleNameCheck = this.validateModuleNamesReferenced(rawOutput, Array.from(distinctModules));

      if (!structCheck.passed || !hallCheck.passed || !moduleNameCheck.passed) {
        isFallback = true;
        if (!moduleNameCheck.passed) {
          fallbackReason = moduleNameCheck.reason;
        } else if (!structCheck.passed) {
          fallbackReason = "AI summary was incomplete or structurally inconsistent — showing verified data instead.";
        } else {
          fallbackReason = "Automated AI summary was suppressed to prevent inaccurate values. Please review your raw clinical data directly.";
        }
        
        finalSummary = {
          overallSummary: fallbackReason,
          biomarkerHighlights: Array.from(distinctModules).map(m => `${m} assessment was completed.`),
          extractedLabs: { "Notice": "Please refer to the raw document text below for accurate lab values." },
          outOfRange: [],
          recommendation: "Please consult a qualified doctor with your raw reports.",
          _flaggedNumbers: hallCheck.flaggedNumbers,
          _structuralFailure: structCheck.reason,
          _moduleNameFailure: moduleNameCheck.reason
        };
      } else {
        finalSummary = rawOutput;
      }
    }

    return [{
      timestamp: Date.now(),
      data: { inputData, distinctModules: Array.from(distinctModules), llmRan: true, finalSummary, isFallback, fallbackReason }
    }];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length === 0) return { score: 0, passed: false, reason: 'No data' };
    const data = signals[0].data;
    if (data.distinctModules.length < 2) {
      return { score: 0, passed: false, reason: 'Insufficient data across modules to generate a meaningful summary — complete at least 2 assessments first.' };
    }
    if (!data.llmRan) return { score: 0, passed: false, reason: 'LLM inference was bypassed' };
    if (data.isFallback) return { score: 50, passed: true, reason: data.fallbackReason || 'Used safe static fallback.' };
    return { score: 100, passed: true, reason: 'High quality summary generated successfully.' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const data = signals[0].data;
    if (!data.finalSummary) return [];
    return [
      { id: 'summaryCompleted', value: 1, confidence: 100 },
      { id: 'isFallback', value: data.isFallback ? 1 : 0, confidence: 100 },
      { id: 'extractedLabsCount', value: Object.keys(data.finalSummary.extractedLabs || {}).length, confidence: 90 },
      { id: 'outOfRangeCount', value: (data.finalSummary.outOfRange || []).length, confidence: 90 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], _baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    const isFallbackFeature = features.find(f => f.id === 'isFallback');
    if (isFallbackFeature && isFallbackFeature.value === 1) {
      return { tier: 'insufficient', confidenceScore: 0.1 };
    }
    const baseEvaluation = await trustEngine.evaluate(this.moduleId, quality, features, undefined);
    if (baseEvaluation.tier === 'high') {
        baseEvaluation.tier = 'moderate';
    }
    return baseEvaluation;
  }
}