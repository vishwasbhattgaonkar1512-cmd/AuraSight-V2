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
  { id: 'face', title: 'Face Check', subtitle: 'Checks eye blinks, face symmetry and expression', Icon: IconFaceScan, tier: 'Camera' },
  { id: 'motor', title: 'Finger Tapping', subtitle: 'Checks how fast and steady your tapping is', Icon: IconFingerTap, tier: 'Hands' },
  { id: 'speech', title: 'Speech Check', subtitle: 'Checks voice clarity, pauses and volume', Icon: IconMicrophone, tier: 'Voice' },
  { id: 'gait', title: 'Walk Test', subtitle: 'Checks walking pace, balance and symmetry', Icon: IconWalking, tier: 'Walking' },
  { id: 'cognitive', title: 'Memory & Reaction', subtitle: 'Quick colour matching and reaction speed', Icon: IconBrain, tier: 'Memory' },
  { id: 'skin', title: 'Skin Tracker', subtitle: 'Track skin spots and rashes with photos', Icon: IconSkin, tier: 'Skin' },
  { id: 'ocr', title: 'Medical Report OCR', subtitle: 'Turn a prescription or lab report into text', Icon: IconDocument, tier: 'Reports' },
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
          <span className="ev-chip high" style={{ fontSize: 12, padding: '3px 10px' }}>
            Recommended
          </span>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>~2-3 min</span>
        </div>

        <h3 style={{ fontSize: 'clamp(20px, 6vw, 24px)', color: 'var(--text-heading)', marginBottom: 'var(--space-sm)' }}>
          Full Screening Sequence
        </h3>
        <p style={{ color: 'var(--text-body)', fontSize: 15, lineHeight: 1.5, marginBottom: 'var(--space-lg)' }}>
          Do 5 short tests one after another: Face, Fingers, Speech, Walking and Memory. You then get one combined result.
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
            <button
              type="button"
              key={id}
              className="module-card anim-fade-up"
              onClick={() => onSelectModule(id)}
              aria-label={`${title}. ${subtitle}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                textAlign: 'left',
                font: 'inherit',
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
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', background: 'var(--bg)', padding: '2px 8px', borderRadius: 4, border: '1px solid var(--border)' }}>
                    {tier}
                  </span>
                </div>
                <div style={{ fontSize: 14, lineHeight: 1.4, color: 'var(--text-muted)', marginTop: 2 }}>
                  {subtitle}
                </div>
              </div>

              <IconChevronRight size={20} color="var(--text-muted)" style={{ flexShrink: 0, marginLeft: 12 }} />
            </button>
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
