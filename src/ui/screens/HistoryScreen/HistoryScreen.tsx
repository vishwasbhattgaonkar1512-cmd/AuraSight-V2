import { useState, useEffect } from 'react';
import { db } from '../../../db';
import {
  IconHistory, IconFaceScan, IconFingerTap, IconMicrophone,
  IconWalking, IconBrain, IconDocument, IconSkin, IconChevronRight
} from '../../components/Icons';

interface SessionItem {
  dayKey: string;
  formattedDate: string;
  latestTimestamp: number;
  moduleCount: number;
  modules: string[];
}

const MODULE_ICON_MAP: Record<string, React.FC<any>> = {
  face: IconFaceScan,
  motor: IconFingerTap,
  speech: IconMicrophone,
  gait: IconWalking,
  cognitive: IconBrain,
  skin: IconSkin,
  ocr: IconDocument
};

const MODULE_NAME_MAP: Record<string, string> = {
  face: 'Face',
  motor: 'Motor',
  speech: 'Speech',
  gait: 'Gait',
  cognitive: 'Cognitive',
  skin: 'Skin',
  ocr: 'OCR'
};

export function HistoryScreen({
  onSelectSession,
  onNavigateToHub
}: {
  onSelectSession: (dateKey: string) => void;
  onNavigateToHub: () => void;
}) {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHistory() {
      try {
        const [modResults, faceResults, ocrResults] = await Promise.all([
          db.moduleResults.toArray(),
          db.faceScreeningResults.toArray(),
          db.medicalDocuments.toArray()
        ]);

        function getDayKey(ts: number) {
          const d = new Date(ts);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }

        const grouped = new Map<string, { modules: Set<string>; latestTs: number }>();

        faceResults.forEach(r => {
          const k = getDayKey(r.timestamp);
          if (!grouped.has(k)) grouped.set(k, { modules: new Set(), latestTs: r.timestamp });
          const entry = grouped.get(k)!;
          entry.modules.add('face');
          if (r.timestamp > entry.latestTs) entry.latestTs = r.timestamp;
        });

        modResults.forEach(r => {
          const k = getDayKey(r.timestamp);
          if (!grouped.has(k)) grouped.set(k, { modules: new Set(), latestTs: r.timestamp });
          const entry = grouped.get(k)!;
          entry.modules.add(r.moduleId);
          if (r.timestamp > entry.latestTs) entry.latestTs = r.timestamp;
        });

        ocrResults.forEach(r => {
          const ts = (r as any).timestamp || Date.now();
          const k = getDayKey(ts);
          if (!grouped.has(k)) grouped.set(k, { modules: new Set(), latestTs: ts });
          const entry = grouped.get(k)!;
          entry.modules.add('ocr');
          if (ts > entry.latestTs) entry.latestTs = ts;
        });

        const items: SessionItem[] = Array.from(grouped.entries())
          .map(([k, val]) => {
            const parts = k.split('-');
            const formatted = parts.length === 3
              ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })
              : k;

            return {
              dayKey: k,
              formattedDate: formatted,
              latestTimestamp: val.latestTs,
              moduleCount: val.modules.size,
              modules: Array.from(val.modules)
            };
          })
          .sort((a, b) => b.latestTimestamp - a.latestTimestamp);

        setSessions(items);
      } catch (err) {
        console.error('Failed to load history:', err);
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, []);

  if (loading) {
    return (
      <div className="screen-container flex-center">
        <p style={{ color: 'var(--text-muted)', fontSize: 18, fontWeight: 600 }}>Loading history...</p>
      </div>
    );
  }

  return (
    <div className="screen-container">
      {/* Header */}
      <div className="screen-header">
        <div className="screen-icon-wrap">
          <IconHistory size={48} strokeWidth={1.5} />
        </div>
        <h2 className="screen-title">Assessment History</h2>
        <p className="screen-instruction">Review past screening sessions and observations.</p>
      </div>

      {sessions.length === 0 ? (
        <div className="flex-col flex-1 gap-lg" style={{ justifyContent: 'center', textAlign: 'center', padding: 'var(--space-xl) var(--space-md)' }}>
          <div className="card flex-col gap-md" style={{ alignItems: 'center', padding: 'var(--space-2xl) var(--space-lg)' }}>
            <IconHistory size={56} color="var(--text-muted)" strokeWidth={1.25} />
            <h3 style={{ color: 'var(--text-heading)' }}>No Past Sessions Yet</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 15, maxWidth: 320, lineHeight: 1.5 }}>
              Complete any assessment to see your historical observations and clinical reports here.
            </p>
            <button className="btn-primary" onClick={onNavigateToHub} style={{ marginTop: 'var(--space-md)' }}>
              Start an Assessment
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-col gap-md flex-1" style={{ marginBottom: 'var(--space-xl)' }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Past Sessions ({sessions.length})
          </p>

          <div className="flex-col gap-md stagger">
            {sessions.map(s => (
              <div
                key={s.dayKey}
                className="card"
                onClick={() => onSelectSession(s.dayKey)}
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 'var(--space-md) var(--space-lg)',
                  transition: 'transform var(--transition), box-shadow var(--transition)',
                }}
              >
                <div className="flex-col gap-xs" style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-heading)' }}>
                      {s.formattedDate}
                    </span>
                    <span className="ev-chip high" style={{ fontSize: 11, padding: '2px 8px' }}>
                      {s.moduleCount} {s.moduleCount === 1 ? 'test' : 'tests'}
                    </span>
                  </div>

                  {/* Module pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {s.modules.map(mod => {
                      const IconComp = MODULE_ICON_MAP[mod];
                      return (
                        <span
                          key={mod}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            background: 'var(--bg)',
                            padding: '3px 8px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border)'
                          }}
                        >
                          {IconComp && <IconComp size={13} color="var(--text-muted)" />}
                          {MODULE_NAME_MAP[mod] || mod}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div style={{ marginLeft: 'var(--space-md)', color: 'var(--text-muted)' }}>
                  <IconChevronRight size={22} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
