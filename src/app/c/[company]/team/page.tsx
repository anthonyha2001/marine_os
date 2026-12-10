import { Suspense } from "react";
import { requireModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateStaff } from "@/lib/actions/team";
import Link from "next/link";
import { CAPABILITIES, COMPANIES, MODULES, ROLE_CAPS, ROLE_LABELS, ROLE_MODULES, assignableRoles, can, grantableModules, isRole, parseAccess, type Capability } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { UserPlus, UsersRound } from "lucide-react";
import { ButtonLink, EmptyState, PageHeader, inputClass } from "@/components/ui";
import { IndexFrame, ViewTab, table } from "@/components/kit";
import { withParams } from "@/lib/url";
import { StatusToggle } from "./status-toggle";

type Search = { access?: string; accessSaved?: string; new?: string; v?: string };
const signedIn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" });
import { AccessForm } from "./access-form";
import { AddStaffForm } from "./add-staff-form";

async function TeamContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "team");
  const roles = assignableRoles(user);

  const staff = await prisma.user.findMany({
    where: { company: { slug } },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });

  const update = updateStaff.bind(null, slug);
  const editing = search.access ? staff.find((m) => m.id === search.access && m.id !== user.id && isRole(m.role) && roles.includes(m.role)) : undefined;
  const editingAccess = editing ? parseAccess(editing.permissions) : null;

  const base = `/c/${slug}/team`;
  const view = search.v === "off" ? "off" : "active";
  const shown = staff.filter((m) => (view === "off" ? !m.active : m.active));

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Team & roles"
        description="Who can sign in, their role, and what each person can open."
        action={<ButtonLink icon={UserPlus} href={`${base}?new=1`}>Add staff member</ButtonLink>}
      />
      {search.accessSaved && (
        <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-success">
          Permissions saved. They apply on that person&apos;s next click.
        </p>
      )}

      <div className="mt-6">
        <IndexFrame
          views={
            <>
              <ViewTab href={withParams(base, { v: null })} active={view === "active"} label="Active" count={staff.filter((m) => m.active).length} />
              <ViewTab href={withParams(base, { v: "off" })} active={view === "off"} label="Deactivated" count={staff.filter((m) => !m.active).length} />
            </>
          }
        >
          <div className="overflow-x-auto">
            {shown.length === 0 ? (
              <EmptyState icon={UsersRound} title={view === "off" ? "Nobody is deactivated" : "No staff accounts yet"} />
            ) : (
              <table className={`${table.table} min-w-[48rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Name</th>
                    <th scope="col" className={table.th}>Role</th>
                    <th scope="col" className={table.th}>Access</th>
                    <th scope="col" className={table.th}>Last sign-in</th>
                    <th scope="col" className={table.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((member) => {
                    const editable = member.id !== user.id && isRole(member.role) && roles.includes(member.role);
                    return (
                      <tr key={member.id} className="border-b border-border last:border-b-0">
                        <td className={table.td}>
                          <p className="font-medium text-foreground">
                            {member.name}
                            {member.id === user.id && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                          </p>
                          <p className="text-xs text-muted">{member.email}</p>
                        </td>
                        <td className={table.td}>
                          {editable ? (
                            <form action={update} className="flex items-center gap-2">
                              <input type="hidden" name="userId" value={member.id} />
                              <select name="role" defaultValue={member.role} aria-label={`Role of ${member.name}`} className={`${inputClass} h-8 w-44 text-[13px]`}>
                                {roles.map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                  </option>
                                ))}
                              </select>
                              <button type="submit" className="text-xs font-medium text-brand hover:underline">
                                Save
                              </button>
                            </form>
                          ) : (
                            <span>{isRole(member.role) ? ROLE_LABELS[member.role] : member.role}</span>
                          )}
                        </td>
                        <td className={table.td}>
                          {member.permissions ? <span className="text-xs font-medium text-brand">Custom</span> : <span className="text-xs text-muted">Role defaults</span>}
                          {editable && (
                            <Link href={`${base}?access=${member.id}`} scroll={false} className="ml-2 text-xs font-medium text-brand hover:underline">
                              Edit
                            </Link>
                          )}
                        </td>
                        <td className={`${table.td} whitespace-nowrap text-xs text-muted`}>{member.lastLoginAt ? signedIn.format(member.lastLoginAt) : "Never"}</td>
                        <td className={`${table.td} text-right`}>{editable && <StatusToggle companySlug={slug} userId={member.id} name={member.name} active={member.active} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </IndexFrame>
      </div>

      {search.new && (
        <Modal title="Add a staff member" closeHref={base} size="md">
          <AddStaffForm companySlug={slug} roles={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
        </Modal>
      )}
      {editing && isRole(editing.role) && (
        <Modal title={`Permissions · ${editing.name}`} closeHref={`/c/${slug}/team`} size="lg">
          <AccessForm
            key={editing.id}
            companySlug={slug}
            userId={editing.id}
            roleLabel={ROLE_LABELS[editing.role]}
            custom={!!editingAccess}
            modules={grantableModules(user).map((m) => ({ key: m, label: MODULES[m].label }))}
            caps={(Object.keys(CAPABILITIES) as Capability[]).filter((c) => can(user, c)).map((c) => ({ key: c, ...CAPABILITIES[c] }))}
            checkedModules={editingAccess?.modules ?? ROLE_MODULES[editing.role]}
            checkedCaps={editingAccess?.caps ?? ROLE_CAPS[editing.role]}
          />
        </Modal>
      )}
    </>
  );
}

export default function TeamPage({ params, searchParams }: PageProps<"/c/[company]/team">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <TeamContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
