# Blueprint

# Novel Translator: UI Blueprint

Dec 8, 2026 · @snow

## The design in short

The site is a quiet shelf of books with a comfortable page to read on. One thing stands out: each novel is a coloured block with its Chinese title running down it, like a book spine. Everything else stays calm.

![](docs/images/blueprint/image1.png)

Seven rules apply to every page, including ones not designed yet:

- **Reading comes first.** The fastest action on any page is getting back to the story.
- **Reuse before adding.** Build pages from the parts listed here. Add a part only when nothing fits, and add it to this document first.
- **No loose values.** Colours, sizes and fonts come from the shared style file, never typed into a page.
- **One filled button per page.** It marks the main action. Everything else is outlined or plain.
- **Colour has one meaning.** Green is for actions and work in progress, amber means you need to do something, and red means failed or deleting.
- **Phone first.** Design at 390 px wide, then let it grow.
- **Plain words.** A button says exactly what it does, and the message after it uses the same words.

"My Novels" is a placeholder name, and the novels and passages in the pictures are invented.

## Colour

Use the name, never the code, so every page works in all three themes.

![](docs/images/blueprint/image2.png)

| Name | Light | Sepia | Dark | Use it for |
| --- | --- | --- | --- | --- |
| bg | #f1f5f3 | #ece2cb | #15211e | Page background |
| surface | #ffffff | #f6eedb | #1e2d29 | Lists, inputs, top bar, reading page |
| sunken | #e4ebe8 | #dfd3b8 | #0f1917 | Tracks, unavailable buttons, loading bars |
| ink | #17231f | #33291a | #dbe5e1 | Main text |
| muted | #51615b | #63543c | #9db0a9 | Secondary text, hints, Chinese under English |
| line | #cbd6d1 | #cfc09f | #33463f | Dividers |
| line-strong | #768781 | #806e4c | #71867e | Borders of inputs and outlined buttons |
| accent | #0f6657 | #1d5d4f | #7fcab7 | Main button, links, current item, progress |
| accent-hover | #0a5045 | #13483d | #a0dccc | Main button under the pointer |
| accent-soft | #d5e9e3 | #cfdac0 | #24463e | Hover background, information notice |
| on-accent | #ffffff | #ffffff | #0c2620 | Text on accent |
| warn | #7d5100 | #744800 | #ebbf6b | You need to do something |
| warn-soft | #f8e8c4 | #f0d79b | #43361a | Warning notice background |
| danger | #a62b2b | #962626 | #f2a09a | Failed, or deleting |
| danger-soft | #f8dedb | #f0cdbb | #4c2827 | Error notice background |

### Spine colours

These six belong to novels only and stay the same in every theme. The site picks one from the novel's ID, so a novel never changes colour. Do not use them for buttons, statuses or backgrounds.

| Celadon | Indigo | Plum | Iron | Moss | Slate |
| --- | --- | --- | --- | --- | --- |
| #2f6f62 | #34507e | #74405f | #7a4a2b | #56682f | #4b5a66 |

### Themes

The theme applies to the whole site, not only the reader. Set data-theme on the html element to light, sepia or dark. On a first visit, follow the device's light or dark setting, then remember the choice.

![](docs/images/blueprint/image3.png)

## Type, spacing and shape

Three free Google fonts each have one job.

| Font | Job |
| --- | --- |
| Hanken Grotesk | The interface: menus, buttons, headings, forms |
| Literata | Story text in English, including excerpts |
| Noto Serif SC | All Chinese text, marked with lang="zh" |

| Size name | Size | Weight | Use |
| --- | --- | --- | --- |
| display | 36 px, 28 px on phones | 650 | Novel title at the top of Library and novel pages |
| title | 28 px | 650 | Every other page title |
| lead | 20 px | 650 | Section headings |
| body | 16 px | 400, or 600 for labels and buttons | Everything else |
| small | 14 px | 400, or 600 for statuses | Hints, counts, statuses; never smaller |
| Reader | 19 px, adjustable 15–27 px | 400 | Story text, line height 1.75, up to 34 em wide |

Write headings and buttons in sentence case. Align text left. Avoid all capitals and centred paragraphs.

### Spacing

Use only these gaps: 4, 8, 12, 16, 24, 32, 48 and 64 px.

| Between | Gap |
| --- | --- |
| Icon and its words, label and its input | 8 px |
| Buttons side by side | 12 px |
| Fields in a form | 24 px |
| Page title and content | 32 px |
| Sections | 48 px |

### Corners, borders and shadows

| Part | Corner | Border or shadow |
| --- | --- | --- |
| Spine | 2 px | None |
| Button, input, list, notice | 6 px | 1 px border, except filled buttons and notices |
| Dialog, pop-up, bottom sheet | 12 px | 1 px border and the one shared shadow |

Only things that float above the page have a shadow. Do not wrap page sections in cards.

### Icons and motion

Use Lucide icons at 20 px, or 16 px beside small text, with a 1.75 line. An icon without words needs a label for screen readers. Do not use emoji as icons.

