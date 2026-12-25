import Link from "next/link";
import { BookOpen, ClipboardPaste, Languages } from "lucide-react";
import { CardFan } from "@/components/card-fan";
import { Backdrop } from "@/components/backdrop";
import { BottomBar, TopBar } from "@/components/nav";
import { PageMotion } from "@/components/page-motion";
import { StarField } from "@/components/star-field";
import { requireOwner } from "@/lib/auth";

const STEPS = [
  { Icon: ClipboardPaste, title: "Paste a chapter", text: "Add your novel, then paste a chapter in Chinese." },
  { Icon: Languages, title: "Watch it translate", text: "The English appears part by part, and names stay the same." },
  { Icon: BookOpen, title: "Read comfortably", text: "Paper, sepia or dark, with the Chinese underneath if you like." },
];

// Descriptions are our own words, not the publishers' blurbs.
const FEATURED = [
  {
    title: "Kaleidoscope of Death",
    chinese: "死亡万花筒",
    src: "/landing/kaleidoscope.jpg",
    facts: "Xi Zixu · Horror, mystery, supernatural · 139 chapters and 8 extras",
    text: [
      "Lin Qiushi’s first warning is small: his own cat will not let him near. Soon everything around him feels slightly wrong, until he opens a door and finds an endless corridor with twelve iron gates at each end.",
      "Behind the doors are deadly worlds to survive, and a companion, Ruan Nanzhu, who is as shameless as he is capable.",
    ],
  },
  {
    title: "Welcome to the Nightmare Game",
    chinese: "欢迎来到噩梦游戏",
    src: "/landing/nightmare-game.webp",
    facts: "薄暮冰轮 · Survival game, mystery",
    text: [
      "Qi Leren has just reached the bad ending of a horror game when his laptop dies. A bus crash later, he wakes in a hospital transfusion hall with nobody else in sight.",
      "The silence is far too familiar. It looks very much like the game has started again, and this time he is inside it.",
    ],
  },
];

/** Landing page, at /. Main action: Continue to the library. */
export default async function LandingPage() {
  await requireOwner();
  return (
    <>
      <Backdrop />
      <StarField />
      <TopBar />
      <PageMotion>
      <main className="page landing">
        <div className="hero">
          <CardFan />
          <div className="hero-text">
            <h1>The Art of Reading Far Away</h1>
            <p className="landing-lead">
              Chinese web novels in natural English, on your own private shelf. Add a novel, translate it chapter by
              chapter, and pick up where you left off.
            </p>
            <div className="row">
              <Link href="/library" className="btn btn-primary" transitionTypes={["enter"]}>
                Continue
              </Link>
              <a href="#how" className="btn btn-secondary">
                How it works
              </a>
            </div>
          </div>
        </div>
        <ul className="landing-steps" id="how">
          {STEPS.map(({ Icon, title, text }) => (
            <li key={title} className="card">
              <Icon className="icon" aria-hidden />
              <h2>{title}</h2>
              <p className="muted">{text}</p>
            </li>
          ))}
        </ul>
        <section className="featured" aria-labelledby="featured-heading">
          <h2 id="featured-heading">Stories to start with</h2>
          {FEATURED.map((novel) => (
            <article key={novel.title} className="feature">
              {/* Sized for this spot already, so next/image adds nothing. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="feature-cover" src={novel.src} alt={`Cover of ${novel.title}`} loading="lazy" />
              <div className="feature-text">
                <h3>{novel.title}</h3>
                <p className="feature-zh" lang="zh">
                  {novel.chinese}
                </p>
                <p className="feature-facts">{novel.facts}</p>
                {novel.text.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </section>
      </main>
      </PageMotion>
      <BottomBar />
    </>
  );
}
