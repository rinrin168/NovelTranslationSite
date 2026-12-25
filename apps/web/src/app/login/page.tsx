import { BookOpen } from "lucide-react";
import { Backdrop } from "@/components/backdrop";
import { PageMotion } from "@/components/page-motion";
import { Spine } from "@/components/spine";
import { SignInForm } from "./sign-in-form";

// Invented titles: this page is public, so it shows none of your novels.
const SAMPLE_SPINES = [
  { id: "a1", title: "雨夜归舟" },
  { id: "b22", title: "青灯照剑" },
  { id: "c3", title: "第九座药园" },
  { id: "d4", title: "长街无雪" },
  { id: "e55", title: "山月记" },
  { id: "f6", title: "春水煎茶" },
];

export default async function LoginPage(props: PageProps<"/login">) {
  const { expired } = await props.searchParams;
  return (
    <>
      <Backdrop />
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <BookOpen className="icon" aria-hidden />
            My Novels
          </span>
        </div>
      </header>
      <PageMotion>
        <main className="page page-signin">
          <div className="signin arrive">
            <div className="signin-cover">
              <div className="signin-arch">
                <h2>The reading room</h2>
                <p>Stories from far away, kept on your own shelf.</p>
              </div>
              <div className="signin-shelf" aria-hidden="true">
                {SAMPLE_SPINES.map((s) => (
                  <Spine key={s.id} id={s.id} title={s.title} size="small" />
                ))}
              </div>
            </div>
            <div className="signin-card">
              <p className="kicker">Reader&rsquo;s card</p>
              <h1>Sign in to My Novels</h1>
              <p className="muted">Your private place to read translated novels.</p>
              <SignInForm expired={Boolean(expired)} />
            </div>
          </div>
        </main>
      </PageMotion>
    </>
  );
}
