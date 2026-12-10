"use client";

import { useActionState } from "react";
import { recordEngineHours, type HoursState } from "@/lib/actions/vessels";
import { FormMessage, inputClass, secondaryButtonSm } from "@/components/ui";

/** New hour-meter readings for each engine, typed in one go (hours never go down). */
export function HoursForm({ companySlug, vesselId, engines }: { companySlug: string; vesselId: string; engines: { id: string; position: string; hours: number | null }[] }) {
  const [state, action, pending] = useActionState<HoursState, FormData>(recordEngineHours.bind(null, companySlug, vesselId), {});
  return (
    <form action={action} className="grid gap-2">
      {engines.map((e) => (
        <label key={e.id} className="flex items-center justify-between gap-3 text-[12.5px] text-foreground">
          {e.position}
          <span className="flex w-32 shrink-0 items-center gap-1.5">
            <input
              name={`hours-${e.id}`}
              type="number"
              inputMode="numeric"
              min={e.hours ?? 0}
              placeholder={e.hours !== null ? String(e.hours) : "hours"}
              className={`${inputClass} h-8 text-right`}
              aria-label={`New hours for the ${e.position.toLowerCase()} engine`}
            />
            <span className="text-muted">h</span>
          </span>
        </label>
      ))}
      <FormMessage error={state.error} />
      {state.done && (
        <p role="status" className="text-xs text-success">
          {state.done}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${secondaryButtonSm} justify-self-end`}>
        {pending ? "Saving…" : "Save readings"}
      </button>
    </form>
  );
}
