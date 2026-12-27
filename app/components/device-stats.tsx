import { DEVICE_GROUPS, toPercentages, type Device, type DeviceCounts, type DeviceGroup } from "@/lib/devices";
import { getDictionary, plural, type Lang } from "@/lib/i18n";

const GROUPS = Object.keys(DEVICE_GROUPS) as DeviceGroup[];

export default function DeviceStats({ counts, lang }: { counts: DeviceCounts; lang: Lang }) {
  const t = getDictionary(lang).devices;
  const names: Record<Device, string> = {
    macos: "macOS",
    windows: "Windows",
    linux: "Linux",
    "desktop-other": t.other,
    android: "Android",
    ios: "iOS",
    "mobile-other": t.other,
  };

  const groups = GROUPS.map((group) => {
    const devices: readonly Device[] = DEVICE_GROUPS[group];
    const visits = devices.map((device) => counts[device]);
    const percentages = toPercentages(visits);
    return {
      group,
      total: visits.reduce((sum, count) => sum + count, 0),
      rows: devices
        .map((device, index) => ({ device, visits: visits[index], percentage: percentages[index] }))
        .filter(({ device, visits }) => visits > 0 || !device.endsWith("-other")),
    };
  }).filter(({ total }) => total > 0);

  return (
    <section className="card flex flex-col gap-5 p-5">
      <h2 className="text-lg font-extrabold">{t.title}</h2>
      {groups.length === 0 ? <p className="text-sm leading-relaxed text-muted">{t.empty}</p> : null}
      {groups.map(({ group, total, rows }) => (
        <div key={group}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-[0.9375rem] font-bold">{t[group]}</h3>
            <p className="text-[0.8125rem] text-muted">{plural(lang, total, t.visits)}</p>
          </div>
          <ul className="mt-2.5 flex flex-col gap-3">
            {rows.map(({ device, percentage }) => (
              <li key={device} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span>{names[device]}</span>
                  <span className="font-semibold tabular-nums">{percentage}%</span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-track">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
