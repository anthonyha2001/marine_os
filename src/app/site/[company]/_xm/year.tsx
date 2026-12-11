"use client";

/** The current year, rendered on the client (a server-side `new Date()` blocks Next's prerender). */
export function Year() {
  return <span suppressHydrationWarning>{new Date().getFullYear()}</span>;
}
