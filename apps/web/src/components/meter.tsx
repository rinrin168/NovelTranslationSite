/** A thin bar showing how far through a novel you are. */
export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <span className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <span style={{ width: `${percent}%` }} />
    </span>
  );
}