Movement only answers an action or shows work in progress. A switch slides in 120 ms, and the translating icon turns. Nothing fades or slides in as a page loads.

## Page frame

Every page uses one of four frames. Choose a frame before designing anything inside it.

| Frame | Width | Navigation | Used by |
| --- | --- | --- | --- |
| Wide | 960 px | Top bar; bottom bar on phones | Library, novel, glossary |
| Narrow | 560 px | Top bar; bottom bar on phones | Add, settings, any form |
| Reader | 34 em of story text | Reader bar only | Reader |
| Sign-in | 392 px | None | Sign in |

- **Top bar:** site name on the left, then Library, Search, Import, Saved, Words, Settings and an outlined Add chapter button. It is 60 px high.
- **Bottom bar, under 640 px wide:** Library, Add and Settings, each with an icon and a word. The top bar then shows the name, Search and Import.
- **Reader bar:** back to the novel, novel title, show the Chinese, reading settings, more.
- **Side margins:** 24 px, or 16 px on phones.

The only layout change is at 640 px. A fourth main menu item needs a good reason, because the phone bar is meant for three.

## Components

These are the only building blocks. The class names match the style file.

![](docs/images/blueprint/image4.png)

### Buttons

| Kind | Class | When |
| --- | --- | --- |
| Main | btn btn-primary | The page's one main action |
| Outlined | btn btn-secondary | Other actions |
| Plain | btn btn-quiet | Cancel, close, minor actions |
| Delete | btn btn-danger | Deleting, always followed by a confirmation |
| Icon | btn btn-icon | Reader bar and tight rows only |

All buttons are at least 44 px high. While an action runs, the button becomes unavailable and its words change, such as "Saving".

### Forms

| Part | Class | When |
| --- | --- | --- |
| Field | field with input | Label above, hint or error below |
| Choice of 2–3 | segmented | Text or Link, Standard or High, theme |
| Choice of 4 or more | select with input | Choosing a novel |
| On or off | switch in a setting row | Takes effect at once, with no Save button |

Show an error under its field after the person leaves it or submits. Keep what they typed. Do not use a placeholder in place of a label.

### Spine

| Size | Class | Where |
| --- | --- | --- |
| 152 × 228 px | spine spine-large | Continue reading, at the top of Library |
| 112 × 168 px | spine | Shelf and novel page |
| 44 × 66 px | spine spine-small | Sign-in page, search results, small lists |

It always shows the Chinese title, and the English title always appears as text beside or below it. Titles over 10 characters use spine-long, which makes the letters smaller. Do not use cover images, so the shelf stays consistent.

### Status

One component turns a chapter's status into words. A finished chapter shows no label.

| Status in the database | Words | Colour and icon |
| --- | --- | --- |
| queued | Waiting, or Continues at 15:00 | muted, clock |
| fetching | Getting the chapter | accent, turning circle |
| translating, checking | Translating 3 of 5 | accent, turning circle |
| needs_text | Needs text | warn, clipboard |
| failed | Failed | danger, triangle |
| done | None | None |

### Lists, tables and messages

| Part | Class | When |
| --- | --- | --- |
| List | list with list-row | Items you open, such as chapters |
| Table | data-table | Items you compare or edit, such as glossary terms |
| Tabs | tabs | Parts of one novel, each with its own address |
| Progress bar | progress | A known amount, such as requests used today |
| Notice | notice, notice-warn, notice-danger | A message that stays until it is dealt with |
| Toast | toast | Confirms an action for 5 seconds, with Undo where possible |
| Dialog | panel | Confirming a deletion, or a form of up to three fields |
| Pop-up | panel popover | Details of a name in the reader |
| Bottom sheet | panel sheet | Reading settings; a dialog on larger screens |

A form with more than three fields gets its own page. Never open a dialog from another dialog.

## Pages

Each page lists its content from top to bottom, and its one main action.

### Library, at /

Main action: Continue reading.

![](docs/images/blueprint/image5.png)

- The last novel you read: large spine, title, chapter, the line where you stopped, and the button. Phones leave out the line.
- Your novels: a shelf of spines with title and progress, most recently read first. There are five or so across, and three on a phone.
- A search box above the shelf, only once there are more than 12 novels.

### Novel, at /novels/[id]

Main action: Continue chapter 48, or Start reading.

![](docs/images/blueprint/image6.png)

- Spine, English title, Chinese title and the button.
- Tabs: Chapters, Glossary, Details.
- Chapters: number, title, and a status if it is not finished. The chapter you are on has a green edge. Open the list at that chapter.
- Details: titles, style notes for the translator, link to the original, and Delete novel at the bottom.

### Reader, at /read/[chapterId]

Main action: Next.

![](docs/images/blueprint/image7.png)

- Reader bar. It hides as you scroll down and returns as you scroll up.
- Chapter number and title, then the story.
- With the Chinese switched on, each original paragraph sits under its English one, smaller and in muted.
- Tapping a glossary name opens a pop-up with the Chinese, type, gender and Edit name.
- Previous and Next at the end. Nothing else follows the story.

