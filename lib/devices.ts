export const DEVICE_GROUPS = {
  desktop: ["macos", "windows", "linux", "desktop-other"],
  mobile: ["android", "ios", "mobile-other"],
} as const;

export type DeviceGroup = keyof typeof DEVICE_GROUPS;
export type Device = (typeof DEVICE_GROUPS)[DeviceGroup][number];
export type DeviceCounts = Record<Device, number>;

export const DEVICES: readonly Device[] = [...DEVICE_GROUPS.desktop, ...DEVICE_GROUPS.mobile];

// Link previews and crawlers often imitate a phone or a computer. CUBOT is a phone brand.
const AUTOMATED = /(?<!cu)bot\b|crawler|spider|facebookexternalhit|whatsapp\/|preview|headless/i;

/**
 * Reduces a user agent to its operating system, or null when no visitor's device is recognized.
 * iPads in their default desktop mode send the same user agent as a Mac.
 */
export function detectDevice(userAgent: string | null): Device | null {
  if (!userAgent || AUTOMATED.test(userAgent)) return null;

  if (/windows phone/i.test(userAgent)) return "mobile-other";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  if (/android/i.test(userAgent)) return "android";
  if (/windows nt/i.test(userAgent)) return "windows";
  if (/macintosh/i.test(userAgent)) return "macos";
  if (/mobile|tablet|kaios|harmonyos/i.test(userAgent)) return "mobile-other";
  if (/cros|bsd/i.test(userAgent)) return "desktop-other";
  if (/linux|x11/i.test(userAgent)) return "linux";
  return null;
}

export function toDeviceCounts(source: Partial<Record<Device, unknown>>): DeviceCounts {
  return Object.fromEntries(DEVICES.map((device) => [device, Number(source[device] ?? 0)])) as DeviceCounts;
}

/** Whole percentages that always add up to 100 (largest remainder method). */
export function toPercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);

  const exact = counts.map((count) => (count * 100) / total);
  const percentages = exact.map(Math.floor);
  const missing = 100 - percentages.reduce((sum, value) => sum + value, 0);
  exact
    .map((value, index) => ({ index, remainder: value - percentages[index] }))
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, missing)
    .forEach(({ index }) => (percentages[index] += 1));
  return percentages;
}
