import Link from "next/link";

/** Sign in and Create an account side by side, so a new customer sees both at once (D-101). */
export function AccountTabs({ on, q, rent }: { on: "signin" | "join"; q: string; rent: boolean }) {
  const tabs = [
    { key: "signin", href: `/p/signin${q}`, label: "Sign in" },
    { key: "join", href: `/p/join${q}`, label: "Create an account" },
  ] as const;
  return (
    <div className="space-y-3">
      <nav aria-label="Your account" className="grid grid-cols-2 rounded-2xl bg-surface-3 p-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={t.key === on ? "page" : undefined}
            className={`mo-press flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold transition ${t.key === on ? "bg-surface text-navy shadow-card" : "text-muted hover:text-navy"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {rent && (
        <p className="text-center text-sm text-muted">
          Just looking?{" "}
          <Link href="/p/rent" className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
            See the boats first
          </Link>
        </p>
      )}
    </div>
  );
}
