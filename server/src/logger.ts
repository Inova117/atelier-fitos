export type LogLevel = 'info' | 'warn' | 'error';

export function logJson(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
  if (process.env.VITEST === 'true' && level === 'info') {
    return;
  }
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: 'atelier-fitos',
    event,
    ...(meta ?? {}),
  };
  const line = `${JSON.stringify(entry)}\n`;
  if (level === 'error') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}
