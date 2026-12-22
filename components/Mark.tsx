/** The ANNIE "A", in whatever colour the text around it is. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor" aria-hidden>
      <path d="M50 10L20 90H35L50 50L65 90H80Z" />
      <circle cx="50" cy="70" r="8" />
    </svg>
  );
}
