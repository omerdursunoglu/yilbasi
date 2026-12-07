interface BorderBeamProps {
  colorFrom?: string;
  colorTo?: string;
  durationSec?: number;
  borderWidth?: number;
  className?: string;
}

/**
 * magicui Border Beam — Toz Pembe & Fıstık Yeşili parlak kenar ışık hüzmesi.
 */
export function BorderBeam({
  colorFrom = '#EC5298',
  colorTo = '#C5DF3A',
  durationSec = 7,
  borderWidth = 2,
  className = '',
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
      style={{
        padding: `${borderWidth}px`,
        WebkitMask:
          'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    >
      <div
        className="border-beam-spinner absolute inset-[-120%]"
        style={{
          animationDuration: `${durationSec}s`,
          background: `conic-gradient(from 0deg, transparent 0deg, transparent 275deg, ${colorFrom} 315deg, ${colorTo} 342deg, transparent 360deg)`,
        }}
      />
    </div>
  );
}
