import { Backdrop } from "@/components/backdrop";
import { Spine } from "@/components/spine";
import { SignInForm } from "./sign-in-form";

// Invented titles: this page is public, so it shows none of your novels.
const SAMPLE_SPINES = [
  { id: "a1", title: "雨夜归舟" },
  { id: "b22", title: "青灯照剑" },
  { id: "c3", title: "第九座药园" },
  { id: "d4", title: "长街无雪" },
];

export default async function LoginPage(props: PageProps<"/login">) {
  const { expired } = await props.searchParams;
  return (
    <>
      <Backdrop />
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">My Novels</span>
        </div>
      </header>
      <main className="page page-signin">
        <div className="signin-card">
          <div className="spine-row">
            {SAMPLE_SPINES.map((s) => (
              <Spine key={s.id} id={s.id} title={s.title} size="small" />
            ))}
          </div>
          <h1>Sign in to My Novels</h1>
          <p className="muted">Your private place to read translated novels.</p>
          <SignInForm expired={Boolean(expired)} />
        </div>
      </main>
    </>
  );
}
