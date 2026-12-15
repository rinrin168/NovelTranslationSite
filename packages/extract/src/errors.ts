import type { ErrorCode } from "@nt/shared";

/** A link that can't be used. The message is written for the reader of the site. */
export class FetchError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