The More menu holds Edit paragraph, Translate again, Open original and Chapter list. Three dots also sit on each book on the shelf, on the novel page and on each chapter row, with Delete, which always asks first. Reading settings hold theme, text size, line spacing, show the Chinese and underline names.

### Add a chapter, at /add

Main action: Translate chapter.

![](docs/images/blueprint/image8.png)

- Novel: choose one or create a new one. It is already chosen when you come from a novel page.
- Text or Link. Text comes first, since it works for every site.
- The text box or link field.
- Quality, with the requests left today.
- Afterwards, go straight to the reader, where the story appears part by part.

### Glossary, at /novels/[id]/glossary

Main action: still Continue, at the top of the novel. Add term and Import are outlined.

![](docs/images/blueprint/image9.png)

- Search, Import and Add term.
- Original, English, type and whether you have checked it. Terms to check come first.
- On phones, each row becomes two lines.

### Settings, at /settings

No main button, because changes save at once.

- Reading: theme, show the Chinese, underline names.
- Translation today: requests used and when they reset.
- Recent failures, if there are any, then Sign out.

### Sign in, at /login

Main action: Email me a sign-in link.

A row of small spines, the title, an email field and the button. After sending, replace the form with "Check your email for the link." Use invented titles for these spines, because this page is public.

## Loading, empty and error states

A page is not finished until all of these are designed.

![](docs/images/blueprint/image10.png)

| State | What to show |
| --- | --- |
| Loading | Nothing for 300 ms, then grey bars shaped like the content. No full-page spinner |
| Translating | Finished paragraphs, then grey bars, then "Translating 3 of 5" |
| Empty | A title that says what to do, one sentence, and one button |
| Nothing found | "No terms match ‘lantern’." and a Clear search button |
| Error in part of a page | A red notice in that place, with a button that fixes it |
| Whole page failed | What happened, Try again, and a link to Library |
| Offline | An amber notice; keep showing what is already loaded |

### Words to use

| Situation | Write |
| --- | --- |
| Empty library | "Add your first novel" |
| Page cannot be read | "We couldn’t read this page. Paste the chapter text to continue." |
| Daily limit reached | "Today’s free translations are used up. This chapter continues at 15:00." |
| Translation failed | "Gemini didn’t answer. Finished parts are saved." with Try again |
| Computer is off | "Your computer isn’t translating right now. Start the worker to continue." |
| Before deleting | "Delete this novel? All 212 chapters and the glossary will be deleted. This can’t be undone." |

- Say what happened, then what to do next. Do not apologise or blame.
- Keep one name for each thing: novel, chapter, glossary, term, Chinese text, translation.
- Use the same verb throughout: Delete novel, then "Novel deleted".
- Never show an error code alone, or words such as job, queue or token.

## Accessibility

The text and background pairs in the style file were measured in all three themes. The lowest is 4.56 to 1, above the usual minimum of 4.5. If you change a colour, measure it again.

- Everything you can tap is at least 44 px high. Choices inside a segmented control are 38 px, inside a 44 px track.
- Everything works with the keyboard, and a 3 px green outline shows where you are.
- A status always has words, never colour alone.
- Chinese text carries lang="zh", so it gets the right font and pronunciation.
- Dialogs keep the keyboard inside, close with Escape, and return to the button that opened them.
- New translated parts are announced politely, without moving the reading position.
- Pages still work at 320 px wide and with text enlarged to 200%.
- In the reader, the left and right arrow keys open the previous and next chapters.

## Adding a new page

Follow these steps in order, so the new page looks as if it was always there.

- Write one sentence saying what the page is for, and name its one main action.
- Choose a frame: wide, narrow or reader.
- List the content from top to bottom, with the most useful thing first.
- Match each item to a component above.
- Write the loading, empty and error states.
- Build it at 390 px, then check 320 px, 960 px and all three themes.
- Add the page to the Pages section here, in the same format.

### When nothing fits

Try combining two existing components first. If that fails, add the new component to this document and to the style file before using it. Give it a name, when to use it, and its states. Use only existing colours, sizes and gaps.

### Checklist for every page

- ☐ One filled button at most
- ☐ No colour codes, font names or pixel font sizes in the page's own code
- ☐ Only gaps from the spacing list
- ☐ Statuses come from the status component
- ☐ Novels appear as spines, with the English title as text
- ☐ Loading, empty and error states exist
- ☐ Works with the keyboard alone
- ☐ Looks right in light, sepia and dark
- ☐ No sideways scrolling at 320 px
- ☐ Words match the Words to use section

### Prompt for an AI coding tool

Export this document as Markdown and save it in your project's main folder as DESIGN.md. Copy the files from Style code first. Then start each new page with this:

```
Read DESIGN.md before writing any code, and follow it exactly.
Build this page: [name, address and what it is for].
Main action: [one action].

- Use the frame and components in DESIGN.md. Do not invent new styles.
- Use the classes in app.css. Use Tailwind only for layout.
- Do not write colour codes, font names or font sizes in the page.
- Include the loading, empty and error states.
- If a component is missing, stop and describe it to me before adding it.
- When finished, go through the checklist in DESIGN.md and report each item.
```

