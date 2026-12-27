interface BrandMarkProps {
  size?: number;
  className?: string;
}

/** Original InkGrid mark: a paper grid with an ink cross and an ink drop. Not the Pi logo. */
export function BrandMark({ size = 36, className = '' }: BrandMarkProps) {
  const cell = (x: number, y: number, fill: string) => <rect key={x + '-' + y} x={x} y={y} width="9" height="9" rx="2" fill={fill} />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="16" fill="#1E1B3A" />
      <rect x="10" y="10" width="44" height="44" rx="8" fill="#F7F1E6" />
      {[15, 27.5, 40].flatMap((y) => [15, 27.5, 40].map((x) => cell(x, y, '#D9D0C1')))}
      {cell(27.5, 27.5, '#2B2A6B')}
      {cell(27.5, 15, '#2B2A6B')}
      {cell(15, 27.5, '#2B2A6B')}
      {cell(40, 27.5, '#2B2A6B')}
      <path d="M46 6c-4 6-7 9-7 13a7 7 0 0 0 14 0c0-4-3-7-7-13z" fill="#E4572E" />
    </svg>
  );
}
