import { isAutomated } from "@/lib/automated-visits";

export const DEVICE_GROUPS = {
  desktop: ["macos", "windows", "linux", "desktop-other"],
  mobile: ["android", "ios", "mobile-other"],
} as const;

export type DeviceGroup = keyof typeof DEVICE_GROUPS;
export type Device = (typeof DEVICE_GROUPS)[DeviceGroup][number];
export type DeviceCounts = Record<Device, number>;

export const DEVICES: readonly Device[] = [...DEVICE_GROUPS.desktop, ...DEVICE_GROUPS.mobile];

/**
 * Reduces a user agent to its operating system, or null when no visitor's device is recognized.
 * iPads in their default desktop mode send the same user agent as a Mac.
 */
export function detectDevice(userAgent: string | null): Device | null {
  if (!userAgent || isAutomated(userAgent)) return null;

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
