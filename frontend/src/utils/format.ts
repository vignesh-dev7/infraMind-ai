const percentFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatPercent(value: number | null | undefined): string {
  return value == null ? '—' : `${percentFormat.format(value)}%`;
}

/** CPU in millicores → "250m" or "1.5 cores". */
export function formatCpu(millicores: number | null | undefined): string {
  if (millicores == null) return '—';
  if (millicores < 1000) return `${Math.round(millicores)}m`;
  const cores = millicores / 1000;
  return `${decimalFormat.format(cores)} ${cores === 1 ? 'core' : 'cores'}`;
}

/** Memory in MiB → "512 Mi" or "1.5 Gi". */
export function formatMemory(mebibytes: number | null | undefined): string {
  if (mebibytes == null) return '—';
  return mebibytes < 1024
    ? `${Math.round(mebibytes)} Mi`
    : `${decimalFormat.format(mebibytes / 1024)} Gi`;
}

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });

export function formatRelativeTime(date: Date | string, now: Date = new Date()): string {
  const target = typeof date === 'string' ? new Date(date) : date;
  const seconds = Math.round((target.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relativeFormat.format(seconds, 'second');
  if (abs < 3600) return relativeFormat.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relativeFormat.format(Math.round(seconds / 3600), 'hour');
  return relativeFormat.format(Math.round(seconds / 86400), 'day');
}

/** Short axis tick labels in a single unit: CPU in cores, memory in GiB. */
export function formatCpuAxis(millicores: number): string {
  return decimalFormat.format(millicores / 1000);
}

export function formatMemoryAxis(mebibytes: number): string {
  return decimalFormat.format(mebibytes / 1024);
}
