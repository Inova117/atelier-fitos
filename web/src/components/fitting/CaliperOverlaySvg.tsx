import type { FitSimulationResult, ZoneStatus } from '@atelier/core';
import type { CaliperBand } from '../../lib/vision-cv';

interface Props {
  width: number;
  height: number;
  calipers: CaliperBand[];
  simulation: FitSimulationResult | null;
  showHeatmap: boolean;
  showCalipers: boolean;
  onStartDrag: (zone: CaliperBand['zone'], side: 'left' | 'right', xPx: number, yPx: number) => void;
}

const ZONE_COLOR: Record<ZoneStatus, { stroke: string; fill: string }> = {
  optimal_drape: { stroke: '#3B624C', fill: 'rgba(59, 98, 76, 0.25)' },
  snug_stretch: { stroke: '#B87624', fill: 'rgba(184, 118, 36, 0.28)' },
  oversized_excess: { stroke: '#47627A', fill: 'rgba(71, 98, 122, 0.25)' },
  critical_tension: { stroke: '#B5382C', fill: 'rgba(181, 56, 44, 0.34)' },
};

export function CaliperOverlaySvg({
  width,
  height,
  calipers,
  simulation,
  showHeatmap,
  showCalipers,
  onStartDrag,
}: Props) {
  const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    >
      {showHeatmap &&
        calipers.map((band) => {
          const z = zoneMap.get(band.zone);
          if (!z) return null;
          const palette = ZONE_COLOR[z.status];
          const y = band.yNorm * height;
          const x1 = band.leftXNorm * width;
          const x2 = band.rightXNorm * width;
          const bandH = band.zone === 'shoulder' ? 14 : 19;

          return (
            <g key={`heat-${band.zone}`}>
              <rect
                x={x1 - 4}
                y={y - bandH / 2}
                width={x2 - x1 + 8}
                height={bandH}
                fill={palette.fill}
                stroke={palette.stroke}
                strokeWidth="1.3"
              />
              {z.status === 'critical_tension' && (
                <g stroke={palette.stroke} strokeWidth="1.2">
                  <line x1={x1 + 8} y1={y - 5} x2={x1 + 18} y2={y + 5} />
                  <line x1={x2 - 18} y1={y - 5} x2={x2 - 8} y2={y + 5} />
                </g>
              )}
              <rect
                x={Math.min(width - 88, x2 + 6)}
                y={y - 9}
                width={82}
                height={18}
                fill="rgba(250, 248, 244, 0.94)"
                stroke={palette.stroke}
                strokeWidth="0.9"
              />
              <text
                x={Math.min(width - 84, x2 + 10)}
                y={y + 3}
                fill={palette.stroke}
                fontSize="8.3"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {band.zone.slice(0, 3).toUpperCase()} {z.easeDeltaCm >= 0 ? '+' : ''}
                {z.easeDeltaCm}cm
              </text>
            </g>
          );
        })}

      {showCalipers &&
        calipers.map((band) => {
          const y = band.yNorm * height;
          const x1 = band.leftXNorm * width;
          const x2 = band.rightXNorm * width;
          return (
            <g key={`cal-${band.zone}`}>
              <line x1={x1} y1={y} x2={x2} y2={y} stroke="#141412" strokeWidth="1" strokeDasharray="2 2" />
              <circle
                cx={x1}
                cy={y}
                r="5.5"
                fill="#FAF8F4"
                stroke="#141412"
                strokeWidth="1.6"
                style={{ cursor: 'ew-resize' }}
                onPointerDown={() => onStartDrag(band.zone, 'left', x1, y)}
              />
              <circle
                cx={x2}
                cy={y}
                r="5.5"
                fill="#FAF8F4"
                stroke="#141412"
                strokeWidth="1.6"
                style={{ cursor: 'ew-resize' }}
                onPointerDown={() => onStartDrag(band.zone, 'right', x2, y)}
              />
              <text
                x={Math.max(4, x1 - 46)}
                y={y + 3}
                fill="#141412"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {band.zone === 'shoulder' ? `${band.widthCm}cm` : `${Math.round(band.circumferenceCm)}cm`}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
