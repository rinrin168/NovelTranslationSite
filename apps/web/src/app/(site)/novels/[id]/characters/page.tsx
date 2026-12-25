import { listCharacters, listGlossary } from "@nt/db";
import { isUuid } from "@/lib/api";
import { db } from "@/lib/server";
import { Characters } from "../characters";
import { PageMotion } from "@/components/page-motion";

/** Characters tab: who is in this novel. */
export default async function CharactersTab(props: PageProps<"/novels/[id]/characters">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const [characters, terms] = await Promise.all([listCharacters(db(), id), listGlossary(db(), id)]);

  return (
    <PageMotion>
    <div>
    <Characters
      novelId={id}
      characters={characters.map((c) => ({
        id: c.id,
        name: c.name,
        background: c.background,
        picture: c.imageUpdatedAt ? `/api/characters/${c.id}/image?v=${c.imageUpdatedAt.getTime()}` : null,
      }))}
      // Names already met while translating, offered as you type.
      suggestions={terms.filter((t) => t.kind === "character").map((t) => t.englishTerm)}
      fromWiki={terms.filter((t) => t.kind === "character").map((t) => ({ name: t.englishTerm, background: t.notes ?? "" }))}
    />
    </div>
    </PageMotion>
  );
}
