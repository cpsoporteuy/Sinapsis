import React, { useState } from 'react';

interface SinapsisLogoProps {
  size?: number;
  className?: string;
}

const NEURON_ICON_SRC = '/src/assets/images/sinapsis_small_neuron.png';

export const SinapsisLogo: React.FC<SinapsisLogoProps> = ({ size = 32, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`rounded-[9px] ${className}`}
        aria-hidden="true"
      >
        <rect width="128" height="128" rx="24" fill="#0B1226" />
        <line x1="8" y1="8" x2="48" y2="48" stroke="#E0F7FF" strokeWidth="6" strokeLinecap="round" />
        <circle cx="50" cy="50" r="10" fill="#38BDF8" opacity="0.65" />
        <circle cx="50" cy="50" r="5" fill="#FFFFFF" />
        <g stroke="#BAE6FD" strokeWidth="3.2" strokeLinecap="round">
          <path d="M74 72 C68 54, 70 40, 72 28" />
          <path d="M84 74 C98 62, 108 58, 118 56" />
          <path d="M86 84 C102 88, 110 92, 118 100" />
          <path d="M76 92 C78 106, 80 112, 82 120" />
          <path d="M64 88 C52 98, 46 102, 36 106" />
          <path d="M62 76 C46 76, 36 74, 24 72" />
        </g>
        <circle cx="74" cy="78" r="15" fill="#0E2144" stroke="#E0F7FF" strokeWidth="3.5" />
        <circle cx="74" cy="78" r="6" fill="#E0F7FF" />
      </svg>
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 overflow-hidden rounded-[9px] bg-[#0B1226] ring-1 ring-white/10 ${className}`}
    >
      <img
        src={NEURON_ICON_SRC}
        alt="Sinapsis"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-center"
      />
    </span>
  );
};
