import { getNovel, listGlossary } from "@nt/db";
import { glossaryCsv } from "@nt/shared";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function GET(_request: Request, ctx: RouteContext<"/api/novels/[id]/glossary/export">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const novel = isUuid(id) ? await getNovel(db(), id) : null;
  if (!novel) return fail(404, "Novel not found.");
  const terms = await listGlossary(db(), id);
  const csv = glossaryCsv(terms.map((t) => ({ kind: t.kind, source: t.sourceTerm, english: t.englishTerm, gender: t.gender })));
  // The mark at the start tells Excel the file is UTF-8, so the Chinese shows correctly.
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="glossary.csv"; filename*=UTF-8''${encodeURIComponent(`${novel.title} glossary.csv`)}`,
      "Cache-Control": "no-store",
    },
  });
}
