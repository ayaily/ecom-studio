import React from 'react';

export const BrandIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="mascotGrad" x1="4" y1="4" x2="32" y2="34" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FF6B6B" />
        <stop offset="1" stopColor="#D9323A" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="32" height="32" rx="10" fill="url(#mascotGrad)" />
    {/* Playful cute spark/horn */}
    <path d="M18 5.5L20 10H16L18 5.5Z" fill="#FFE2D6" />
    {/* Face */}
    <circle cx="18" cy="19.5" r="8.5" fill="#FFF3EE" />
    {/* Expressive focused brows */}
    <path d="M13 17L16.5 18.2" stroke="#1E1E22" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M23 17L19.5 18.2" stroke="#1E1E22" strokeWidth="1.8" strokeLinecap="round" />
    {/* Eyes */}
    <circle cx="15" cy="20" r="1.4" fill="#1E1E22" />
    <circle cx="21" cy="20" r="1.4" fill="#1E1E22" />
    {/* Cute smirk */}
    <path d="M16 23.6C17.2 22.8 18.8 22.8 20 23.6" stroke="#D9323A" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
