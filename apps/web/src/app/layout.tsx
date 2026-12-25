import { Fraunces, Hanken_Grotesk, Literata, Noto_Serif_SC } from "next/font/google";
import "./globals.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const literata = Literata({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-literata" });
const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces" });
const notoZh = Noto_Serif_SC({ preload: false, variable: "--font-noto-zh" });

// A page that waits on the database for this long stops with an error in the log, not after five minutes.
export const maxDuration = 30;

export const metadata = { title: "My Novels", robots: { index: false, follow: false } };

// Runs before the page paints: the saved theme, or the device's light or dark setting.
const themeScript = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="sepia"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${hanken.variable} ${literata.variable} ${fraunces.variable} ${notoZh.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
