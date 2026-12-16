interface LockIconProps {
  locked: boolean;
  size?: number;
}

/** Small padlock glyph used for rotation locks (locked = closed shackle, unlocked = open shackle). */
export function LockIcon({ locked, size = 12 }: LockIconProps) {
  return (
    <svg
      className="lock-icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      {locked ? (
        <path
          d="M5 7V5a3 3 0 0 1 6 0v2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M10.6 7V5a3 3 0 0 0-5.4-1.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      <rect x="3" y="7" width="10" height="7" rx="1.6" fill="currentColor" />
    </svg>
  );
}
