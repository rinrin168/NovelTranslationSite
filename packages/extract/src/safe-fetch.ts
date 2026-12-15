// Downloads a public web page and nothing else: no private addresses, no surprises in size or time.
import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import type { Readable } from "node:stream";
import { FetchError } from "./errors.ts";

export const USER_AGENT = "NovelReaderBot/1.0";

const special = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  special.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) {
  special.addSubnet(network, prefix, "ipv6");
}
/** The only part of IPv6 that is the public internet. Everything outside it is refused. */
const global6 = new BlockList();
global6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !special.check(address, "ipv4");
  if (family === 6) return global6.check(address, "ipv6") && !special.check(address, "ipv6");
  return false;
}

export type FetchOptions = {
  maxBytes?: number;
  timeoutMs?: number;
  /** Called for the first address and every redirect, before connecting. Throw to stop. */
  check?: (url: URL) => Promise<void>;
  /** Tests only: they run against a server on this computer. */
  allowAddress?: (address: string) => boolean;
  anyPort?: boolean;
};

export type Page = { url: string; status: number; contentType: string; body: Buffer };

const MAX_REDIRECTS = 5;
const refused = () => new FetchError("invalid_url", "That address isn't a public web page.");
const unreadable = (why: string) => new FetchError("unreadable_page", why);

/** Parse an address and refuse anything but plain http or https on the usual ports. */
export function publicUrl(address: string, options: FetchOptions = {}): URL {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    throw new FetchError("invalid_url", "That doesn't look like a web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw refused();
  if (url.username || url.password) throw refused();
  if (url.port && !options.anyPort) throw refused();
  // A literal IP address never goes through the name lookup below, so check it here.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !(options.allowAddress ?? isPublicAddress)(host)) throw refused();
  url.hash = "";
  return url;
}

function request(url: URL, options: FetchOptions, signal: AbortSignal): Promise<http.IncomingMessage> {
  const allow = options.allowAddress ?? isPublicAddress;
  return new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).request(
      url,
      {
        agent: false,
        signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain",
          "Accept-Encoding": "gzip, deflate, br",
        },
        // The connection uses exactly the addresses checked here, so a name can't change in between.
        lookup: (hostname, lookupOptions, callback) => {
          dnsLookup(hostname, { all: true }, (error, found) => {
            if (error) return callback(error, "", 4);
            if (found.length === 0 || !found.every((a) => allow(a.address))) return callback(refused(), "", 4);
            if (lookupOptions.all) (callback as unknown as (e: null, a: typeof found) => void)(null, found);
            else callback(null, found[0].address, found[0].family);
          });
        },
      },
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}

async function readBody(response: http.IncomingMessage, maxBytes: number): Promise<Buffer> {
  const encoding = response.headers["content-encoding"];
  const unzip =
    encoding === "gzip" ? createGunzip() : encoding === "br" ? createBrotliDecompress() : encoding === "deflate" ? createInflate() : null;
  let stream: Readable = response;
  if (unzip) {
    response.on("error", (e) => unzip.destroy(e));
    stream = response.pipe(unzip);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += (chunk as Buffer).length;
    // Counted after unpacking, so a small download can't grow without limit.
    if (size > maxBytes) throw unreadable("That page is too large.");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export async function safeFetch(address: string, options: FetchOptions = {}): Promise<Page> {
  const { maxBytes = 5 * 1024 * 1024, timeoutMs = 15_000 } = options;
  const signal = AbortSignal.timeout(timeoutMs);
  let url = publicUrl(address, options);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await options.check?.(url);
      const response = await request(url, options, signal);
      const status = response.statusCode ?? 0;
      const location = response.headers.location;
      if (status >= 300 && status < 400 && location) {
        response.destroy();
        url = publicUrl(new URL(location, url).href, options);
        continue;
      }
      try {
        const body = await readBody(response, maxBytes);
        return { url: url.href, status, contentType: response.headers["content-type"] ?? "", body };
      } finally {
        response.destroy();
      }
    }
    throw unreadable("That link redirects too many times.");
  } catch (e) {
    if (e instanceof FetchError) throw e;
    if (signal.aborted) throw unreadable("The site took too long to answer.");
    throw unreadable("The site couldn't be reached.");
  }
}
