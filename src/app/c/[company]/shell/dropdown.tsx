"use client";

import { useEffect, useRef, useState } from "react";

/** Small popover anchored to a button; closes on outside click, Esc (focus returns to the button) or navigation. */
export function Dropdown({
  button,
  label,
  children,
  align = "right",
  placement = "bottom",
  width = "w-72",
  openEvent,
  buttonClass = "flex h-8 items-center gap-2 rounded-md px-2 text-muted transition hover:bg-surface-3 hover:text-foreground",
}: {
  button: React.ReactNode;
  label: string;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  placement?: "bottom" | "top";
  width?: string;
  openEvent?: string; // window event that opens it (e.g. a keyboard shortcut)
  buttonClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!openEvent) return;
    const onOpen = () => setOpen(true);
    window.addEventListener(openEvent, onOpen);
    return () => window.removeEventListener(openEvent, onOpen);
  }, [openEvent]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} className={buttonClass}>
        {button}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className={`mo-in absolute z-50 ${placement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"} ${align === "right" ? "right-0" : "left-0"} ${width} overflow-hidden rounded-lg border border-border bg-surface shadow-pop`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
