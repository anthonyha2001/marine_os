"use client";

import { useTransition } from "react";
import { updateStaff } from "@/lib/actions/team";
import { useFeedback } from "@/components/feedback";
import { secondaryButtonSm } from "@/components/ui";

/** Deactivate (asks first: they are signed out of everything) or reactivate an account. */
export function StatusToggle({ companySlug, userId, name, active }: { companySlug: string; userId: string; name: string; active: boolean }) {
  const [pending, start] = useTransition();
  const { confirm, toast } = useFeedback();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${secondaryButtonSm} ${active ? "text-danger hover:bg-red-50" : ""}`}
      onClick={async () => {
        if (active && !(await confirm({ title: `Deactivate ${name}?`, message: "They can't sign in until the account is reactivated. Their past work stays.", confirmLabel: "Deactivate", tone: "danger" }))) return;
        start(async () => {
          const fd = new FormData();
          fd.set("userId", userId);
          fd.set("active", String(!active));
          await updateStaff(companySlug, fd);
          toast.success(active ? `${name} deactivated.` : `${name} can sign in again.`);
        });
      }}
    >
      {active ? "Deactivate" : "Reactivate"}
    </button>
  );
}
