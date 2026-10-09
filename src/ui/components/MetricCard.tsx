export interface Metric {
  label: string;
  value: string | number;
  unit?: string;
  flag?: boolean; // true = highlight in orange/red (concerning)
}

export function MetricCardRow({ metrics, trustTier }: { metrics: Metric[]; trustTier: string }) {
  const tierColor = trustTier === 'high' ? '#2e7d32' : trustTier === 'moderate' ? '#f57f17' : '#e65100';
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '20px' }}>
      {metrics.map((m, i) => (
        <div key={i} style={{
          padding: '16px', borderRadius: '12px', background: m.flag ? '#ffe0b2' : 'var(--bg-card)',
          border: `2px solid ${m.flag ? '#e65100' : 'var(--border)'}`, textAlign: 'center'
        }}>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: m.flag ? '#e65100' : 'var(--text-heading)' }}>
            {m.value}{m.unit && <span style={{ fontSize: '16px', color: 'var(--text-muted)' }}> {m.unit}</span>}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>{m.label}</div>
        </div>
      ))}
      <div style={{
        gridColumn: '1 / -1', padding: '10px', borderRadius: '8px',
        background: tierColor + '22', color: tierColor, fontWeight: 'bold', textAlign: 'center'
      }}>
        Confidence: {trustTier.toUpperCase()}
      </div>
    </div>
  );
}
