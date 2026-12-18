export const Logo = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="Aether Desk">
    <defs>
      <linearGradient id="aether-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#6ee7d8" />
        <stop offset="1" stopColor="#6366f1" />
      </linearGradient>
    </defs>
    <path d="M16 2 29 9.5v13L16 30 3 22.5v-13z" fill="none" stroke="url(#aether-g)" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M9.5 21.5 16 8l6.5 13.5M12 17h8" fill="none" stroke="url(#aether-g)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
