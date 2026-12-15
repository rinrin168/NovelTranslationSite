import "server-only";
import { strToU8, zipSync, type Zippable } from "fflate";

export type EpubChapter = { position: number; title: string; paragraphs: string[] };
export type EpubBook = { id: string; title: string; description?: string | null; coverJpegBase64?: string | null; chapters: EpubChapter[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `body { font-family: serif; line-height: 1.6; margin: 5%; }
h1 { font-size: 1.4em; margin: 1.5em 0 1em; text-align: center; }
p { margin: 0 0 0.9em; text-indent: 0; }
`;

const page = (title: string, body: string) =>
  `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${body}</body>
</html>`;

/** An ePub 3 book: one file per chapter, a contents page, and the cover when there is one. */
export function buildEpub(book: EpubBook): Uint8Array {
  const files: Zippable = {
    // The mimetype file comes first and is stored without compression, as the format requires.
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
    ),
    "OEBPS/style.css": strToU8(CSS),
  };

  const items: string[] = [];
  const spine: string[] = [];
  const toc: string[] = [];
  book.chapters.forEach((c, i) => {
    const name = `chapter-${String(i + 1).padStart(4, "0")}.xhtml`;
    files[`OEBPS/${name}`] = strToU8(page(c.title, `<h1>${esc(c.title)}</h1>\n${c.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n")}`));
    items.push(`<item id="c${i + 1}" href="${name}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="c${i + 1}"/>`);
    toc.push(`<li><a href="${name}">${esc(c.title)}</a></li>`);
  });

  files["OEBPS/nav.xhtml"] = strToU8(
    page(book.title, `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${toc.join("")}</ol></nav>`),
  );

  let cover = "";
  if (book.coverJpegBase64) {
    files["OEBPS/cover.jpg"] = [Uint8Array.from(Buffer.from(book.coverJpegBase64, "base64")), { level: 0 }];
    cover = `<item id="cover" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>`;
  }

  files["OEBPS/content.opf"] = strToU8(
    `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="book-id">urn:uuid:${esc(book.id)}</dc:identifier>
<dc:title>${esc(book.title)}</dc:title>
<dc:language>en</dc:language>
${book.description ? `<dc:description>${esc(book.description)}</dc:description>` : ""}
<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="style.css" media-type="text/css"/>
${cover}
${items.join("\n")}
</manifest>
<spine>${spine.join("")}</spine>
</package>`,
  );

  return zipSync(files);
}
