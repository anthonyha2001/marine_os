"use client";

import { PanelRightOpen } from "lucide-react";

/** Opens a record in the peek panel without leaving the list (same as Space on a picked row). */
export function PeekButton({ href, label }: { href: string; label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent("marine:peek", { detail: { href } }));
      }}
      aria-label={`Preview ${label}`}
      title="Preview (Space)"
      className="flex size-7 items-center justify-center rounded-md text-subtle opacity-0 transition hover:bg-surface-3 hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 group-data-[row-active]/row:opacity-100 max-md:opacity-100"
    >
      <PanelRightOpen className="size-4" aria-hidden />
    </button>
  );
}
