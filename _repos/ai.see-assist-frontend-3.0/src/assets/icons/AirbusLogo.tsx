import React from 'react';

interface AirbusLogoProps {
  width?: number;
  height?: number;
}

const AirbusLogo: React.FC<AirbusLogoProps> = ({ width = 38, height = 38 }) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Arc/swoosh above text */}
    <path
      d="M30 95 C30 45, 100 15, 170 95"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      fill="none"
    />
    {/* A */}
    <path
      d="M18 155 L30 120 L42 155 M23 145 L37 145"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* I */}
    <path
      d="M52 120 L52 155"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
    />
    {/* R */}
    <path
      d="M62 155 L62 120 L76 120 C82 120, 82 134, 76 134 L62 134 L80 155"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* B */}
    <path
      d="M90 155 L90 120 L103 120 C109 120, 109 137, 103 137 L90 137 L104 137 C110 137, 110 155, 104 155 Z"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* U */}
    <path
      d="M120 120 L120 145 C120 155, 138 155, 138 145 L138 120"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* S */}
    <path
      d="M158 126 C158 120, 148 118, 148 126 C148 134, 162 132, 162 143 C162 155, 146 155, 146 147"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* Tagline dots */}
    <circle cx="85" cy="172" r="2" fill="currentColor" opacity="0.5" />
    <circle cx="100" cy="172" r="2" fill="currentColor" opacity="0.5" />
    <circle cx="115" cy="172" r="2" fill="currentColor" opacity="0.5" />
  </svg>
);

export default AirbusLogo;