# Style code

Copy these five files into apps/web. They built without errors in a new Next.js 16 project with Tailwind 4. The exception is the font setup, which needs internet access to Google Fonts and has not been run.

Install the icons first with pnpm --filter web add lucide-react.

## Tailwind setup

src/app/globals.css

This removes Tailwind's own colours, so a class such as bg-red-500 does nothing. Use Tailwind only for layout, such as flex and gap-4.

```
@import "tailwindcss";
@import "./app.css";

/* Remove Tailwind's own colours so only the blueprint's can be used. */
@theme {
  --color-*: initial;
}
@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-sunken: var(--sunken);
  --color-ink: var(--ink);
  --color-muted: var(--muted);
  --color-line: var(--line);
  --color-accent: var(--accent);
  --color-warn: var(--warn);
  --color-danger: var(--danger);
}
```

## Fonts

src/app/layout.tsx

```
import { Hanken_Grotesk, Literata, Noto_Serif_SC } from "next/font/google";
import "./globals.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const literata = Literata({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-literata" });
const notoZh = Noto_Serif_SC({ preload: false, variable: "--font-noto-zh" });

export const metadata = { title: "My Novels", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${hanken.variable} ${literata.variable} ${notoZh.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

## Spine

src/components/spine.tsx

```
const GLAZES = ["celadon", "indigo", "plum", "iron", "moss", "slate"];

// The colour comes from the novel's id, so a novel always keeps the same one.
function glazeFor(id: string) {
  let sum = 0;
  for (const char of id) sum = (sum * 31 + char.charCodeAt(0)) % 9973;
  return GLAZES[sum % GLAZES.length];
}

type Props = { id: string; title: string; size?: "small" | "normal" | "large" };

export function Spine({ id, title, size = "normal" }: Props) {
  const classes = ["spine"];
  if (size !== "normal") classes.push(`spine-${size}`);
  if (title.length > 10 && size !== "small") classes.push("spine-long");
  const style = { "--glaze": `var(--glaze-${glazeFor(id)})` } as React.CSSProperties;
  return (
    <div className={classes.join(" ")} style={style} aria-hidden="true">
      <span lang="zh">{title}</span>
    </div>
  );
}
```

## Status label

src/components/status-label.tsx

```
import { ClipboardPaste, Clock, LoaderCircle, TriangleAlert } from "lucide-react";

type Props = { status: string; done?: number; total?: number; resumesAt?: string };

// The only place where a chapter's status becomes words, an icon and a colour.
export function StatusLabel({ status, done = 0, total = 0, resumesAt }: Props) {
  if (status === "done") return null;
  if (status === "needs_text") {
    return <span className="status status-warn"><ClipboardPaste className="icon" aria-hidden />Needs text</span>;
  }
  if (status === "failed") {
    return <span className="status status-danger"><TriangleAlert className="icon" aria-hidden />Failed</span>;
  }
  if (status === "queued") {
    return <span className="status"><Clock className="icon" aria-hidden />{resumesAt ? `Continues at ${resumesAt}` : "Waiting"}</span>;
  }
  const words = status === "fetching" ? "Getting the chapter" : `Translating ${done} of ${total}`;
  return <span className="status status-working"><LoaderCircle className="icon" aria-hidden />{words}</span>;
}
```

## Styles

src/app/app.css

```
/* 1. Tokens: the only place where colours, sizes and fonts are defined. */
:root {
  --bg: #f1f5f3;
  --surface: #ffffff;
  --sunken: #e4ebe8;
  --ink: #17231f;
  --muted: #51615b;
  --line: #cbd6d1;
  --line-strong: #768781;
  --accent: #0f6657;
  --accent-hover: #0a5045;
  --accent-soft: #d5e9e3;
  --on-accent: #ffffff;
  --warn: #7d5100;
  --warn-soft: #f8e8c4;
  --danger: #a62b2b;
  --danger-soft: #f8dedb;

  --glaze-celadon: #2f6f62;
  --glaze-indigo: #34507e;
  --glaze-plum: #74405f;
  --glaze-iron: #7a4a2b;
  --glaze-moss: #56682f;
  --glaze-slate: #4b5a66;

  --font-ui: var(--font-hanken, "Hanken Grotesk"), system-ui, sans-serif;
  --font-read: var(--font-literata, "Literata"), Georgia, serif;
  --font-zh: var(--font-noto-zh, "Noto Serif SC"), "Songti SC", SimSun, serif;

  --text-small: 0.875rem;
  --text-body: 1rem;
  --text-lead: 1.25rem;
  --text-title: 1.75rem;
  --text-display: 2.25rem;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;

  --radius-spine: 2px;
  --radius-control: 6px;
  --radius-panel: 12px;
  --shadow-float: 0 12px 32px rgb(10 40 33 / 0.18);

  --page: 960px;
  --form: 560px;
  --reader-size: 19px;
  --reader-leading: 1.75;
  --reader-width: 34em;
}
[data-theme="sepia"] {
  --bg: #ece2cb;
  --surface: #f6eedb;
  --sunken: #dfd3b8;
  --ink: #33291a;
  --muted: #63543c;
  --line: #cfc09f;
  --line-strong: #806e4c;
  --accent: #1d5d4f;
  --accent-hover: #13483d;
  --accent-soft: #cfdac0;
  --warn: #744800;
  --warn-soft: #f0d79b;
  --danger: #962626;
  --danger-soft: #f0cdbb;
  --shadow-float: 0 12px 32px rgb(60 45 15 / 0.22);
}
[data-theme="dark"] {
  --bg: #15211e;
  --surface: #1e2d29;
  --sunken: #0f1917;
  --ink: #dbe5e1;
  --muted: #9db0a9;
  --line: #33463f;
  --line-strong: #71867e;
  --accent: #7fcab7;
  --accent-hover: #a0dccc;
  --accent-soft: #24463e;
  --on-accent: #0c2620;
  --warn: #ebbf6b;
  --warn-soft: #43361a;
  --danger: #f2a09a;
  --danger-soft: #4c2827;
  --shadow-float: 0 12px 32px rgb(0 0 0 / 0.45);
}

