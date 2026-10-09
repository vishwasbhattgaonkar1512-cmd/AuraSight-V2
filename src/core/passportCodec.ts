// passportCodec.ts
// Packs the doctor passport into a much smaller "v3" form so more of the report
// text fits in a single QR code, and expands it back to the familiar shape the
// scanner screen already understands. Anything the codec does not recognise is
// passed through untouched, and old (v2) passports are returned as they are.

const TIERS = ['high', 'moderate', 'limited', 'insufficient'];
const LEVELS = ['good', 'watch', 'doctor', 'insufficient'];
const LEVEL_LABELS: Record<string, string> = {
  good: 'All Screenings Look Steady',
  watch: 'Monitor Trends Over Time',
  doctor: 'Doctor Consultation Recommended',
  insufficient: 'Assessment Incomplete'
};
const FACE_KEYS = ['earLeft', 'earRight', 'facialAsymmetry', 'mouthRigidity'];

// Feature order per module. `nested` modules keep their features under data.features.
const SCHEMAS: Record<string, { ids: string[]; nested?: boolean }> = {
  motor: { ids: ['tapCount', 'meanITI', 'cvITI', 'isBradykinesiaDetected', 'isArrhythmokinesiaDetected'] },
  speech: { ids: ['speechFraction', 'pauseFrequency', 'averageVolume', 'isHypophoniaDetected'] },
  cognitive: { ids: ['errorRate', 'meanReactionTime', 'tapCount', 'isCognitiveFatigueDetected', 'isCognitiveImpairmentDetected'] },
  gait: { ids: ['cadence', 'stepCount', 'posturalSway', 'isAsymmetricalGait', 'hasHighPosturalSway'], nested: true }
};

const tierOut = (t: any) => (TIERS.includes(t) ? TIERS.indexOf(t) : t);
const tierIn = (t: any) => (typeof t === 'number' ? TIERS[t] : t);

function sameIds(features: any, ids: string[]): boolean {
  return Array.isArray(features) && features.length === ids.length &&
    features.every((f, i) => f && f.id === ids[i] && typeof f.value === 'number');
}

function packModule(key: string, m: any): any {
  if (!m || typeof m !== 'object') return m;
  const schema = SCHEMAS[key];
  if (schema) {
    const feats = schema.nested ? m.data?.features : m.features;
    const extraKeys = Object.keys(m).filter(k => k !== 'trustTier' && k !== (schema.nested ? 'data' : 'features'));
    const nestedOk = !schema.nested || Object.keys(m.data).length === 1;
    if (sameIds(feats, schema.ids) && extraKeys.length === 0 && nestedOk) {
      return [tierOut(m.trustTier), ...feats.map((f: any) => f.value)];
    }
  }
  if (key === 'skin') {
    const rc = m.data?.rawClassification;
    const f = m.data?.features;
    if (rc && typeof rc.className === 'string' && typeof rc.confidence === 'number' &&
        Object.keys(rc).length === 2 && Object.keys(m.data).length === 2 &&
        Object.keys(m).length === 2 && sameIds(f, ['notSkinDetected'])) {
      return [tierOut(m.trustTier), rc.className, rc.confidence, f[0].value];
    }
  }
  return m; // unknown shape: keep as is
}

function unpackModule(key: string, v: any): any {
  if (!Array.isArray(v)) return v;
  const tier = tierIn(v[0]);
  const schema = SCHEMAS[key];
  if (schema) {
    const features = schema.ids.map((id, i) => ({ id, value: v[i + 1] }));
    return schema.nested ? { trustTier: tier, data: { features } } : { trustTier: tier, features };
  }
  if (key === 'skin') {
    return {
      trustTier: tier,
      data: {
        rawClassification: { className: v[1], confidence: v[2] },
        features: [{ id: 'notSkinDetected', value: v[3] }]
      }
    };
  }
  return v;
}

/** v2 passport object -> compact v3 object. */
export function compactPassport(p: any): any {
  const out: any = { v: 3, ts: p.timestamp };

  if (p.verdict) {
    out.vd = p.verdict.level in LEVEL_LABELS && p.verdict.label === LEVEL_LABELS[p.verdict.level] &&
      Object.keys(p.verdict).length === 2
      ? LEVELS.indexOf(p.verdict.level)
      : p.verdict;
  }

  const f = p.face;
  if (f) {
    const keys = Object.keys(f);
    const plain = keys.length === 5 && FACE_KEYS.every(k => typeof f[k] === 'number') && 'trustTier' in f;
    out.f = plain ? [...FACE_KEYS.map(k => f[k]), tierOut(f.trustTier)] : f;
  }

  if (p.modules && Object.keys(p.modules).length) {
    out.m = {};
    for (const k of Object.keys(p.modules)) out.m[k] = packModule(k, p.modules[k]);
  }

  if (p.ocr) {
    out.o = { c: p.ocr.ocrConfidence, t: p.ocr.ocrRawText, n: p.ocr.ocrTextLength, ts: p.ocr.timestamp };
  }
  return out;
}

/** Any decrypted passport -> the v2 shape the UI expects. Old passports pass through. */
export function expandPassport(d: any): any {
  if (!d || d.v !== 3) return d;
  const modules: Record<string, any> = {};
  if (d.m) for (const k of Object.keys(d.m)) modules[k] = unpackModule(k, d.m[k]);

  let verdict: any = null;
  if (typeof d.vd === 'number') verdict = { level: LEVELS[d.vd], label: LEVEL_LABELS[LEVELS[d.vd]] };
  else if (d.vd) verdict = d.vd;

  let face: any = null;
  if (Array.isArray(d.f)) {
    face = { trustTier: undefined as any };
    FACE_KEYS.forEach((k, i) => { face[k] = d.f[i]; });
    face.trustTier = tierIn(d.f[4]);
  } else if (d.f) face = d.f;

  return {
    type: 'AuraSightPassport',
    version: 2,
    timestamp: d.ts,
    verdict,
    face,
    modules,
    ocr: d.o
      ? { ocrConfidence: d.o.c, ocrRawText: d.o.t, ocrTextLength: d.o.n, timestamp: d.o.ts }
      : null
  };
}
