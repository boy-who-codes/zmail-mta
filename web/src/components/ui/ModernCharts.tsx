"use client";

import React, { useId } from "react";

export interface LineChartPoint {
  label: string;
  primary: number;
  secondary?: number;
}

interface AreaLineChartProps {
  data: LineChartPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  yUnit?: string;
  yAxisLabel?: string;
  xAxisLabel?: string;
  height?: number;
}

/**
 * Smooth SVG area line chart with a vertical fade gradient under the slope + clear axis scales.
 */
export const AreaLineChart: React.FC<AreaLineChartProps> = ({
  data,
  primaryLabel = "Sent",
  secondaryLabel = "Bounced",
  primaryColor = "#27a644",
  secondaryColor = "#eb5757",
  yUnit = "",
  yAxisLabel,
  xAxisLabel,
  height = 128,
}) => {
  const gradId = useId().replace(/:/g, "");
  const secGradId = useId().replace(/:/g, "");

  const width = 480;
  const padX = 10;
  const padY = 14;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const safeData =
    data.length >= 2
      ? data
      : data.length === 1
      ? [{ label: "Start", primary: 0, secondary: 0 }, data[0]]
      : [
          { label: "00:00", primary: 0, secondary: 0 },
          { label: "12:00", primary: 0, secondary: 0 },
          { label: "24:00", primary: 0, secondary: 0 },
        ];

  const maxVal = Math.max(
    1,
    ...safeData.map((d) => Math.max(d.primary || 0, d.secondary || 0))
  );
  const midVal = Math.round(maxVal / 2);

  const toCoords = (accessor: (d: LineChartPoint) => number) =>
    safeData.map((d, i) => {
      const x = padX + (i / Math.max(1, safeData.length - 1)) * innerW;
      const y = padY + innerH - (accessor(d) / maxVal) * innerH;
      return { x, y };
    });

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const p1Coords = toCoords((d) => d.primary || 0);
  const p1Line = buildSmoothPath(p1Coords);
  const p1Area = `${p1Line} L ${p1Coords[p1Coords.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${p1Coords[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  const hasSecondary = safeData.some((d) => (d.secondary || 0) > 0);
  const p2Coords = toCoords((d) => d.secondary || 0);
  const p2Line = buildSmoothPath(p2Coords);
  const p2Area = `${p2Line} L ${p2Coords[p2Coords.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${p2Coords[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-stretch gap-2">
        {/* Y-Axis Scale & Label */}
        <div className="flex flex-col justify-between items-end py-2 text-[10px] font-mono text-[#62666d] shrink-0 select-none min-w-[36px]">
          <span>
            {maxVal}
            {yUnit}
          </span>
          <span>
            {midVal}
            {yUnit}
          </span>
          <span>
            0{yUnit}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full overflow-visible"
            style={{ height }}
            aria-label={`${primaryLabel} vs ${secondaryLabel} trend`}
          >
            <defs>
              <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primaryColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={primaryColor} stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id={`area-${secGradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Subtle horizontal baseline grid */}
            {[0.25, 0.5, 0.75, 1].map((step) => (
              <line
                key={step}
                x1={padX}
                y1={padY + innerH * step}
                x2={width - padX}
                y2={padY + innerH * step}
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 3"
              />
            ))}

            <path d={p1Area} fill={`url(#area-${gradId})`} />
            <path
              d={p1Line}
              fill="none"
              stroke={primaryColor}
              strokeWidth="2"
              strokeLinecap="round"
            />

            {hasSecondary && (
              <>
                <path d={p2Area} fill={`url(#area-${secGradId})`} />
                <path
                  d={p2Line}
                  fill="none"
                  stroke={secondaryColor}
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </>
            )}

            {p1Coords.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="2.5"
                fill={primaryColor}
                className="opacity-80"
              />
            ))}
          </svg>

          {/* X-Axis Labels */}
          <div className="flex items-center justify-between text-[10px] font-mono text-[#62666d] px-1 pt-0.5 border-t border-white/[0.06]">
            <span>{safeData[0]?.label || ""}</span>
            <span>{safeData[Math.floor(safeData.length / 2)]?.label || ""}</span>
            <span>{safeData[safeData.length - 1]?.label || ""}</span>
          </div>
        </div>
      </div>

      {(yAxisLabel || xAxisLabel) && (
        <div className="flex items-center justify-between text-[10px] text-[#62666d] px-1">
          <span>{yAxisLabel || ""}</span>
          <span>{xAxisLabel || ""}</span>
        </div>
      )}
    </div>
  );
};

export interface PieSlice {
  label: string;
  value: number;
  color: string;
}

interface DonutPieChartProps {
  slices: PieSlice[];
  centerValue: string | number;
  centerLabel: string;
}

/**
 * Clean SVG Donut/Pie chart with balanced legend.
 */
export const DonutPieChart: React.FC<DonutPieChartProps> = ({
  slices,
  centerValue,
  centerLabel,
}) => {
  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="10"
          />
          {total > 0 &&
            slices.map((slice) => {
              if (slice.value <= 0) return null;
              const segLen = (slice.value / total) * circumference;
              const dashOffset = -offset;
              offset += segLen;
              return (
                <circle
                  key={slice.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="10"
                  strokeDasharray={`${segLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-sm font-bold text-[#fcfdff] tabular-nums">
            {centerValue}
          </span>
          <span className="text-[10px] text-[#8a8f98]">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        {slices.map((s) => {
          const pct = total > 0 ? ((s.value / total) * 100).toFixed(1) : "0.0";
          return (
            <div key={s.label} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2 text-[#d0d6e0] truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="font-mono text-[#8a8f98] whitespace-nowrap shrink-0 tabular-nums">
                {s.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
