import type { SizeCode, SizeMeasurements } from './types.js';

export type PartialMeasure = Partial<SizeMeasurements>;

const SIZE_ALIASES: Record<string, SizeCode> = {
  XXS: 'XXS',
  '2XS': 'XXS',
  'EU 32': 'XXS',
  EU32: 'XXS',
  'US 0': 'XXS',
  US0: 'XXS',
  'IT 38': 'XXS',
  XS: 'XS',
  'EU 34': 'XS',
  EU34: 'XS',
  'US 2': 'XS',
  US2: 'XS',
  'IT 40': 'XS',
  S: 'S',
  SMALL: 'S',
  'EU 36': 'S',
  EU36: 'S',
  'US 4': 'S',
  US4: 'S',
  'US 6': 'S',
  'IT 42': 'S',
  M: 'M',
  MEDIUM: 'M',
  'EU 38': 'M',
  EU38: 'M',
  'US 8': 'M',
  US8: 'M',
  'IT 44': 'M',
  L: 'L',
  LARGE: 'L',
  'EU 40': 'L',
  EU40: 'L',
  'US 10': 'L',
  US10: 'L',
  'IT 46': 'L',
  XL: 'XL',
  '1XL': 'XL',
  'EU 42': 'XL',
  EU42: 'XL',
  'US 12': 'XL',
  US12: 'XL',
  'IT 48': 'XL',
  XXL: 'XXL',
  '2XL': 'XXL',
  'EU 44': 'XXL',
  EU44: 'XXL',
  'US 14': 'XXL',
  US14: 'XXL',
  'IT 50': 'XXL',
  '3XL': '3XL',
  XXXL: '3XL',
  'EU 46': '3XL',
  EU46: '3XL',
  'US 16': '3XL',
  'IT 52': '3XL',
  '4XL': '4XL',
  XXXXL: '4XL',
  'EU 48': '4XL',
  EU48: '4XL',
  'US 18': '4XL',
  'IT 54': '4XL',
};

export function normalizeSizeLabel(raw: string): SizeCode | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  return SIZE_ALIASES[cleaned] ?? SIZE_ALIASES[cleaned.replace(/\s+/g, '')] ?? null;
}

export function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val !== 'string') return null;
  const cleaned = val.trim().replace(/(cm|in|inches|"|')$/i, '').trim();
  const rangeMatch = /^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/.exec(cleaned);
  if (rangeMatch) {
    return (Number(rangeMatch[1]) + Number(rangeMatch[2])) / 2;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function mapHeaderToField(header: string): keyof SizeMeasurements | 'size' | null {
  const h = header.toLowerCase().trim();
  if (/size|talla|grade|code/.test(h)) return 'size';
  if (/shoulder|hombro|yoke/.test(h)) return 'shoulderCm';
  if (/chest|bust|pecho|busto|pit/.test(h)) return 'chestCm';
  if (/waist|cintura/.test(h)) return 'waistCm';
  if (/hip|seat|cadera/.test(h)) return 'hipCm';
  if (/sleeve|manga|arm/.test(h)) return 'sleeveCm';
  if (/length|largo|inseam|outseam|hem/.test(h)) return 'lengthCm';
  return null;
}

export function parseRawSizeRows(rawText: string): {
  format: 'json' | 'markdown' | 'csv';
  headerIndicatesInches: boolean;
  rows: Map<SizeCode, PartialMeasure>;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Size chart input is empty. Provide CSV, Markdown table, or JSON.');
  }

  const rows = new Map<SizeCode, PartialMeasure>();
  const isJsonLike = trimmed.startsWith('{') || trimmed.startsWith('[');
  const firstLine = trimmed.split('\n')[0] || '';
  const headerIndicatesInches = isJsonLike
    ? /\b(inch|inches)\b/i.test(trimmed)
    : /\(\s*(in|inch|inches|")\s*\)|\b(inch|inches)\b/i.test(firstLine);

  if (isJsonLike) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Malformed JSON size chart. Check quotes and brackets.');
    }

    const extractObj = (obj: Record<string, unknown>, explicitSize?: string) => {
      const szRaw = explicitSize ?? String(obj.size ?? obj.Size ?? obj.talla ?? obj.code ?? '');
      const sz = normalizeSizeLabel(szRaw);
      if (!sz) return;
      const m: PartialMeasure = {};
      for (const [k, v] of Object.entries(obj)) {
        const field = mapHeaderToField(k);
        if (field && field !== 'size') {
          const num = parseNumeric(v);
          if (num !== null && num > 0) m[field] = num;
        }
      }
      if (Object.keys(m).length > 0) rows.set(sz, m);
    };

    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === 'object') extractObj(item as Record<string, unknown>);
      }
    } else if (parsed && typeof parsed === 'object') {
      const rec = parsed as Record<string, unknown>;
      const nested = (rec.grading ?? rec.sizes) as Record<string, unknown> | undefined;
      const target = nested && typeof nested === 'object' ? nested : rec;
      for (const [k, v] of Object.entries(target)) {
        if (v && typeof v === 'object') extractObj(v as Record<string, unknown>, k);
      }
    }

    if (rows.size === 0) throw new Error('No valid size rows found in JSON tech-pack.');
    return { format: 'json', headerIndicatesInches, rows };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const isMarkdown = lines[0].includes('|');
  const splitLine = (line: string): string[] => {
    if (isMarkdown) {
      return line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
    }
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    return line.split(sep).map((c) => c.trim().replace(/^["']|["']$/g, ''));
  };

  const colMap = splitLine(lines[0]).map((h) => mapHeaderToField(h));
  const sizeColIdx = colMap.indexOf('size');
  if (sizeColIdx === -1) {
    throw new Error(
      'Header row must include a "Size" (or "Talla") column alongside measurements (e.g., Size, Shoulder, Chest, Waist, Hip, Sleeve, Length).',
    );
  }

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (isMarkdown && /^[\s|:-]+$/.test(line)) continue;
    const cells = splitLine(line);
    const sz = normalizeSizeLabel(cells[sizeColIdx] || '');
    if (!sz) continue;

    const m: PartialMeasure = {};
    for (let c = 0; c < colMap.length; c++) {
      const field = colMap[c];
      if (!field || field === 'size') continue;
      const num = parseNumeric(cells[c]);
      if (num !== null && num > 0) m[field] = num;
    }
    if (Object.keys(m).length > 0) rows.set(sz, m);
  }

  if (rows.size === 0) {
    throw new Error('Could not parse any valid size rows (recognized sizes: XXS–4XL, EU 32–48, US 0–18).');
  }

  return { format: isMarkdown ? 'markdown' : 'csv', headerIndicatesInches, rows };
}
