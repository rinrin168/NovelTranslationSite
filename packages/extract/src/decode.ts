/** Older Chinese sites use GB18030, and a wrong guess turns the chapter into symbols. */
export function decodePage(body: Buffer, contentType: string): string {
  const declared =
    /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset\s*=\s*["']?\s*([\w-]+)/i.exec(body.subarray(0, 4096).toString("latin1"))?.[1];
  const name = declared?.toLowerCase();
  // GB2312 and GBK are both parts of GB18030.
  if (name && /^(gb|x-gbk)/.test(name)) return new TextDecoder("gb18030").decode(body);
  try {
    // Sites sometimes claim the wrong set, so valid UTF-8 is believed over the label.
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    try {
      return new TextDecoder(name && name !== "utf-8" ? name : "gb18030").decode(body);
    } catch {
      return new TextDecoder("gb18030").decode(body);
    }
  }
}
