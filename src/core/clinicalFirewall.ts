import { db } from '../db';

export type VerdictLevel = 'good' | 'watch' | 'doctor' | 'insufficient';

export interface ModuleVerdict {
  moduleId: string;
  verdict: VerdictLevel;
  label: string; // e.g. "Eyes are moving well"
}

export interface OverallVerdict {
  level: VerdictLevel;
  label: string; // e.g. "Face Looking Good"
  moduleVerdicts: ModuleVerdict[];
  trend?: {
    previous: VerdictLevel;
    current: VerdictLevel;
    direction: 'better' | 'same' | 'worse';
  };
}

const MODULE_LABELS: Record<string, Record<VerdictLevel, string>> = {
  face: {
    good: 'Facial movements and symmetry are steady',
    watch: 'Mild facial stiffness or asymmetry noted — monitor trends',
    doctor: 'Noticeable facial asymmetry — doctor consultation recommended',
    insufficient: 'Face was not clearly visible to the camera'
  },
  motor: {
    good: 'Hand tapping rhythm and speed are steady',
    watch: 'Slightly reduced tapping speed — monitor over time',
    doctor: 'Irregular rhythm or slowing — doctor consultation recommended',
    insufficient: 'Not enough taps recorded to evaluate'
  },
  speech: {
    good: 'Speech clarity and cadence are steady',
    watch: 'Mild pauses or low volume noted — monitor trends',
    doctor: 'Frequent pauses or reduced volume — doctor consultation recommended',
    insufficient: 'Audio was too quiet or unclear to evaluate'
  },
  cognitive: {
    good: 'Reaction time and focus are sharp',
    watch: 'Mild reaction delay — monitor over time',
    doctor: 'Slower reaction time or elevated errors — doctor consultation recommended',
    insufficient: 'Not enough trials completed to evaluate'
  },
  gait: {
    good: 'Walking cadence and balance are steady',
    watch: 'Mild gait hesitation or sway — monitor trends',
    doctor: 'Gait asymmetry or increased sway — doctor consultation recommended',
    insufficient: 'Movement sensors could not record steady walking'
  },
  skin: {
    good: 'No notable skin irregularities detected',
    watch: 'Mild atypical skin pattern — monitor changes',
    doctor: 'Unusual skin pattern detected — dermatologist review recommended',
    insufficient: 'Skin photo was not clear enough to evaluate'
  }
};

function deriveModuleVerdict(moduleId: string, row: any): ModuleVerdict {
  let verdict: VerdictLevel;

  if (!row || row.qualityPassed === false) {
    verdict = 'insufficient';
  } else {
    const flags = (row.features || []).filter((f: any) =>
      f.id?.startsWith('is') && f.value === 1
    );
    if (flags.length > 0) {
      verdict = 'doctor';
    } else if (row.trustTier === 'high') {
      verdict = 'good';
    } else if (row.trustTier === 'moderate') {
      verdict = 'watch';
    } else {
      verdict = 'doctor';
    }
  }

  const label = MODULE_LABELS[moduleId]?.[verdict] || `${moduleId} assessment completed`;
  return { moduleId, verdict, label };
}

function combineVerdicts(moduleVerdicts: ModuleVerdict[]): { level: VerdictLevel; label: string } {
  const priority: VerdictLevel[] = ['doctor', 'watch', 'insufficient', 'good'];

  const levels = moduleVerdicts.map(v => v.verdict);
  for (const p of priority) {
    if (levels.includes(p)) {
      const labelMap: Record<VerdictLevel, string> = {
        good: 'All Screenings Look Steady',
        watch: 'Monitor Trends Over Time',
        doctor: 'Doctor Consultation Recommended',
        insufficient: 'Assessment Incomplete'
      };
      return { level: p, label: labelMap[p] };
    }
  }
  return { level: 'insufficient', label: 'Assessment Incomplete' };
}

export async function computeClinicalFirewallVerdict(dateKey?: string): Promise<OverallVerdict> {
  const allResults = await db.moduleResults.toArray();
  const faceResults = await db.faceScreeningResults.toArray();

  function dayKey(ts: number) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  const relevantResults = dateKey ? allResults.filter(r => dayKey(r.timestamp) === dateKey) : allResults;
  const relevantFace = dateKey ? faceResults.filter(r => dayKey(r.timestamp) === dateKey) : faceResults;

  const moduleVerdicts: ModuleVerdict[] = [];

  if (relevantFace.length > 0) {
    const latestFace = relevantFace.sort((a, b) => b.timestamp - a.timestamp)[0];
    moduleVerdicts.push(deriveModuleVerdict('face', latestFace));
  }

  const byModule = new Map<string, any>();
  relevantResults.forEach(r => {
    const existing = byModule.get(r.moduleId);
    if (!existing || r.timestamp > existing.timestamp) byModule.set(r.moduleId, r);
  });
  byModule.forEach((row, moduleId) => {
    moduleVerdicts.push(deriveModuleVerdict(moduleId, row));
  });

  const overall = combineVerdicts(moduleVerdicts);

  return {
    level: overall.level,
    label: overall.label,
    moduleVerdicts
  };
}