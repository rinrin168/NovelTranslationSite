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
    <main className="page page-signin">
      <div className="spine-row">
        {SAMPLE_SPINES.map((s) => (
          <Spine key={s.id} id={s.id} title={s.title} size="small" />
        ))}
      </div>
      <h1>Sign in to My Novels</h1>
      <SignInForm expired={Boolean(expired)} />
    </main>
  );
}
