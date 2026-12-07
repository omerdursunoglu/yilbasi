interface BorderBeamProps {
  colorFrom?: string;
  colorTo?: string;
  durationSec?: number;
  borderWidth?: number;
  className?: string;
}

/**
 * magicui Border Beam bileşeni.
 * Öne çıkan ana sahne kartının çerçevesinde dönen şampanya-altını / asit-limon ışık hüzmesi.
 */
export function BorderBeam({
  colorFrom = '#F4C95D',
  colorTo = '#C8FF00',
  durationSec = 7,
  borderWidth = 1.5,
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
