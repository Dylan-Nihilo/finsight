"use client";

interface FinSightMarkProps {
  size?: number;
  className?: string;
}

export default function FinSightMark({ size = 28, className = "" }: FinSightMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="var(--ink, #0A0A0B)" />
      <text
        x="7"
        y="23"
        fontFamily="system-ui, sans-serif"
        fontWeight="700"
        fontSize="18"
        fill="#FFFFFF"
      >
        F
      </text>
      <rect x="19" y="8" width="6" height="2" rx="1" fill="#FFFFFF" opacity="0.6" />
      <rect x="19" y="13" width="6" height="2" rx="1" fill="#FFFFFF" opacity="0.4" />
      <rect x="19" y="18" width="4" height="2" rx="1" fill="#FFFFFF" opacity="0.25" />
    </svg>
  );
}
