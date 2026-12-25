import Link from "next/link";
import { recentFailures } from "@nt/db";
import { LocalTime } from "@/components/states";
import { StatusLabel } from "@/components/status-label";
import { db, usageToday } from "@/lib/server";
import { signOut } from "../../login/actions";
import { ReadingSettings } from "./reading-settings";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

/** Settings, at /settings. No main button, because changes save at once. */
export default async function SettingsPage() {
  const [usage, failures] = await Promise.all([usageToday(), recentFailures(db())]);
  const rows = [
    { label: "Standard", ...usage.standard },
    { label: "High quality", ...usage.high },
  ];
  return (
    <PageMotion>
    <main className="page page-narrow page-settings">
      <PageTitle kicker="House rules" title="Settings" />

      <section aria-labelledby="reading">
        <h2 id="reading">Reading</h2>
        <ReadingSettings />
      </section>

      <section className="section" aria-labelledby="today">
        <h2 id="today">Translation today</h2>
        <div className="stack">
          {rows.map((r) => (
            <div key={r.label} className="field">
              <p>
                <span className="label">{r.label}:</span> {r.used} of {r.limit} requests used
              </p>
              <div
                className="progress"
                role="progressbar"
                aria-label={`${r.label} requests used`}
                aria-valuemin={0}
                aria-valuemax={r.limit}
                aria-valuenow={r.used}
              >
                <i style={{ width: `${Math.min(100, (r.used / Math.max(1, r.limit)) * 100)}%` }} />
              </div>
            </div>
          ))}
          <p className="hint">
            Free requests reset at <LocalTime iso={usage.resetAt} /> your time. A 3,000-character chapter takes about
            two requests.
          </p>
        </div>
      </section>

      {failures.length > 0 && (
        <section className="section" aria-labelledby="failures">
          <h2 id="failures">Recent failures</h2>
          <ul className="list">
            {failures.map((f) => (
              <li key={f.translationId}>
                <Link href={`/read/${f.chapterId}`} className="list-row">
                  <span className="list-main">
                    {f.novelTitle}, chapter {Number(f.position)}
                    <span className="hint block">
                      {f.errorCode === "too_long" ? "Over 30,000 characters" : "Gemini didn’t answer"}
                    </span>
                  </span>
                  <StatusLabel status="failed" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <form action={signOut}>
          <button type="submit" className="btn btn-secondary">
            Sign out
          </button>
        </form>
      </section>
    </main>
    </PageMotion>
  );
}
