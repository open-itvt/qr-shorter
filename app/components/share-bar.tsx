export default function ShareBar({ label, percentage }: { label: string; percentage: number }) {
  return (
    <li className="text-sm">
      <div className="flex justify-between gap-3">
        <span>{label}</span>
        <span className="font-semibold tabular-nums">{percentage}%</span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-track">
        <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
      </div>
    </li>
  );
}
