import "server-only";
import type { z } from "zod";

export const fail = (status: number, error: string, field?: string) =>
  Response.json({ error, ...(field ? { field } : {}) }, { status });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string) => UUID.test(id);

/** Parse a JSON body with a Zod schema. Returns the data, or a 400 response. */
export async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: Response }> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { response: fail(400, "The request was not valid JSON.") };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { response: fail(400, issue?.message ?? "Check the form.", issue?.path.join(".")) };
  }
  return { data: parsed.data };
}
