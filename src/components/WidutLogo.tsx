import React from 'react';

interface WidutLogoProps {
  size?: number;
}

export const WidutLogo: React.FC<WidutLogoProps> = ({ size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Logo Widut"
  >
    <defs>
      <linearGradient id="widutBg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E9D5FF" />
        <stop offset="55%" stopColor="#DDD6FE" />
        <stop offset="100%" stopColor="#FBCFE8" />
      </linearGradient>
      <linearGradient id="suitcaseBody" x1="20" y1="30" x2="100" y2="95" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7C3AED" />
        <stop offset="100%" stopColor="#4C1D95" />
      </linearGradient>
    </defs>

    {/* Rounded app icon frame */}
    <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#widutBg)" />

    {/* Cute sparkles */}
    <path d="M22 26L24 20L26 26L32 28L26 30L24 36L22 30L16 28L22 26Z" fill="#FFFFFF" opacity="0.9" />
    <circle cx="96" cy="24" r="3.5" fill="#F472B6" />
    <circle cx="102" cy="34" r="2" fill="#FFFFFF" />

    {/* Suitcase handle */}
    <path
      d="M47 33V24C47 21.2 49.2 19 52 19H68C70.8 19 73 21.2 73 24V33"
      stroke="#4C1D95"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M50 33V25C50 23.3 51.3 22 53 22H67C68.7 22 70 23.3 70 25V33"
      stroke="#F9A8D4"
      strokeWidth="2.5"
      strokeLinecap="round"
    />

    {/* Wheels */}
    <circle cx="38" cy="94" r="6" fill="#3B0764" />
    <circle cx="38" cy="94" r="2.3" fill="#F9A8D4" />
    <circle cx="82" cy="94" r="6" fill="#3B0764" />
    <circle cx="82" cy="94" r="2.3" fill="#F9A8D4" />

    {/* Suitcase body */}
    <rect x="22" y="33" width="76" height="58" rx="16" fill="url(#suitcaseBody)" stroke="#3B0764" strokeWidth="3" />

    {/* Pink strap */}
    <rect x="34" y="33" width="11" height="58" fill="#F9A8D4" />
    <rect x="33" y="56" width="13" height="11" rx="3" fill="#6D28D9" stroke="#3B0764" strokeWidth="2" />

    {/* Cute W Badge (BTS Lightstick vibe) */}
    <circle cx="62" cy="57" r="14" fill="#F3E8FF" stroke="#F472B6" strokeWidth="2.5" />
    <text
      x="62"
      y="63"
      textAnchor="middle"
      fill="#5B21B6"
      fontWeight="900"
      fontSize="16"
      fontFamily="system-ui, sans-serif"
    >
      W
    </text>

    {/* Cute kawaii face on right */}
    <circle cx="82" cy="60" r="2.3" fill="#FFFFFF" />
    <circle cx="91" cy="60" r="2.3" fill="#FFFFFF" />
    <path d="M84.5 64C85.7 65.8 87.3 65.8 88.5 64" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="80" cy="64" rx="2.5" ry="1.4" fill="#F9A8D4" opacity="0.85" />
    <ellipse cx="93" cy="64" rx="2.5" ry="1.4" fill="#F9A8D4" opacity="0.85" />

    {/* Tiny pink gift box */}
    <rect x="81" y="70" width="18" height="15" rx="4" fill="#FBCFE8" stroke="#5B21B6" strokeWidth="2" />
    <path d="M90 70V85M81 77H99" stroke="#EC4899" strokeWidth="2" />

    {/* Cute purple heart */}
    <path
      d="M27 104C27 104 22 100.8 22 97.8C22 96.2 23.3 95 24.8 95C25.8 95 26.6 95.5 27 96.3C27.4 95.5 28.2 95 29.2 95C30.7 95 32 96.2 32 97.8C32 100.8 27 104 27 104Z"
      fill="#EC4899"
    />
  </svg>
);
