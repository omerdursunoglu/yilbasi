import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface NumberTickerProps {
  value: number;
  padLength?: number;
  className?: string;
  mode?: 'smooth' | 'flip';
}

/**
 * magicui Number Ticker ilhamlı akıcı sayı animasyonu.
 * - `flip`: Geri sayım kutucukları için dikey kayan rakam geçişi.
 * - `smooth`: Puan ve sıralama değerleri için akıcı enterpolasyon.
 */
export function NumberTicker({
  value,
  padLength = 0,
  className = '',
  mode = 'smooth',
}: NumberTickerProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (mode === 'flip') {
      setDisplayValue(value);
      currentRef.current = value;
      return;
    }

    const startVal = currentRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const duration = 480;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Exponential ease-out
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, mode]);

  const formatted =
    padLength > 0
      ? String(Math.max(0, displayValue)).padStart(padLength, '0')
      : String(displayValue);

  if (mode === 'flip') {
    return (
      <span className={`relative inline-flex overflow-hidden tabular-nums ${className}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={{ y: '45%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            exit={{ y: '-45%', opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block tabular-nums"
          >
            {formatted}
          </motion.span>
        </AnimatePresence>
      </span>
    );
  }

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}
