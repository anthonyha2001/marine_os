"use client";

import { ACTION_LABEL } from "@/lib/activity";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, History, Link2, X } from "lucide-react";
import { peekRecord, type Inspection } from "@/lib/actions/peek";
import { OBJECT_LABEL, objectFromPath } from "@/lib/shell/registry";
import { Badge, Kbd } from "@/components/ui";

/** Open a record in the peek panel from anywhere: `openPeek("/c/xpert-marine/invoices/…")`. */
export function openPeek(href: string) {
  window.dispatchEvent(new CustomEvent("marine:peek", { detail: { href } }));
}

type State = { status: "idle" } | { status: "loading"; href: string } | { status: "ready"; href: string; data: Inspection } | { status: "missing"; href: string } | { status: "error"; href: string };

const TONE = { red: "red", amber: "amber", green: "green", blue: "blue", grey: "gray" } as const;
const ACTION: Record<string, string> = ACTION_LABEL;

const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: days > 300 ? "numeric" : undefined });
};

/**
 * A side panel that shows a record (properties, linked records, history) without leaving the page.
 * Opened by the "marine:peek" event (Space on a list row, Shift+Enter in the command bar, peek buttons).
 * Linked records open inside the panel, with Back; "Open" goes to the full page.
 */
export function PeekPanel({ companySlug }: { companySlug: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle" });
  const [trail, setTrail] = useState<string[]>([]);
  const request = useRef(0);
  const panel = useRef<HTMLElement>(null);

  async function load(href: string) {
    const obj = objectFromPath(href);
    if (!obj) return;
    const id = ++request.current;
    setState({ status: "loading", href });
    try {
      const data = await peekRecord(companySlug, obj.type, obj.id);
      if (id !== request.current) return;
      setState(data ? { status: "ready", href, data } : { status: "missing", href });
    } catch {
      if (id === request.current) setState({ status: "error", href });
    }
  }

  const close = () => {
    request.current++;
    setState({ status: "idle" });
    setTrail([]);
  };

  useEffect(() => {
    const onPeek = (e: Event) => {
      const href = (e as CustomEvent<{ href: string }>).detail?.href;
      if (href) {
        setTrail([]);
        void load(href);
      }
    };
    window.addEventListener("marine:peek", onPeek);
    return () => window.removeEventListener("marine:peek", onPeek);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companySlug]);

  const open = state.status !== "idle";
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[aria-modal=true]")) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const href = state.href;
  const obj = objectFromPath(href);
  const kind = obj ? OBJECT_LABEL[obj.type] : "Record";

  const back = () => {
    const prev = trail.at(-1);
    if (!prev) return;
    setTrail((t) => t.slice(0, -1));
    void load(prev);
  };

  return (
    <aside
      ref={panel}
      data-peek-open
      aria-label={`${kind} preview`}
      className="mo-slide-in fixed inset-y-0 right-0 z-[45] flex w-full flex-col border-l border-border bg-surface shadow-pop sm:w-[420px]"
    >
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-2">
        {trail.length > 0 && (
          <button type="button" onClick={back} aria-label="Back" className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden />
          </button>
        )}
        <p className="px-1.5 text-xs font-medium text-muted">{kind}</p>
        <div className="ml-auto flex items-center gap-1">
          {state.status === "ready" && state.data.href && (
            <Link
              href={state.data.href}
              onClick={close}
              className="flex h-8 items-center gap-1.5 rounded-md border border-border-strong/70 px-2.5 text-[13px] font-medium text-foreground hover:bg-surface-2"
            >
              Open <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          )}
          <button type="button" onClick={close} aria-label="Close preview" title="Close (Esc)" className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite" aria-busy={state.status === "loading"}>
        {state.status === "loading" && (
          <div className="space-y-3 p-5" aria-label="Loading">
            <div className="h-6 w-2/3 animate-pulse rounded bg-surface-3" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-surface-3" />
            <div className="mt-6 grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-surface-3/70" />
              ))}
            </div>
          </div>
        )}

        {(state.status === "missing" || state.status === "error") && (
          <div className="px-6 py-14 text-center">
            <p className="text-[15px] font-semibold text-foreground">{state.status === "missing" ? "Not available here" : "Couldn't load this record"}</p>
            <p className="mt-1 text-[13px] text-muted">
              {state.status === "missing" ? "It may have been deleted, belong to the other company, or be outside your access." : "Check the connection and try again."}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {state.status === "error" && (
                <button type="button" onClick={() => void load(href)} className="h-8 rounded-md border border-border-strong/70 px-3 text-[13px] font-medium hover:bg-surface-2">
                  Try again
                </button>
              )}
              <button type="button" onClick={() => (close(), router.push(href))} className="h-8 rounded-md px-3 text-[13px] font-medium text-brand hover:bg-brand-soft">
                Open the page
              </button>
            </div>
          </div>
        )}

        {state.status === "ready" && <PeekBody data={state.data} onLink={(h) => {
            setTrail((t) => [...t, state.href]);
            void load(h);
          }} onOpen={close} />}
      </div>

      <footer className="hidden shrink-0 items-center gap-3 border-t border-border bg-surface-2 px-4 py-2 text-[11.5px] text-muted sm:flex">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> next row
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Esc</Kbd> close
        </span>
      </footer>
    </aside>
  );
}

