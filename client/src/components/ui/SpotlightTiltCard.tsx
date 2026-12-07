import { useCallback, useRef, useState, type ReactNode } from 'react';

interface SpotlightTiltCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
  enableTilt?: boolean;
  onClick?: () => void;
  role?: string;
  tabIndex?: number;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  'aria-label'?: string;
}

/**
 * react-bits Spotlight + 3D Tilt kart bileşeni.
 * İmleci takip eden düşük parlaklıklı ışık huzmesi ve yumuşak 3D eğim uygular.
 */
export function SpotlightTiltCard({
  children,
  className = '',
  spotlightColor = 'rgba(244, 201, 93, 0.16)',
  enableTilt = true,
  onClick,
  role,
  tabIndex,
  onKeyDown,
  'aria-label': ariaLabel,
}: SpotlightTiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pointer, setPointer] = useState({ x: 50, y: 50, active: false });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      setPointer({ x: px, y: py, active: true });

      if (enableTilt) {
        const rx = ((py - 50) / 50) * -4;
        const ry = ((px - 50) / 50) * 4;
        setTilt({ rx, ry });
      }
    },
    [enableTilt]
  );

  const handleMouseLeave = useCallback(() => {
    setPointer((prev) => ({ ...prev, active: false }));
    setTilt({ rx: 0, ry: 0 });
  }, []);

  return (
    <div
      ref={cardRef}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform:
          enableTilt && pointer.active
            ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : 'perspective(900px) rotateX(0deg) rotateY(0deg)',
        transition: pointer.active
          ? 'transform 120ms ease-out'
          : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative overflow-hidden ${className}`}
    >
      {/* İmleç takip eden spotlight katmanı */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pointer.active ? 1 : 0,
          background: `radial-gradient(420px circle at ${pointer.x}% ${pointer.y}%, ${spotlightColor}, transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}
