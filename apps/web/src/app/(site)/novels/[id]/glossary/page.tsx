import { listGlossary } from "@nt/db";
import { isUuid } from "@/lib/api";
import { db } from "@/lib/server";
import { termView } from "@/lib/views";
import { Glossary } from "./glossary";
import { PageMotion } from "@/components/page-motion";

/** Glossary tab: the names and terms every translation of this novel uses. */
export default async function GlossaryTab(props: PageProps<"/novels/[id]/glossary">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const terms = await listGlossary(db(), id);
  return (
    <PageMotion>
      <div>
        <Glossary novelId={id} terms={terms.map((t) => termView(t)).sort((a, b) => a.english.localeCompare(b.english))} />
      </div>
    </PageMotion>
  );
}
