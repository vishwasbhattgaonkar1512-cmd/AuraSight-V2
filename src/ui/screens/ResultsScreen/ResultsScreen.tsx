import { useState, useEffect } from 'react';
import { computeClinicalFirewallVerdict } from '../../../core/clinicalFirewall';
import type { OverallVerdict, VerdictLevel } from '../../../core/clinicalFirewall';
import { IconCheck, IconWarning, IconHospital, IconUnknown, IconVolume, IconFace, IconMotor, IconSpeech, IconGait, IconCognitive, IconOCR, IconSkin, IconQrCode, IconChevronLeft } from '../../components/Icons';

const VERDICT_STYLE: Record<VerdictLevel, { color: string; bg: string; icon: React.FC<any>; overallText: string; tierText: string }> = {
  good: { color: 'var(--evidence-high)', bg: 'rgba(62, 142, 90, 0.1)', icon: IconCheck, overallText: 'All Screenings Look Steady', tierText: 'High Confidence' },
  watch: { color: 'var(--evidence-moderate)', bg: 'rgba(201, 162, 39, 0.1)', icon: IconWarning, overallText: 'Monitor Trends Over Time', tierText: 'Moderate Evidence' },
  doctor: { color: 'var(--alert)', bg: 'rgba(193, 68, 60, 0.1)', icon: IconHospital, overallText: 'Doctor Consultation Recommended', tierText: 'Action Recommended' },
  insufficient: { color: 'var(--evidence-insufficient)', bg: 'rgba(107, 114, 128, 0.1)', icon: IconUnknown, overallText: 'Assessment Incomplete', tierText: 'Insufficient Data' }
};

const MODULE_ICONS: Record<string, React.FC<any>> = {
  face: IconFace,
  motor: IconMotor,
  speech: IconSpeech,
  cognitive: IconCognitive,
  gait: IconGait,
  skin: IconSkin
};

export function ResultsScreen({ 
  onNavigateToShareQR, 
  dateKey, 
  onBackToHistory 
}: { 
  onNavigateToShareQR: () => void; 
  dateKey?: string; 
  onBackToHistory?: () => void; 
}) {
  const [verdict, setVerdict] = useState<OverallVerdict | null>(null);
  const [loading, setLoading] = useState(true);
  const [animateIn, setAnimateIn] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const today = new Date();
      const defaultDateKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
      const targetKey = dateKey || defaultDateKey;
      const result = await computeClinicalFirewallVerdict(targetKey);
      setVerdict(result);
      setLoading(false);
      requestAnimationFrame(() => setAnimateIn(true));
    }
    load();
  }, [dateKey]);

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  if (loading || !verdict) {
    return <div className="screen-container flex-center" style={{ fontSize: '24px', fontWeight: 600 }}>Checking all results...</div>;
  }

  const style = VERDICT_STYLE[verdict.level];
  const HeroIcon = style.icon;
  const displayOverallText = verdict.label || style.overallText;

  return (
    <div className="screen-container">
      {dateKey && onBackToHistory && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-md)' }}>
          <button className="btn-ghost" onClick={onBackToHistory} style={{ padding: '4px 8px', gap: '4px' }}>
            <IconChevronLeft size={18} /> Back to History
          </button>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>Session: {dateKey}</span>
        </div>
      )}
      
      {/* EVIDENCE TIER CHIP */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-lg)' }}>
        <div className={`ev-chip ${verdict.level === 'good' ? 'high' : verdict.level === 'watch' ? 'moderate' : verdict.level === 'doctor' ? 'alert' : 'insufficient'}`}>
          {style.tierText}
        </div>
      </div>

      {/* BIG HERO SECTION */}
      <div
        className="result-hero"
        onClick={() => speak(displayOverallText)}
        style={{
          background: style.bg,
          border: `2px solid ${style.color}`,
          transform: animateIn ? 'scale(1)' : 'scale(0.85)',
          opacity: animateIn ? 1 : 0,
        }}
      >
        <div style={{ marginBottom: 'var(--space-md)' }}>
          <HeroIcon size={80} color={style.color} />
        </div>
        <div style={{ fontSize: '28px', fontFamily: 'var(--font-heading)', fontWeight: 'bold', color: 'var(--text-heading)', textAlign: 'center', lineHeight: 1.3, padding: '0 var(--space-md)' }}>
          {displayOverallText}
        </div>
        <div style={{ fontSize: '15px', color: 'var(--text-muted)', marginTop: 'var(--space-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 600 }}>
          <IconVolume size={16} /> Tap to hear summary
        </div>
      </div>

      {/* MODULE CARDS */}
      {verdict.moduleVerdicts.length > 0 && (
        <div className="flex-col gap-md stagger" style={{ marginBottom: 'var(--space-xl)' }}>
          {verdict.moduleVerdicts.map((mv) => {
            const cardStyle = VERDICT_STYLE[mv.verdict];
            const ModIcon = MODULE_ICONS[mv.moduleId] || IconOCR;
            return (
              <div
                className="module-card"
                key={mv.moduleId}
                onClick={() => speak(mv.label)}
                style={{ borderLeft: `8px solid ${cardStyle.color}` }}
              >
                <ModIcon size={32} color={cardStyle.color} style={{ marginRight: '20px' }} />
                <div style={{ fontSize: '18px', fontWeight: 600, flex: 1, color: 'var(--text-body)' }}>
                  {mv.label}
                </div>
                <IconVolume size={20} color="var(--text-muted)" style={{ opacity: 0.6 }} />
              </div>
            );
          })}
        </div>
      )}

      {/* DOCTOR CTA */}
      <button
        onClick={onNavigateToShareQR}
        className={verdict.level === 'doctor' ? 'btn-alert' : 'btn-primary'}
        style={{ marginBottom: 'var(--space-lg)', marginTop: 'auto' }}
      >
        <IconQrCode size={22} color="white" />
        {verdict.level === 'doctor' ? 'Share Report with Doctor via QR' : 'Generate Health Passport QR'}
      </button>

      {/* FIXED SAFETY DISCLAIMER */}
      <div className="disclaimer">
        AuraSight provides preliminary neurological and physical wellness screening, not a definitive medical diagnosis. Please consult a qualified healthcare provider for clinical evaluation.
      </div>
    </div>
  );
}