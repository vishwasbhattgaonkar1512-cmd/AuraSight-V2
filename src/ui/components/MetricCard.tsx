import { IconCheck, IconWarning, IconUnknown } from './Icons';

export interface Metric {
  label: string;
  value: string | number;
  unit?: string;
  flag?: boolean; // true = highlight in orange/red (concerning)
}

export function MetricCardRow({ metrics, trustTier }: { metrics: Metric[]; trustTier: string }) {
  const tierKey = trustTier === 'high' ? 'high' : trustTier === 'moderate' ? 'moderate' : 'low';
  const tierColor = `var(--tier-${tierKey}-fg)`;
  const tierBg = `var(--tier-${tierKey}-bg)`;
  const TierIcon = tierKey === 'high' ? IconCheck : tierKey === 'moderate' ? IconWarning : IconUnknown;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: '12px', marginBottom: '20px' }}>
      {metrics.map((m, i) => (
        <div key={i} style={{
          padding: '16px', borderRadius: '12px', background: m.flag ? 'var(--flag-bg)' : 'var(--bg-card)',
          border: `2px solid ${m.flag ? 'var(--flag-fg)' : 'var(--border)'}`, textAlign: 'center'
        }}>
          {m.flag && <div style={{ marginBottom: 4 }}><IconWarning size={20} color="var(--flag-fg)" /></div>}
          <div style={{ fontSize: 'clamp(22px, 7vw, 28px)', fontWeight: 'bold', color: m.flag ? 'var(--flag-fg)' : 'var(--text-heading)' }}>
            {m.value}{m.unit && <span style={{ fontSize: '16px', color: 'var(--text-muted)' }}> {m.unit}</span>}
          </div>
          <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>{m.label}</div>
        </div>
      ))}
      <div style={{
        gridColumn: '1 / -1', padding: '10px', borderRadius: '8px',
        background: tierBg, color: tierColor, fontWeight: 'bold', textAlign: 'center',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
      }}>
        <TierIcon size={20} color={tierColor} />
        Confidence: {trustTier.toUpperCase()}
      </div>
    </div>
  );
}
