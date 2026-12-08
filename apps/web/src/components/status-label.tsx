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
