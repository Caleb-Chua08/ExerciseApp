interface FloralSprigProps {
  className?: string
}

export default function FloralSprig({ className = '' }: FloralSprigProps) {
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden className={className}>
      {/* Stem */}
      <path
        d="M60 114 C 55 94, 65 74, 60 50"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Leaves */}
      <path
        d="M59 92 C 46 90, 38 80, 40 68 C 52 70, 60 80, 59 92 Z"
        fill="currentColor"
        opacity="0.55"
      />
      <path
        d="M61 74 C 74 72, 82 62, 80 50 C 68 52, 60 62, 61 74 Z"
        fill="currentColor"
        opacity="0.55"
      />
      {/* Petals */}
      <ellipse cx="60" cy="19" rx="9" ry="14" fill="currentColor" />
      <ellipse cx="60" cy="19" rx="9" ry="14" transform="rotate(72 60 32)" fill="currentColor" />
      <ellipse cx="60" cy="19" rx="9" ry="14" transform="rotate(144 60 32)" fill="currentColor" />
      <ellipse cx="60" cy="19" rx="9" ry="14" transform="rotate(216 60 32)" fill="currentColor" />
      <ellipse cx="60" cy="19" rx="9" ry="14" transform="rotate(288 60 32)" fill="currentColor" />
      {/* Center */}
      <circle cx="60" cy="32" r="6.5" fill="#f7c948" />
    </svg>
  )
}
