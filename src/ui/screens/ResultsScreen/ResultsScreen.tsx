import { useState, useEffect } from 'react';
import { computeClinicalFirewallVerdict } from '../../../core/clinicalFirewall';
import type { OverallVerdict, VerdictLevel } from '../../../core/clinicalFirewall';

const VERDICT_STYLE: Record<VerdictLevel, { color: string; bg: string; emoji: string; overallText: string }> = {
  good: { color: '#2e7d32', bg: '#e8f5e9', emoji: '😊', overallText: 'Face Looking Good' },
  watch: { color: '#f57f17', bg: '#fff9c4', emoji: '😐', overallText: 'Face Needs Watching' },
  doctor: { color: '#e65100', bg: '#ffe0b2', emoji: '😟', overallText: 'Face Needs Doctor' },
  insufficient: { color: '#616161', bg: '#f5f5f5', emoji: '😶', overallText: 'Not Enough Info' }
};

const MODULE_ICONS: Record<string, string> = {
  face: '👁️',
  motor: '🤚',
  speech: '🗣️',
  cognitive: '🧠',
  gait: '🚶',
  skin: '🩹'
};

export function ResultsScreen({ onNavigateToShareQR }: { onNavigateToShareQR: () => void }) {
  const [verdict, setVerdict] = useState<OverallVerdict | null>(null);
  const [loading, setLoading] = useState(true);
  const [animateIn, setAnimateIn] = useState(false);

  useEffect(() => {
    async function load() {
      const today = new Date();
      const dateKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
      const result = await computeClinicalFirewallVerdict(dateKey);
      setVerdict(result);
      setLoading(false);
      requestAnimationFrame(() => setAnimateIn(true));
    }
    load();
  }, []);

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  if (loading || !verdict) {
    return <div style={{ padding: '40px', textAlign: 'center', fontSize: '18px' }}>Loading today's results...</div>;
  }

  const style = VERDICT_STYLE[verdict.level];

  return (
    <div style={{ padding: '20px', maxWidth: '500px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      {/* BIG FACE SECTION */}
      <div
        onClick={() => speak(style.overallText)}
        style={{
          textAlign: 'center',
          padding: '30px 20px',
          background: style.bg,
          borderRadius: '24px',
          marginBottom: '24px',
          cursor: 'pointer',
          transform: animateIn ? 'scale(1)' : 'scale(0.85)',
          opacity: animateIn ? 1 : 0,
          transition: 'transform 0.3s ease-out, opacity 0.3s ease-out'
        }}
      >
        <div style={{ fontSize: '120px', lineHeight: 1 }}>{style.emoji}</div>
        <div style={{ fontSize: '32px', fontWeight: 'bold', color: style.color, marginTop: '12px' }}>
          {style.overallText}
        </div>
        <div style={{ fontSize: '14px', color: '#888', marginTop: '8px' }}>🔊 Tap to hear this</div>
      </div>

      {/* MODULE CARDS */}
      {verdict.moduleVerdicts.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
          {verdict.moduleVerdicts.map((mv, i) => {
            const cardStyle = VERDICT_STYLE[mv.verdict];
            return (
              <div
                key={mv.moduleId}
                onClick={() => speak(mv.label)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '16px',
                  background: '#fff',
                  border: '1px solid #eee',
                  borderRadius: '16px',
                  borderBottom: `6px solid ${cardStyle.color}`,
                  cursor: 'pointer',
                  animation: `pulseIn 0.3s ease-out ${i * 0.08}s both`
                }}
              >
                <div style={{ fontSize: '40px', marginRight: '16px' }}>
                  {MODULE_ICONS[mv.moduleId] || '📋'}
                </div>
                <div style={{ fontSize: '18px', fontWeight: 500, flex: 1 }}>
                  {mv.label}
                </div>
                <div style={{ fontSize: '24px' }}>🔊</div>
              </div>
            );
          })}
        </div>
      )}

      {/* DOCTOR CTA — only if orange */}
      {verdict.level === 'doctor' && (
        <button
          onClick={onNavigateToShareQR}
          style={{
            width: '100%', padding: '18px', fontSize: '20px', fontWeight: 'bold',
            background: '#e65100', color: 'white', border: 'none', borderRadius: '16px',
            marginBottom: '20px', cursor: 'pointer'
          }}
        >
          Show This to Doctor
        </button>
      )}

      {/* FIXED SAFETY DISCLAIMER */}
      <div style={{
        background: '#eeeeee', padding: '16px', borderRadius: '12px',
        textAlign: 'center', fontSize: '15px', color: '#555', fontWeight: 500
      }}>
        This is only a first look. Show it to a real doctor.
      </div>

      <style>{`
        @keyframes pulseIn {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}