"use client";

import React, { useEffect, useRef, useState } from "react";

interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}

/**
 * Smooth ease-out numeric counter inspired by React Bits CountUp.
 */
export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  duration = 0.7,
  decimals = 0,
  suffix = "",
  className = "",
}) => {
  const [value, setValue] = useState(from);
  const prevRef = useRef(from);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = to;
    if (startVal === to) {
      setValue(to);
      return;
    }

    let rafId: number;
    const startTime = performance.now();
    const durationMs = Math.max(duration * 1000, 150);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (to - startVal) * eased;
      setValue(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setValue(to);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [to, duration]);

  const formatted =
    decimals > 0
      ? value.toFixed(decimals)
      : Math.round(value).toLocaleString();

  return (
    <span className={className}>
      {formatted}
      {suffix}
    </span>
  );
};
