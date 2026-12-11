import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 600;

/** Eases from the shown number to the new one. */
export function useCountUp(target: number): number {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const start = from.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let started: number | undefined;
    let frame = window.requestAnimationFrame(function step(time) {
      started ??= time;
      const progress = reduced ? 1 : Math.min(1, (time - started) / DURATION_MS);
      const value = Math.round(start + (target - start) * (1 - (1 - progress) ** 3));
      from.current = value;
      setShown(value);
      if (progress < 1) frame = window.requestAnimationFrame(step);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
