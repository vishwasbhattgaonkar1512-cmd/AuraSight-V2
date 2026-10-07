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
    good: 'Eyes and face are moving well',
    watch: 'Face shows a bit of stiffness',
    doctor: 'Face needs a closer check',
    insufficient: 'Could not read face clearly'
  },
  motor: {
    good: 'Hands are fast and steady',
    watch: 'Hands are a bit slow',
    doctor: 'Hands need a closer check',
    insufficient: 'Not enough taps recorded'
  },
  speech: {
    good: 'Talking is clear',
    watch: 'Talking is a bit slow',
    doctor: 'Talking needs a closer check',
    insufficient: 'Could not hear speech clearly'
  },
  cognitive: {
    good: 'Memory and reaction are sharp',
    watch: 'Memory and reaction are a bit slow',
    doctor: 'Memory and reaction need a closer check',
    insufficient: 'Not enough trials completed'
  },
  gait: {
    good: 'Walking is steady',
    watch: 'Walking is a bit shaky',
    doctor: 'Walking needs a closer check',
    insufficient: 'Could not read walking clearly'
  },
  skin: {
    good: 'No visible skin concerns',
    watch: 'Some skin change noted',
    doctor: 'Skin needs a closer check',
    insufficient: 'Could not read skin photo clearly'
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
        good: 'Face Looking Good',
        watch: 'Face Needs Watching',
        doctor: 'Face Needs Doctor',
        insufficient: 'Not Enough Info'
      };
      return { level: p, label: labelMap[p] };
    }
  }
  return { level: 'insufficient', label: 'Not Enough Info' };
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