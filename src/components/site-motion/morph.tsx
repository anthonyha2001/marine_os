import { ViewTransition } from "react";

// Shared-element morph between pages (Next.js 16 + React 19.3 <ViewTransition>, D-079): give the card
// photo and the detail page's hero the same name and the browser moves one into the other. Browsers
// without the View Transitions API simply change page; reduced motion is handled in site-motion.css.
export function Morph({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={name} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}
