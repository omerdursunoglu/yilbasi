import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';

interface SpotlightTiltCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
  enableTilt?: boolean;
}

/**
 * react-bits Spotlight + 3D Tilt kart bileşeni (Toz Pembe yumuşak ışık takipli).
 */
export function SpotlightTiltCard({
  children,
  className = '',
  spotlightColor = 'rgba(236, 82, 152, 0.12)',
  enableTilt = true,
}: SpotlightTiltCardProps) {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pointer, setPointer] = useState({ x: 50, y: 50, active: false });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const allowTilt = enableTilt && !prefersReduced;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      setPointer({ x: px, y: py, active: true });

      if (allowTilt) {
        const rx = ((py - 50) / 50) * -3;
        const ry = ((px - 50) / 50) * 3;
        setTilt({ rx, ry });
      }
    },
    [allowTilt]
  );

  const handleMouseLeave = useCallback(() => {
    setPointer((prev) => ({ ...prev, active: false }));
    setTilt({ rx: 0, ry: 0 });
  }, []);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform:
          allowTilt && pointer.active
            ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : 'none',
        transition: pointer.active
          ? 'transform 120ms ease-out'
          : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative overflow-hidden ${className}`}
    >
      {!prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: pointer.active ? 1 : 0,
            background: `radial-gradient(420px circle at ${pointer.x}% ${pointer.y}%, ${spotlightColor}, transparent 70%)`,
          }}
        />
      )}
      {children}
    </div>
  );
}
