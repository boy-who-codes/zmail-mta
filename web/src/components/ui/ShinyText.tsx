"use client";

import React from "react";

interface ShinyTextProps {
  text: string;
  className?: string;
  speed?: number;
}

/**
 * Subtle metallic sheen text inspired by React Bits ShinyText.
 */
export const ShinyText: React.FC<ShinyTextProps> = ({
  text,
  className = "",
  speed = 4,
}) => {
  return (
    <span
      className={`inline-block bg-clip-text text-transparent bg-[linear-gradient(120deg,rgba(255,255,255,0.55)_35%,rgba(255,255,255,0.98)_50%,rgba(255,255,255,0.55)_65%)] bg-[length:220%_100%] animate-[shiny-sweep_linear_infinite] ${className}`}
      style={{ animationDuration: `${speed}s` }}
    >
      {text}
      <style jsx>{`
        @keyframes shiny-sweep {
          0% {
            background-position: 120% 0;
          }
          100% {
            background-position: -120% 0;
          }
        }
      `}</style>
    </span>
  );
};
