import { DelayedSkeleton } from "@/components/states";

export default function Loading() {
  return (
    <main className="page">
      <DelayedSkeleton withSpine lines={4} />
    </main>
  );
}