/* 2. Base */
@layer base {
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 400 var(--text-body) / 1.5 var(--font-ui);
  }
  h1, h2, h3, p, ul, ol { margin: 0; padding: 0; }
  ul, ol { list-style: none; }
  h1 { font-size: var(--text-title); line-height: 1.2; font-weight: 650; text-wrap: balance; }
  h2 { font-size: var(--text-lead); line-height: 1.3; font-weight: 650; }
  h3 { font-size: var(--text-body); font-weight: 650; }
  a { color: var(--accent); text-underline-offset: 3px; }
  button, input, select, textarea { font: inherit; color: inherit; }
  :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  [lang="zh"] { font-family: var(--font-zh); }
}

@layer components {
  /* 3. Page frame */
  .topbar { background: var(--surface); border-bottom: 1px solid var(--line); }
  .topbar-inner {
    max-width: var(--page); height: 60px; margin: 0 auto; padding: 0 var(--space-6);
    display: flex; align-items: center; gap: var(--space-6);
  }
  .brand { font-weight: 700; color: var(--ink); text-decoration: none; margin-right: auto; }
  .navlink { color: var(--muted); text-decoration: none; font-weight: 550; padding: var(--space-2) 0; }
  .navlink:hover { color: var(--ink); }
  .navlink[aria-current="page"] { color: var(--ink); box-shadow: inset 0 -2px var(--accent); }
  .page { max-width: var(--page); margin: 0 auto; padding: var(--space-8) var(--space-6) var(--space-16); }
  .page-narrow { max-width: calc(var(--form) + 2 * var(--space-6)); }
  .page-head { display: flex; flex-wrap: wrap; align-items: end; gap: var(--space-4); margin-bottom: var(--space-8); }
  .page-head > :first-child { flex: 1 1 260px; }
  .section { margin-top: var(--space-12); }
  .section > h2 { margin-bottom: var(--space-4); }
  .stack { display: grid; gap: var(--space-6); }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
  .muted { color: var(--muted); }
  .small { font-size: var(--text-small); }
  .bottombar { display: none; }

  /* 4. Buttons */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 44px; padding: 0 var(--space-4); border: 1px solid transparent;
    border-radius: var(--radius-control); background: none; color: var(--ink);
    font-weight: 600; text-decoration: none; white-space: nowrap; cursor: pointer;
  }
  .btn-primary { background: var(--accent); color: var(--on-accent); }
  .btn-primary:hover { background: var(--accent-hover); }
  .btn-secondary { background: var(--surface); border-color: var(--line-strong); }
  .btn-secondary:hover { background: var(--accent-soft); }
  .btn-quiet { color: var(--accent); padding: 0 var(--space-3); }
  .btn-quiet:hover { background: var(--accent-soft); }
  .btn-danger { color: var(--danger); border-color: var(--danger); background: var(--surface); }
  .btn-danger:hover { background: var(--danger-soft); }
  .btn-icon { width: 44px; padding: 0; color: var(--muted); }
  .btn-icon:hover { background: var(--accent-soft); color: var(--ink); }
  .btn:disabled, .btn[aria-disabled="true"] { background: var(--sunken); border-color: transparent; color: var(--muted); cursor: not-allowed; }
  .icon { width: 20px; height: 20px; flex: none; stroke-width: 1.75; }

  /* 5. Forms */
  .field { display: grid; gap: var(--space-2); }
  .field > label, .field > .label { font-weight: 600; }
  .hint { color: var(--muted); font-size: var(--text-small); }
  .input {
    width: 100%; min-height: 44px; padding: var(--space-2) var(--space-3);
    background: var(--surface); border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  }
  textarea.input { min-height: 220px; line-height: 1.7; resize: vertical; }
  .input::placeholder { color: var(--muted); opacity: 1; }
  .input[aria-invalid="true"] { border-color: var(--danger); box-shadow: 0 0 0 1px var(--danger); }
  .field-error { color: var(--danger); font-size: var(--text-small); font-weight: 550; }
  .segmented { display: flex; width: fit-content; max-width: 100%; padding: 3px; background: var(--sunken); border-radius: var(--radius-control); }
  .segmented button { min-height: 38px; padding: 0 var(--space-4); border: 0; border-radius: 4px; background: none; color: var(--muted); font-weight: 600; cursor: pointer; }
  .segmented button[aria-pressed="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 0 0 1px var(--line-strong); }
  .switch { position: relative; width: 48px; height: 28px; flex: none; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--sunken); cursor: pointer; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--line-strong); transition: transform 120ms ease-out; }
  .switch[aria-checked="true"] { background: var(--accent); border-color: var(--accent); }
  .switch[aria-checked="true"]::after { transform: translateX(20px); background: var(--on-accent); }
  .setting { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-4) 0; border-bottom: 1px solid var(--line); }

  /* 6. Spine: the novel's original title, standing like a book on a shelf */
  .spine {
    display: flex; justify-content: center; align-items: start; width: 112px; height: 168px;
    padding: var(--space-4) var(--space-2); overflow: hidden; flex: none;
    border-radius: var(--radius-spine); background: var(--glaze, var(--glaze-slate)); color: #fff;
  }
  .spine span { writing-mode: vertical-rl; max-height: 100%; font: 600 1.375rem / 1.35 var(--font-zh); letter-spacing: 0.06em; }
  .spine-long span { font-size: 1rem; }
  .spine-small { width: 44px; height: 66px; padding: 6px 2px; }
  .spine-small span { font-size: 0.75rem; line-height: 1.25; letter-spacing: 0; }
  .spine-large { width: 152px; height: 228px; padding: var(--space-6) var(--space-3); }
  .spine-large span { font-size: 1.75rem; }

  /* 7. Library */
  .resume { display: flex; gap: var(--space-8); align-items: center; }
  .resume-body { display: grid; flex: 1; gap: var(--space-3); justify-items: start; min-width: 0; }
  .resume-body h1 { font-size: var(--text-display); }
  .resume-body .btn { margin-top: var(--space-2); }
  .excerpt { font-family: var(--font-read); font-size: 1.0625rem; line-height: 1.65; max-width: 34em; }
  .shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(136px, 1fr)); gap: var(--space-8) var(--space-6); }
  .book { display: grid; gap: var(--space-2); align-content: start; color: inherit; text-decoration: none; }
  .book strong { font-weight: 600; line-height: 1.3; }
  .book:hover strong { text-decoration: underline; text-underline-offset: 3px; }

  /* 8. Lists, status and progress */
  .list { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-control); overflow: hidden; }
  .list > li + li { border-top: 1px solid var(--line); }
  .list-row { display: flex; align-items: center; gap: var(--space-4); min-height: 60px; padding: var(--space-3) var(--space-4); color: inherit; text-decoration: none; }
  .list-row:focus-visible { outline-offset: -3px; }
  a.list-row:hover { background: var(--accent-soft); }
  .list-row[aria-current="true"] { box-shadow: inset 3px 0 var(--accent); }
  .list-main { flex: 1; min-width: 0; }
  .number { width: 2.5em; color: var(--muted); font-variant-numeric: tabular-nums; }
  .status { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-small); font-weight: 600; white-space: nowrap; color: var(--muted); }
  .status .icon { width: 16px; height: 16px; }
  .status-working { color: var(--accent); }
  .status-working .icon { animation: turn 1.2s linear infinite; }
  .status-warn { color: var(--warn); }
  .status-danger { color: var(--danger); }
  .progress { width: 100%; height: 6px; overflow: hidden; border-radius: 3px; background: var(--sunken); }
  .progress > i { display: block; height: 100%; background: var(--accent); }
  .tabs { display: flex; gap: var(--space-6); border-bottom: 1px solid var(--line); margin-bottom: var(--space-6); }
  .tabs a { padding: var(--space-3) 0; color: var(--muted); font-weight: 600; text-decoration: none; }
  .tabs a[aria-current="page"] { color: var(--ink); box-shadow: inset 0 -2px var(--accent); }
  .data-table { width: 100%; border-collapse: collapse; background: var(--surface); }
  .data-table th { text-align: left; font-size: var(--text-small); font-weight: 600; color: var(--muted); }
  .data-table th, .data-table td { padding: var(--space-3); border-bottom: 1px solid var(--line); }

  /* 9. Messages and floating parts */
  .notice { display: flex; gap: var(--space-3); padding: var(--space-4); border-radius: var(--radius-control); background: var(--accent-soft); }
  .notice > .icon { margin-top: 2px; }
  .notice-warn { background: var(--warn-soft); }
  .notice-danger { background: var(--danger-soft); }
  .empty { display: grid; justify-items: start; gap: var(--space-4); max-width: 30em; padding: var(--space-12) 0; }
  .panel { padding: var(--space-6); background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-panel); box-shadow: var(--shadow-float); }
  .popover { width: 320px; padding: var(--space-4); }
  .toast { display: inline-flex; align-items: center; gap: var(--space-4); padding: var(--space-3) var(--space-4); border-radius: var(--radius-control); background: var(--ink); color: var(--bg); box-shadow: var(--shadow-float); }
  .toast button { border: 0; background: none; color: inherit; font-weight: 650; text-decoration: underline; cursor: pointer; }
  .skeleton { border-radius: 4px; background: var(--sunken); min-height: 1em; }

  /* 10. Reader */
  .reader { background: var(--surface); min-height: 100vh; }
  .reader-bar { display: flex; align-items: center; gap: var(--space-2); min-height: 60px; padding: 0 var(--space-4); border-bottom: 1px solid var(--line); }
  .reader-bar p { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chapter { max-width: var(--reader-width); margin: 0 auto; padding: var(--space-12) var(--space-6) var(--space-16); font: 400 var(--reader-size) / var(--reader-leading) var(--font-read); }
  .chapter h1 { margin-bottom: 1.25em; font: 600 1.6em / 1.25 var(--font-read); }
  .chapter p + p { margin-top: 1em; }
  .chapter .original { margin-top: 0.35em; color: var(--muted); font: 400 0.84em / 1.8 var(--font-zh); }
  .name { border: 0; padding: 0; background: none; font: inherit; color: inherit; cursor: pointer; text-decoration: underline dotted var(--line-strong) 1px; text-underline-offset: 4px; }
  .btn-icon[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); }
  .name:hover, .name[aria-expanded="true"] { background: var(--accent-soft); }
  .chapter-end { display: flex; justify-content: space-between; gap: var(--space-4); margin-top: var(--space-12); font: 400 var(--text-body) / 1.5 var(--font-ui); }

  /* 11. Phone */
  @media (max-width: 639px) {
    .topbar-inner { height: 56px; padding: 0 var(--space-4); }
    .topbar .navlink, .topbar .btn { display: none; }
    .page { padding: var(--space-6) var(--space-4) 112px; }
    .bottombar { position: fixed; inset: auto 0 0; display: flex; background: var(--surface); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
    .bottombar a { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; min-height: 60px; color: var(--muted); font-size: var(--text-small); font-weight: 600; text-decoration: none; }
    .bottombar a[aria-current="page"] { color: var(--accent); }
    .resume { gap: var(--space-4); align-items: start; }
    .resume-body h1 { font-size: var(--text-title); }
    .resume .spine { width: 104px; height: 156px; padding: var(--space-4) var(--space-2); }
    .resume .spine span { font-size: 1.25rem; }
    .resume .spine-long span { font-size: 0.9375rem; }
    .list-row { flex-wrap: wrap; gap: 0 var(--space-3); }
    .list-main { flex: 1 0 calc(100% - 4em); }
    .list-row .status { margin-left: calc(2.5em * 16 / 14 + var(--space-3)); }
    .resume .excerpt { display: none; }
    .shelf { grid-template-columns: repeat(3, 1fr); gap: var(--space-6) var(--space-4); }
    .shelf .spine { width: 100%; height: auto; aspect-ratio: 2 / 3; }
    .chapter { padding: var(--space-8) 20px var(--space-16); }
    .data-table thead { display: none; }
    .data-table tr { display: grid; grid-template-columns: 1fr 1fr; gap: 2px var(--space-4); padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--line); }
    .data-table td { padding: 2px 0; border: 0; }
    .panel.sheet { position: fixed; inset: auto 0 0; width: auto; border-radius: var(--radius-panel) var(--radius-panel) 0 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::after { transition: none !important; animation: none !important; }
  }
}

