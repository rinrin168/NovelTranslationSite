import { Backdrop } from "@/components/backdrop";
import { BottomBar, TopBar } from "@/components/nav";
import { requireOwner } from "@/lib/auth";

// Every page here is private and reads the database, so render it for each request, never at build time.
export const dynamic = "force-dynamic";

/** The wide and narrow frames: top bar, and a bottom bar on phones. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return (
    <>
      <Backdrop />
      <TopBar />
      {children}
      <BottomBar />
    </>
  );
}