function PeekBody({ data, onLink, onOpen }: { data: Inspection; onLink: (href: string) => void; onOpen: () => void }) {
  return (
    <div className="pb-6">
      <div className="px-5 pb-4 pt-5">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-[18px] font-semibold leading-6 tracking-[-0.01em] text-foreground">{data.title}</h2>
          {data.status && <Badge tone={TONE[data.status.tone]}>{data.status.label}</Badge>}
        </div>
        {data.subtitle && <p className="mt-1 text-[13px] text-muted">{data.subtitle}</p>}
      </div>

      {data.fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-px border-y border-border bg-border">
          {data.fields.map((f, i) => (
            <div key={f.label} className={`bg-surface px-5 py-2.5 ${f.value.length > 34 || (i === data.fields.length - 1 && data.fields.filter((x) => x.value.length <= 34).length % 2 === 1) ? "col-span-2" : ""}`}>
              <dt className="text-[11.5px] text-muted">{f.label}</dt>
              <dd className={`mt-0.5 text-[13.5px] text-foreground ${f.mono ? "sounding" : ""} ${f.value.length > 34 ? "whitespace-pre-line" : "truncate"}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {data.links.length > 0 && (
        <section className="px-3 pt-5" aria-label="Linked records">
          <h3 className="flex items-center gap-1.5 px-2 pb-1.5 text-xs font-medium text-muted">
            <Link2 className="size-3.5" aria-hidden /> Linked
          </h3>
          <ul>
            {data.links.map((l, i) => {
              const canPeek = Boolean(objectFromPath(l.href));
              return (
                <li key={`${l.href}${i}`}>
                  {canPeek ? (
                    <button type="button" onClick={() => onLink(l.href)} className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-surface-2">
                      <LinkRow kind={l.kind} label={l.label} detail={l.detail} />
                    </button>
                  ) : (
                    <Link href={l.href} onClick={onOpen} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
                      <LinkRow kind={l.kind} label={l.label} detail={l.detail} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="px-5 pt-5" aria-label="History">
        <h3 className="flex items-center gap-1.5 pb-2 text-xs font-medium text-muted">
          <History className="size-3.5" aria-hidden /> History
        </h3>
        {data.history.length === 0 ? (
          <p className="text-[13px] text-subtle">No recorded changes yet.</p>
        ) : (
          <ol className="relative space-y-3 before:absolute before:inset-y-1 before:left-[3px] before:w-px before:bg-border">
            {data.history.map((h, i) => (
              <li key={i} className="relative pl-5">
                <span className={`absolute left-0 top-[6px] size-[7px] rounded-full ring-2 ring-surface ${h.action === "DELETE" ? "bg-danger" : h.action === "CREATE" ? "bg-success" : "bg-border-strong"}`} aria-hidden />
                <p className="text-[13px] text-foreground">
                  <span className="font-medium">{ACTION[h.action] ?? h.action}</span>
                  {h.details && <span className="text-muted"> · {h.details}</span>}
                </p>
                <p className="text-xs text-subtle">
                  {h.who} · {when(h.at)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function LinkRow({ kind, label, detail }: { kind: string; label: string; detail?: string }) {
  return (
    <>
      <span className="w-[70px] shrink-0 text-xs text-muted">{kind}</span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">{label}</span>
      {detail && <span className="sounding shrink-0 text-xs text-muted">{detail}</span>}
    </>
  );
}