@keyframes turn { to { transform: rotate(360deg); } }
```

## Additions made in phase 2

The pages needed a few styles that the file above does not have. They are in `apps/web/src/app/app.css`, so page code still holds no colours or sizes:

- The token `--signin: 392px`, the width of the sign-in form.
- Section 12, with three parts:
  - `.page-signin` and `.spine-row`, for the sign-in page and its row of small spines.
  - `dialog.panel` with `::backdrop`, so the delete confirmation can use the native `<dialog>` element. `margin: auto` keeps it centred despite Tailwind's reset.
  - `dialog.panel .row`, the spacing above the dialog's buttons.

## Changed after phase 2: adding a novel

At the owner's request, a novel and its chapters are added in two steps.

- Outside a novel, the top bar button and the empty library say **Add novel** and open `/novels/new` (English title, Chinese title).
- Inside a novel they say **Add chapter** and open `/add?novel=…`.
- The Add a chapter page no longer creates novels.

The reader also has **Previous** and **Next** at the end of a chapter, brought forward from phase 4. `.chapter-end` wraps on narrow phones.

The reader bar also has **Fix or translate again**, a dialog to edit the Chinese and redo the chapter at either quality (brought forward from phase 4).

A novel can have a cover picture, shown in place of its spine. It is chosen on **Add a novel** or the **Details** tab.

A novel has an optional **Description**, shown on its page. The library has **Novel details** beside Continue reading.

Visual polish (app.css section 13): panels are cards with a soft shadow, spines look like books, and an English title reads across the cover.

The front page `/` is now a landing page with **Continue**. The library moved to `/library`.

Colours follow the owner's palette (#1b2121, #1c434a, #057569, #6dab8c, #bbd7c8); sepia is unchanged. The landing page is split: pictures fanned like cards (`apps/web/public/landing`) beside the introduction.

The landing page cards animate even when the device asks for reduced motion (owner's choice).

The default theme (**Jade** in Settings) is the palette's dark teal, with one gradient behind every page. Sepia and Dark stay plain.

In the Jade theme the top and bottom bars are the palette's mid jade and the landing step cards are mint. Faint original line art (cranes, moon, clouds, water, lotus, leaves) sits behind every page except the reader. The landing page has small stars that show around the pointer.

Below the step cards the landing page features two novels, cover and description alternating sides. Descriptions are written in our own words. The background art scrolls with the page.

Library: a heading with novel and chapter counts, a feature panel for the novel in progress (cover, progress bar, Continue reading), and a shelf of tiles that rise in one after another, lift and tilt when pointed at, show progress bars, and end with an Add a novel tile. These tiles animate even with reduced motion, like the landing cards.

Novel page: cover, title, progress and the main button in a left column that stays in view; a description (first six lines, then Read more) and the Chapters and Details tabs on the right. It stacks on narrow screens.

Reader tools: a breadcrumb and a toolbar with Display (typeface, size, width, line height, paragraph gap, alignment, name highlighting; kept on this device), Chapters (filter, order, current chapter), Edit names (find and replace on this device; also renames the matching glossary term so new chapters use it) and Lore wiki (the novel's glossary with editable descriptions). Covers do not float.

Novel page: a Characters section (table `characters`, migration 0004) with portrait, name and background; add, edit and remove in a dialog.

Characters is a tab beside Details, not a section above the tabs.

Phase 3, chapter links: the website (not the worker) fetches the page through `packages/extract` and puts the text in the Add page's box to check before translating. The reader offers Get next chapter when a next link was found.

Phase 4: a Glossary tab (add, edit, confirm, remove, CSV in OpenNovel's columns); Edit text in the reader; the place within a chapter is saved; the worker writes a weekly backup to the backups folder (pnpm backup, pnpm restore).

Lore wiki growth: the worker reads each finished chapter once more (`extractLore`, one extra request) and merges characters, places, groups, items and power-system entries into `glossary_terms` (kinds extended in migration 0005). New entries are unconfirmed; existing ones only get a fuller `notes` text. A failure here never fails the translation. `pnpm lore` does the same for chapters translated earlier.

Reading tools (migrations 0006 to 0008): `glossary_terms.first_position` and `lore_history` (spoiler guard for the wiki); `translations.flagged` and `retry` (marked paragraphs, translated again with the rejected text shown to the AI); `reading_log` (a chapter read to 90% counts once a day); `batches` and the `batch` queue (the worker fetches and adds chapters from links, 2.5 seconds apart, using the same safe fetcher and robots.txt rules as a single link). ePub is built on request by `/api/novels/[id]/epub`. Pinyin comes from `pinyin-pro` in the browser.


## Modern vintage (first design experiment)

The pages after the landing page were redesigned. Where this section disagrees with the text above, this section wins.

- **Landing page.** Unchanged: it keeps the jade colours in the default theme. Continue opens into the library.
- **Themes.** The default theme is now called **Paper**: warm ivory with a faint grain, and the landing page's teal on the top and bottom bars. Sepia is deeper, with leather bars. Dark is lamplight.
- **Fonts.** Fraunces is the display font for headings. Hanken Grotesk, Literata and Noto Serif SC keep their jobs.
- **Accent per page.** Oxblood for Library and novel pages, indigo for Add and Search, ochre for Import and Words, plum for Saved and Add a novel, forest for Settings and the reader. Amber still means you need to do something, and red means failed or deleting.
- **Page layouts.** Sign in: a cloth cover beside a reader's card. Library: the book in progress on burgundy, then a wooden bookcase with a paper label under each book, then the reading record (a library date card with the streak stamped beside it). Novel: a dust jacket across the top, then folder tabs and a contents list in columns. Import: the particulars on the left and a scrolling list of contents on the right. Search: a catalogue drawer and index cards. Settings: a numbered form.
- **Motion.** All of it is in `motion.css`. Pages cross-fade, chapters slide, cards rise one after another, dialogs pop. Each page puts `PageMotion` around its outer element, and new pages use `PageTitle` for the heading. With reduced motion on, only the landing page covers still move.
- **Style files.** `app.css` (colours, sizes and shared parts), `landing.css`, `features.css` (reader tools, characters, glossary), `pages.css` (each page's look), `motion.css`.
