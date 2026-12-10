import { History } from "lucide-react";
import { ACTION_LABEL } from "@/lib/activity";
import { companyIdFor } from "@/lib/data/inventory";
import type { CompanySlug } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/kit";

// A record's own history (D-071), after Odoo's chatter: every recorded change, who made it and when.
// Read fresh from the audit log: it is the record of what happened.

const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });

export async function RecordHistory({ slug, entity, id, limit = 15 }: { slug: CompanySlug; entity: string; id: string; limit?: number }) {
  const companyId = await companyIdFor(slug);
  const rows = await prisma.auditLog.findMany({
    where: { entity, entityId: id, OR: [{ companyId }, { companyId: null }] },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    select: { id: true, action: true, userName: true, userId: true, details: true, createdAt: true },
  });
  const shown = rows.slice(0, limit);
  return (
    <Card title="History" icon={History} count={shown.length}>
      {shown.length === 0 ? (
        <p className="text-[13px] text-subtle">No recorded changes yet.</p>
      ) : (
        <ol className="relative space-y-3 before:absolute before:inset-y-1 before:left-[3px] before:w-px before:bg-border">
          {shown.map((h) => (
            <li key={h.id} className="relative pl-5">
              <span
                className={`absolute left-0 top-[6px] size-[7px] rounded-full ring-2 ring-surface ${h.action === "DELETE" ? "bg-danger" : h.action === "CREATE" ? "bg-success" : "bg-border-strong"}`}
                aria-hidden
              />
              <p className="text-[13px] text-foreground">
                <span className="font-medium">{ACTION_LABEL[h.action] ?? h.action}</span>
                {h.details && <span className="text-muted"> · {h.details}</span>}
              </p>
              <p className="text-xs text-subtle">
                {h.userName ?? (h.userId ? "—" : "Customer / system")} · {stamp.format(h.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      )}
      {rows.length > limit && <p className="mt-3 text-xs text-subtle">Older changes are in the audit log.</p>}
    </Card>
  );
}
