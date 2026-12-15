import { decodePage } from "./decode.ts";
import { FetchError } from "./errors.ts";
import { extractChapter, type Chapter } from "./extract.ts";
import { robotsAllows } from "./robots.ts";
import { publicUrl, safeFetch, type FetchOptions } from "./safe-fetch.ts";

export { decodePage } from "./decode.ts";
export { FetchError } from "./errors.ts";
export { extractChapter, type Chapter } from "./extract.ts";
export { robotsAllows } from "./robots.ts";
export { isPublicAddress, publicUrl, safeFetch } from "./safe-fetch.ts";

export type LinkOptions = FetchOptions & {
  /** Host names never to fetch from, including their subdomains. */
  blocked?: string[];
};

const siteBlocked = () => new FetchError("site_blocked", "We can't fetch from this site.");

/** Ask the site's robots.txt. A missing file allows everything; a site that fails to answer is left alone. */
async function checkRobots(url: URL, options: LinkOptions) {
  const file = await safeFetch(new URL("/robots.txt", url).href, {
    ...options,
    check: undefined,
    maxBytes: 512 * 1024,
    timeoutMs: 10_000,
  });
  if (file.status >= 500 || file.status === 429) throw siteBlocked();
  if (file.status >= 400) return;
  if (!robotsAllows(decodePage(file.body, file.contentType), url.pathname + url.search)) throw siteBlocked();
}

/** Fetch one chapter from a link, if the site and our rules allow it. */
export async function fetchChapter(address: string, options: LinkOptions = {}): Promise<Chapter & { url: string }> {
  const page = await safeFetch(address, {
    ...options,
    check: async (url) => {
      const host = url.hostname.toLowerCase().replace(/\.$/, "");
      if (options.blocked?.some((b) => host === b || host.endsWith(`.${b}`))) throw siteBlocked();
      await checkRobots(url, options);
    },
  });
  if (page.status !== 200 || !/html|text\/plain/i.test(page.contentType || "html")) {
    const why =
      page.status === 403 || page.status === 429 || page.status === 503
        ? `The site refused the request (error ${page.status}). Many sites turn away automated visits.`
        : page.status === 404 || page.status === 410
          ? "That page wasn't found (error 404). Check the link."
          : page.status !== 200
            ? `The site answered with error ${page.status}.`
            : "The site didn't give us a readable page.";
    throw new FetchError("unreadable_page", why);
  }
  return { url: publicUrl(page.url, options).href, ...extractChapter(decodePage(page.body, page.contentType), page.url) };
}
