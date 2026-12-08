import { DelayedSkeleton } from "@/components/states";

export default function Loading() {
  return (
    <div className="reader">
      <div className="reader-bar" />
      <div className="chapter">
        <DelayedSkeleton lines={6} />
      </div>
    </div>
  );
}
