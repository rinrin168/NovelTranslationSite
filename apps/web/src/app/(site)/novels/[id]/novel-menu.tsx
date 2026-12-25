"use client";

import Link from "next/link";
import { MoreMenu } from "@/components/more-menu";

export function NovelMenu({ id, title }: { id: string; title: string }) {
  return (
    <MoreMenu kind="novel" id={id} name={title} after="/library?deleted=1">
      {(close) => (
        <Link href={`/novels/${id}/details`} className="btn btn-secondary" onClick={close}>
          Edit details
        </Link>
      )}
    </MoreMenu>
  );
}
