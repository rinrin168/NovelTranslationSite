/** Trying again now would not help: stop the chapter. */
export class StopError extends Error {
  constructor(
    message: string,
    readonly code: "daily_limit" | "provider_error" = "provider_error",
  ) {
    super(message);
    this.name = "StopError";
  }
}

/** Google's free daily requests are used up. The chapter waits for the reset. */
export class DailyLimitError extends StopError {
  constructor(readonly resetAt?: Date) {
    super("Today's free requests are used up.", "daily_limit");
    this.name = "DailyLimitError";
  }
}

/** The reply was refused, empty or not the JSON we asked for. Worth one more try. */
export class BadReplyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadReplyError";
  }
}

/** The reply was valid JSON but failed the paragraph checks. */
export class CheckError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.slice(0, 5).join(", "));
    this.name = "CheckError";
  }
}
