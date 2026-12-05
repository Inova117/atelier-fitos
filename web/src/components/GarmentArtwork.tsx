import { useId } from 'react';
import type { GarmentSpec } from '@atelier/core';

interface Props {
  garment: GarmentSpec;
  size?: number;
}

/**
 * Couture Technical Flat Pattern Illustration with procedural SVG textile weave patterns,
 * tailoring darts, notched lapels, welt pockets, double pleats, cuff buttons, and hem shading.
 */
export function GarmentArtwork({ garment, size = 50 }: Props) {
  const uid = useId().replace(/:/g, '');
  const fill = garment.colorHex;
  const isLight =
    garment.colorHex.toUpperCase() === '#EFECE6' ||
    garment.colorHex.toUpperCase() === '#C7BFB1' ||
    garment.colorHex.toUpperCase() === '#B6A38A';
  const stroke = isLight ? '#3B3832' : '#141412';
  const stitch = isLight ? 'rgba(20,20,18,0.34)' : 'rgba(255,255,255,0.28)';
  const shadow = 'rgba(0,0,0,0.16)';
  const patternId = `weave-${uid}`;
  const gradId = `shade-${uid}`;

  const renderWeavePattern = () => {
    if (garment.fabric.construction === 'knit') {
      return (
        <pattern id={patternId} width="4" height="6" patternUnits="userSpaceOnUse">
          <rect width="4" height="6" fill={fill} />
          <line x1="1" y1="0" x2="1" y2="6" stroke={stitch} strokeWidth="0.6" />
          <line x1="3" y1="0" x2="3" y2="6" stroke={shadow} strokeWidth="0.5" />
        </pattern>
      );
    }
    if (garment.fabric.construction === 'bias-cut') {
      return (
        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill={fill} />
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
        </pattern>
      );
    }
    return (
      <pattern id={patternId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <rect width="5" height="5" fill={fill} />
        <line x1="0" y1="0" x2="0" y2="5" stroke={isLight ? 'rgba(20,20,18,0.08)' : 'rgba(255,255,255,0.09)'} strokeWidth="0.8" />
      </pattern>
    );
  };

  const renderCroquis = () => {
    switch (garment.croquisType) {
      case 'blazer':
        return (
          <g>
            {/* Back collar stand */}
            <path d="M39 12 Q50 16 61 12 L58 17 L42 17 Z" fill={shadow} stroke={stroke} strokeWidth="0.9" />
            {/* Main structured tailored silhouette with tailored waist suppression */}
            <path
              d="M27 16 L39 12 L50 38 L61 12 L73 16 C78 18 82 22 84 28 L80 80 L71 80 L69 44 C66 56 67 70 69 87 L51 87 L50 83 L49 87 L31 87 C33 70 34 56 31 44 L29 80 L20 80 L16 28 C18 22 22 18 27 16 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Cylindrical volume shading overlay */}
            <path
              d="M27 16 L39 12 L50 38 L61 12 L73 16 C78 18 82 22 84 28 L80 80 L71 80 L69 44 C66 56 67 70 69 87 L31 87 C33 70 34 56 31 44 L29 80 L20 80 L16 28 Z"
              fill={`url(#${gradId})`}
            />
            {/* Notched lapels */}
            <path d="M39 12 L34 25 L39 27 L37 31 L50 47 L63 31 L61 27 L66 25 L61 12" fill="none" stroke={stitch} strokeWidth="1.15" />
            {/* Center closure + buttons */}
            <line x1="50" y1="47" x2="50" y2="84" stroke={stitch} strokeWidth="1" />
            <circle cx="50" cy="54" r="1.4" fill={stitch} />
            <circle cx="50" cy="65" r="1.4" fill={stitch} />
            {/* Princess waist darts */}
            <path d="M40 42 Q42 58 39 76" fill="none" stroke={stitch} strokeWidth="0.7" strokeDasharray="2 1.5" />
            <path d="M60 42 Q58 58 61 76" fill="none" stroke={stitch} strokeWidth="0.7" strokeDasharray="2 1.5" />
            {/* Welt chest & hip pockets */}
            <line x1="56" y1="36" x2="64" y2="35" stroke={stitch} strokeWidth="1.2" />
            <rect x="34" y="66" width="11" height="2.4" fill="none" stroke={stitch} strokeWidth="0.9" />
            <rect x="55" y="66" width="11" height="2.4" fill="none" stroke={stitch} strokeWidth="0.9" />
            {/* Cuff buttons */}
            <circle cx="23" cy="75" r="0.9" fill={stitch} />
            <circle cx="77" cy="75" r="0.9" fill={stitch} />
          </g>
        );
      case 'adaptive-jacket':
        return (
          <g>
            {/* Ergonomic raglan kimono-collar adaptive silhouette with shortened curved front hem */}
            <path
              d="M36 13 Q50 18 64 13 L75 18 C81 21 85 26 86 32 L81 77 L71 77 L69 44 L68 81 Q50 75 32 81 L31 44 L29 77 L19 77 L14 32 C15 26 19 21 25 18 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.25"
            />
            <path
              d="M36 13 Q50 18 64 13 L75 18 L86 32 L81 77 L71 77 L69 44 L68 81 Q50 75 32 81 L31 44 L29 77 L19 77 L14 32 L25 18 Z"
              fill={`url(#${gradId})`}
            />
            {/* Extended curved back panel visible behind seated front hem */}
            <path d="M32 81 Q50 88 68 81 Q50 75 32 81 Z" fill={shadow} stroke={stroke} strokeWidth="0.9" />
            {/* Raglan seam lines */}
            <path d="M37 14 L31 44 M63 14 L69 44" fill="none" stroke={stitch} strokeWidth="0.9" strokeDasharray="2.5 1.5" />
            {/* Concealed magnetic closure nodes */}
            <line x1="50" y1="18" x2="50" y2="78" stroke={stitch} strokeWidth="1" />
            {[30, 44, 58, 70].map((y) => (
              <g key={y}>
                <circle cx="50" cy={y} r="2.1" fill="#FAF8F4" stroke={stroke} strokeWidth="0.8" />
                <circle cx="50" cy={y} r="0.7" fill="#3B624C" />
              </g>
            ))}
          </g>
        );
      case 'shirt':
        return (
          <g>
            <path
              d="M38 11 L50 18 L62 11 L73 16 L85 27 L81 78 L72 78 L70 40 L67 86 Q50 89 33 86 L30 40 L28 78 L19 78 L15 27 L27 16 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <path d="M38 11 L43 22 L50 18 L57 22 L62 11" fill="none" stroke={stroke} strokeWidth="1.1" />
            <rect x="48.5" y="18" width="3" height="69" fill="none" stroke={stitch} strokeWidth="0.8" />
            {[28, 39, 50, 61, 72].map((y) => (
              <circle key={y} cx="50" cy={y} r="1" fill={stroke} opacity="0.55" />
            ))}
            <path d="M27 16 L30 40 M73 16 L70 40" stroke={stitch} strokeWidth="0.8" />
            <rect x="19" y="72" width="9" height="6" fill="none" stroke={stitch} strokeWidth="0.8" />
            <rect x="72" y="72" width="9" height="6" fill="none" stroke={stitch} strokeWidth="0.8" />
          </g>
        );
      case 'dress':
        return (
          <g>
            <path
              d="M39 12 L42 25 Q50 30 58 25 L61 12 L64 26 C62 36 60 44 62 52 L75 94 Q50 98 25 94 L38 52 C40 44 38 36 36 26 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <path
              d="M39 12 L42 25 Q50 30 58 25 L61 12 L64 26 L62 52 L75 94 Q50 98 25 94 L38 52 L36 26 Z"
              fill={`url(#${gradId})`}
            />
            {/* True 45° bias drape lines */}
            <path d="M40 30 L64 78 M36 48 L56 93 M55 34 L70 86" fill="none" stroke={stitch} strokeWidth="0.8" />
            <path d="M38 50 Q50 53 62 50" fill="none" stroke={stitch} strokeDasharray="2 2" strokeWidth="0.8" />
          </g>
        );
      case 'trouser':
        return (
          <g>
            <path
              d="M31 12 L69 12 L71 22 C73 34 75 56 75 94 L55 94 L50 45 L45 94 L25 94 C25 56 27 34 29 22 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.25"
            />
            <path
              d="M31 12 L69 12 L71 22 L75 94 L55 94 L50 45 L45 94 L25 94 L29 22 Z"
              fill={`url(#${gradId})`}
            />
            {/* Waistband + fly + twin deep forward pleats */}
            <line x1="30" y1="19" x2="70" y2="19" stroke={stitch} strokeWidth="1.1" />
            <path d="M50 19 L50 36 Q50 40 47 41" fill="none" stroke={stitch} strokeWidth="0.9" />
            <path d="M38 19 L36 44 M42 19 L41 42 M62 19 L64 44 M58 19 L59 42" fill="none" stroke={stitch} strokeWidth="0.9" />
            {/* Pressed center crease */}
            <line x1="36" y1="45" x2="35" y2="93" stroke={stitch} strokeWidth="0.7" strokeDasharray="3 2" />
            <line x1="64" y1="45" x2="65" y2="93" stroke={stitch} strokeWidth="0.7" strokeDasharray="3 2" />
          </g>
        );
      case 'knit':
        return (
          <g>
            <path
              d="M38 11 L62 11 L64 17 L75 21 L83 31 L78 78 L69 78 L67 42 L65 83 L35 83 L33 42 L31 78 L22 78 L17 31 L25 21 L36 17 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <path
              d="M38 11 L62 11 L64 17 L75 21 L83 31 L78 78 L69 78 L67 42 L65 83 L35 83 L33 42 L31 78 L22 78 L17 31 L25 21 L36 17 Z"
              fill={`url(#${gradId})`}
            />
            {/* Mock-neck & rib hem cuffs */}
            <rect x="38" y="11" width="24" height="6" fill="none" stroke={stitch} strokeWidth="0.9" />
            <line x1="35" y1="77" x2="65" y2="77" stroke={stitch} strokeWidth="1" />
            <line x1="22" y1="73" x2="31" y2="73" stroke={stitch} strokeWidth="1" />
            <line x1="69" y1="73" x2="78" y2="73" stroke={stitch} strokeWidth="1" />
          </g>
        );
      default:
        return (
          <g>
            <path
              d="M27 14 L40 10 L50 28 L60 10 L73 14 C79 17 84 22 86 28 L81 82 L72 82 L70 42 L76 95 Q50 97 24 95 L30 42 L28 82 L19 82 L14 28 C16 22 21 17 27 14 Z"
              fill={`url(#${patternId})`}
              stroke={stroke}
              strokeWidth="1.25"
            />
            <path
              d="M27 14 L40 10 L50 28 L60 10 L73 14 L86 28 L81 82 L72 82 L70 42 L76 95 L24 95 L30 42 L28 82 L19 82 L14 28 Z"
              fill={`url(#${gradId})`}
            />
            {/* Storm lapel + double breasted line */}
            <path d="M40 10 L33 24 L42 29 L50 42 L58 29 L67 24 L60 10" fill="none" stroke={stitch} strokeWidth="1.15" />
            <line x1="50" y1="42" x2="50" y2="95" stroke={stitch} strokeWidth="0.95" />
            {garment.croquisType === 'trench' ? (
              <>
                {/* Belted waist cinch + storm flap */}
                <rect x="28" y="48" width="44" height="5" fill={shadow} stroke={stroke} strokeWidth="0.9" />
                <rect x="47" y="47.5" width="6" height="6" fill="none" stroke={stitch} strokeWidth="1" />
                <path d="M51 24 L67 28 L65 37 L51 35 Z" fill="none" stroke={stitch} strokeWidth="0.85" />
              </>
            ) : (
              <>
                <circle cx="44" cy="52" r="1.2" fill={stitch} />
                <circle cx="56" cy="52" r="1.2" fill={stitch} />
                <circle cx="44" cy="64" r="1.2" fill={stitch} />
                <circle cx="56" cy="64" r="1.2" fill={stitch} />
              </>
            )}
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={Math.round(size * 1.24)}
      viewBox="0 0 100 104"
      aria-label={garment.name}
      style={{ display: 'block' }}
    >
      <defs>
        {renderWeavePattern()}
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(0,0,0,0.16)" />
          <stop offset="32%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="68%" stopColor="rgba(0,0,0,0.03)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.20)" />
        </linearGradient>
      </defs>
      {renderCroquis()}
    </svg>
  );
}
