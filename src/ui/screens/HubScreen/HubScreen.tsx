import {
  IconFaceScan, IconFingerTap, IconMicrophone, IconWalking,
  IconBrain, IconDocument, IconSkin, IconCheck, IconHistory,
  IconQrCode, IconChevronRight, IconHub
} from '../../components/Icons';

export interface ModuleOption {
  id: string;
  title: string;
  subtitle: string;
  Icon: React.ComponentType<any>;
  tier: string;
}

export const ASSESSMENT_MODULES: ModuleOption[] = [
  { id: 'face', title: 'Face Check', subtitle: 'Eye openness, facial asymmetry & rigidity', Icon: IconFaceScan, tier: 'Core Hero' },
  { id: 'motor', title: 'Finger Tapping', subtitle: 'Bradykinesia & rhythm variability test', Icon: IconFingerTap, tier: 'Motor' },
  { id: 'speech', title: 'Speech Check', subtitle: 'Speech clarity, pause rhythm & volume', Icon: IconMicrophone, tier: 'Vocal' },
  { id: 'gait', title: 'Walk Test', subtitle: 'Cadence, sway & bilateral symmetry', Icon: IconWalking, tier: 'Mobility' },
  { id: 'cognitive', title: 'Memory & Reaction', subtitle: 'Rapid colour matching & response time', Icon: IconBrain, tier: 'Cognitive' },
  { id: 'skin', title: 'Skin Tracker', subtitle: 'Visual lesion & rash tracking', Icon: IconSkin, tier: 'Derm' },
  { id: 'ocr', title: 'Medical Report OCR', subtitle: 'Prescription & lab report digitizer', Icon: IconDocument, tier: 'Paper Record' },
];

export function HubScreen({
  onStartSequence,
  onSelectModule,
  onNavigateToResults,
  onNavigateToHistory,
  onNavigateToShare
}: {
  onStartSequence: () => void;
  onSelectModule: (moduleId: string) => void;
  onNavigateToResults: () => void;
  onNavigateToHistory: () => void;
  onNavigateToShare: () => void;
}) {
  return (
    <div className="screen-container">
      {/* Header */}
      <div className="screen-header">
        <div className="screen-icon-wrap">
          <IconHub size={48} strokeWidth={1.5} />
        </div>
        <h2 className="screen-title">AuraSight</h2>
        <p className="screen-instruction">Offline clinical screening and assessment coordination.</p>
      </div>

      {/* Hero: Multi-Test Guided Sequence */}
      <div
        className="card-elevated"
        style={{
          background: 'linear-gradient(135deg, rgba(15,107,102,0.12) 0%, rgba(232,163,61,0.08) 100%)',
          border: '2px solid var(--primary)',
          padding: 'var(--space-xl) var(--space-lg)',
          marginBottom: 'var(--space-xl)',
          borderRadius: 'var(--radius-xl)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-sm)' }}>
          <span className="ev-chip high" style={{ fontSize: 11, padding: '3px 10px' }}>
            Recommended Protocol
          </span>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>~2-3 min</span>
        </div>

        <h3 style={{ fontSize: 24, color: 'var(--text-heading)', marginBottom: 'var(--space-sm)' }}>
          Full Screening Sequence
        </h3>
        <p style={{ color: 'var(--text-body)', fontSize: 15, lineHeight: 1.5, marginBottom: 'var(--space-lg)' }}>
          Complete 5 core assessments in a continuous flow: Face → Motor → Speech → Gait → Cognitive, followed by your unified Clinical Firewall verdict.
        </p>

        <button className="btn-primary" onClick={onStartSequence}>
          <IconFaceScan size={22} color="white" />
          Start Full Sequence (5 Tests)
        </button>
      </div>

      {/* Individual Assessment Selection */}
      <div className="flex-col gap-md" style={{ marginBottom: 'var(--space-xl)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Individual Tests
          </p>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Choose any test</span>
        </div>

        <div className="flex-col gap-sm stagger">
          {ASSESSMENT_MODULES.map(({ id, title, subtitle, Icon, tier }) => (
            <div
              key={id}
              className="module-card"
              onClick={() => onSelectModule(id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '16px 20px',
                borderRadius: 'var(--radius-lg)',
                border: '1.5px solid var(--border)',
                background: 'var(--bg-card)',
                cursor: 'pointer',
                transition: 'transform var(--transition), box-shadow var(--transition)'
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--primary-light)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 16,
                  flexShrink: 0
                }}
              >
                <Icon size={24} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-heading)' }}>
                    {title}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', background: 'var(--bg)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border)' }}>
                    {tier}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                  {subtitle}
                </div>
              </div>

              <IconChevronRight size={20} color="var(--text-muted)" style={{ flexShrink: 0, marginLeft: 12 }} />
            </div>
          ))}
        </div>
      </div>

      {/* Quick Action Navigation Buttons */}
      <div className="flex-row gap-md" style={{ marginBottom: 'var(--space-xl)' }}>
        <button
          className="btn-secondary flex-1"
          onClick={onNavigateToResults}
          style={{ minHeight: 48, fontSize: 15, padding: '10px 14px' }}
        >
          <IconCheck size={18} />
          View Results
        </button>

        <button
          className="btn-secondary flex-1"
          onClick={onNavigateToHistory}
          style={{ minHeight: 48, fontSize: 15, padding: '10px 14px' }}
        >
          <IconHistory size={18} />
          Past Sessions
        </button>
      </div>

      {/* Offline Doctor Passport CTA */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', marginBottom: 'var(--space-lg)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <IconQrCode size={28} color="var(--primary)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-heading)' }}>Doctor QR Passport</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Share encrypted results without internet</div>
          </div>
        </div>
        <button className="btn-ghost" onClick={onNavigateToShare} style={{ padding: '6px 12px' }}>
          Open QR
        </button>
      </div>
    </div>
  );
}
