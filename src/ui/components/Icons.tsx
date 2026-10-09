// AuraSight Icon Library — clean line-style SVG icons, no emojis
// All icons are 24x24 viewBox, stroke-based, consistent strokeWidth=1.75

import React from 'react';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}

const base = (size: number, color: string, sw: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: sw,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const IconFaceScan = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Biometric Corner Brackets */}
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    {/* Anatomical Head Contour */}
    <path d="M7.5 11c0-2.8 2-5 4.5-5s4.5 2.2 4.5 5c0 2.5-1.5 5.5-4.5 7-3-1.5-4.5-4.5-4.5-7Z" />
    {/* Eyes & Scanning Node */}
    <circle cx="10" cy="10.5" r="0.75" fill={color} stroke="none" />
    <circle cx="14" cy="10.5" r="0.75" fill={color} stroke="none" />
    <path d="M10.5 14a2 2 0 0 0 3 0" />
  </svg>
);

export const IconCamera = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);

export const IconMicrophone = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 10a7 7 0 0 0 14 0" />
    <line x1="12" y1="17" x2="12" y2="21" />
    <line x1="8" y1="21" x2="16" y2="21" />
    {/* Sound wave pulses */}
    <path d="M2.5 9.5a10.5 10.5 0 0 0 0 5" />
    <path d="M21.5 9.5a10.5 10.5 0 0 1 0 5" />
  </svg>
);

export const IconFingerTap = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Concentric touch impulse waves */}
    <path d="M8.5 4a5 5 0 0 1 7 0" />
    <path d="M6 2a8.5 8.5 0 0 1 12 0" />
    {/* Sleek index pointer hand touching focal point */}
    <path d="M12 4v8.5" />
    <path d="M12 10.5a1.8 1.8 0 0 1 1.8-1.8h.4a1.8 1.8 0 0 1 1.8 1.8V12a1.8 1.8 0 0 1 1.8-1.8h.2a1.8 1.8 0 0 1 1.8 1.8v3.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-4.2-2.3l-2.4-3.5a1.5 1.5 0 0 1 2.4-1.8L12 15" />
  </svg>
);

export const IconWalking = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Head */}
    <circle cx="13.5" cy="4" r="2" />
    {/* Torso & dynamic forward stride */}
    <path d="M13 8.5 10 13l3.5 2.5-1.5 5.5" />
    <path d="m10 13-3.5 2-2 4.5" />
    <path d="m13 8.5 3.5 2.5 2-2" />
  </svg>
);

export const IconBrain = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Dual-hemisphere anatomical cerebral cortex */}
    <path d="M12 4.5a3.2 3.2 0 0 0-3.2 3.2c0 .4.1.8.2 1.1A3.5 3.5 0 0 0 6 12a3.5 3.5 0 0 0 .8 2.2A3.2 3.2 0 0 0 9 19.5h3" />
    <path d="M12 4.5a3.2 3.2 0 0 1 3.2 3.2c0 .4-.1.8-.2 1.1A3.5 3.5 0 0 1 18 12a3.5 3.5 0 0 1-.8 2.2 3.2 3.2 0 0 1-2.2 5.3h-3" />
    {/* Longitudinal cerebral fissure & internal neural folds */}
    <path d="M12 4.5v15" />
    <path d="M8.5 10.5a2 2 0 0 0 3 1.5" />
    <path d="M15.5 10.5a2 2 0 0 1-3 1.5" />
    <path d="M9 15a2 2 0 0 0 3 0" />
    <path d="M15 15a2 2 0 0 1-3 0" />
  </svg>
);

export const IconQrCode = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="5.5" y="5.5" width="2" height="2" fill={color} stroke="none" />
    <rect x="16.5" y="5.5" width="2" height="2" fill={color} stroke="none" />
    <rect x="5.5" y="16.5" width="2" height="2" fill={color} stroke="none" />
    <path d="M14 14h3v3h-3z" />
    <path d="M20 14v3h-3" />
    <path d="M14 20h6" />
  </svg>
);

export const IconScan = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <line x1="3" y1="12" x2="21" y2="12" strokeWidth={2.5} />
  </svg>
);

export const IconUpload = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export const IconDocument = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Clinical document page with folded corner */}
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
    <polyline points="14 2 14 8 20 8" />
    {/* Medical report text lines & Rx marker */}
    <line x1="8" y1="12" x2="16" y2="12" />
    <line x1="8" y1="16" x2="14" y2="16" />
    <line x1="8" y1="8" x2="10" y2="8" />
  </svg>
);

export const IconSkin = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    {/* Dermatoscope / Clinical Magnifier */}
    <circle cx="11" cy="11" r="7.5" />
    <path d="m21 21-4.35-4.35" />
    {/* Epidermal skin patch inspection ring & lesion focal point */}
    <circle cx="11" cy="11" r="3" strokeDasharray="2 2" />
    <circle cx="11" cy="11" r="1" fill={color} stroke="none" />
  </svg>
);

export const IconCheck = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="8 12 11 15 16 9" />
  </svg>
);

export const IconWarning = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M10.3 3.5 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.5a2 2 0 0 0-3.4 0Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <circle cx="12" cy="17" r="0.8" fill={color} stroke="none" />
  </svg>
);

export const IconHospital = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M9 22v-8h6v8" />
    <path d="M10 9h4" />
    <path d="M12 7v4" />
    <path d="M3 9h2" />
    <path d="M19 9h2" />
  </svg>
);

export const IconUnknown = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
    <circle cx="12" cy="17" r="0.8" fill={color} stroke="none" />
  </svg>
);

export const IconLock = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    <circle cx="12" cy="16" r="1.5" fill={color} stroke="none" />
  </svg>
);

export const IconDoctor = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="6" r="3" />
    <path d="M6 22v-2a6 6 0 0 1 12 0v2" />
    <path d="M16 12h4v4" />
    <circle cx="18" cy="16" r="1" fill={color} stroke="none" />
  </svg>
);

export const IconAirplane = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21 3 19 3s-3 2-3 4.5L11.5 11.5 3 13 4.8 14.8 9 14l-1 4.4 1.6 1.2L12 16l1.2 4.2Z" />
  </svg>
);

export const IconChevronRight = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export const IconChevronLeft = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

export const IconVolume = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
  </svg>
);

export const IconTrendUp = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

export const IconTrendDown = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
    <polyline points="16 17 22 17 22 11" />
  </svg>
);

export const IconUser = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

export const IconAlertCircle = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <circle cx="12" cy="16" r="0.8" fill={color} stroke="none" />
  </svg>
);

export const IconRefresh = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15" />
  </svg>
);

export const IconSettings = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const IconHub = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

export const IconHistory = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

export const IconShare = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

export const IconCopy = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export const IconEye = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const IconEyeOff = ({ size = 24, color = 'currentColor', strokeWidth = 1.75, style }: IconProps) => (
  <svg {...base(size, color, strokeWidth)} style={style}>
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

// Module-specific result icons for Results Dashboard
export const IconFace = IconFaceScan;
export const IconMotor = IconFingerTap;
export const IconSpeech = IconMicrophone;
export const IconGait = IconWalking;
export const IconCognitive = IconBrain;
export const IconOCR = IconDocument;
