"use client";

import { useActionState, useEffect, useTransition } from "react";
import { rememberThisDevice, setCustomerPassword, signInCustomer, signOutCustomer, type PasswordState, type SignInState } from "@/lib/actions/customer-app";
import { askForMyLink, createMyAccount, type AccountState } from "@/lib/actions/website-account";
import type { AppInterface } from "@/lib/app-interface";
import { FormMessage, inputClass, labelClass, primaryButton, secondaryButton } from "@/components/ui";
import { Propeller } from "./motion";

// The customer app's own forms (D-090).

const big = `${primaryButton} mo-press h-12 w-full text-base`;
type Typed = { typed?: Record<string, string> };
const typedOf = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([k, v]) => typeof v === "string" && k !== "password" && !k.startsWith("$")).map(([k, v]) => [k, v as string]));
const COMPANY_CHOICE = [
  { slug: "eliche-radice", name: "Eliche Radice", what: "propellers" },
  { slug: "xpert-marine", name: "Xpert Marine", what: "engines, parts, maintenance" },
];

function Busy({ pending, idle, busy }: { pending: boolean; idle: string; busy: string }) {
  return pending ? (
    <span className="inline-flex items-center gap-2">
      <Propeller size={20} /> {busy}
    </span>
  ) : (
    idle
  );
}

export function SignInForm({ which }: { which?: AppInterface | null }) {
  const [state, action, pending] = useActionState<SignInState & Typed, FormData>(async (prev, fd) => ({ ...(await signInCustomer(prev, fd)), typed: typedOf(fd) }), {});
  return (
    <form action={action} className="space-y-4">
      {which && <input type="hidden" name="for" value={which} />}
      <label className={labelClass}>
        Phone number or email
        <input name="who" required autoComplete="username" inputMode="email" defaultValue={state.typed?.who} className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      <label className={labelClass}>
        Password
        <input name="password" type="password" required autoComplete="current-password" className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={big}>
        <Busy pending={pending} idle="Sign in" busy="Signing in" />
      </button>
    </form>
  );
}

function CompanyPick({ name = "company", picked }: { name?: string; picked?: string }) {
  return (
    <fieldset>
      <legend className={labelClass}>Who do you deal with most?</legend>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {COMPANY_CHOICE.map((c, i) => (
          <label key={c.slug} className="mo-drop mo-press flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-3 has-[:checked]:border-navy">
            <input type="radio" name={name} value={c.slug} defaultChecked={picked ? picked === c.slug : i === 0} className="mt-1 size-4 accent-navy" />
            <span>
              <span className="block text-sm font-semibold text-navy">{c.name}</span>
              <span className="text-xs text-muted">{c.what}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** New customer: the account is made at once and the app opens on it. A known phone or email gets the link instead. */
export function JoinForm({ which, company }: { which?: AppInterface | null; company?: string }) {
  const rent = which === "rent"; // renters: no boat name (D-098); the company is known when they came from its website (D-100)
  const [state, action, pending] = useActionState<AccountState & Typed, FormData>(async (prev, fd) => {
    const slug = String(fd.get("company") ?? "eliche-radice");
    return { ...(await createMyAccount(slug, prev, fd)), typed: typedOf(fd) };
  }, {});
  const t = state.typed ?? {};
  if (state.requested)
    return (
      <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-900">
        You already have an account with us. We&apos;ll send you its link on WhatsApp shortly; open it once on this phone, then you can set a password.
      </div>
    );
  return (
    <form action={action} className="relative space-y-4">
      <div className="absolute -left-[9999px]" aria-hidden>
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {which && <input type="hidden" name="for" value={which} />}
      <label className={labelClass}>
        {rent ? "Your name *" : "Your name or your company's *"}
        <input name="name" required maxLength={120} autoComplete="name" defaultValue={t.name} className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      <label className={labelClass}>
        Phone number *
        <input name="phone" required type="tel" maxLength={60} autoComplete="tel" defaultValue={t.phone} className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      <label className={labelClass}>
        Email
        <input name="email" type="email" maxLength={200} autoComplete="email" defaultValue={t.email} className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      {!rent && (
        <label className={labelClass}>
          Your boat&apos;s name (you can add it later)
          <input name="boat" maxLength={120} defaultValue={t.boat} className={`${inputClass} mt-1.5 h-12 text-base`} />
        </label>
      )}
      <label className={labelClass}>
        Password * <span className="font-normal text-muted">(at least 8 characters)</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      {company ? <input type="hidden" name="company" value={company} /> : <CompanyPick picked={t.company} />}
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={big}>
        <Busy pending={pending} idle="Create my account" busy="Creating" />
      </button>
    </form>
  );
}

/** Known customer without a password: the team sends their private link (no email or SMS provider is connected). */
export function AskLinkForm({ company }: { company?: string }) {
  const [state, action, pending] = useActionState<AccountState & Typed, FormData>(async (prev, fd) => ({ ...(await askForMyLink(String(fd.get("company") ?? "eliche-radice"), prev, fd)), typed: typedOf(fd) }), {});
  if (state.requested)
    return (
      <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
        Thank you. If we know this number or email, we&apos;ll send your link on WhatsApp. Open it once on this phone, then set a password under My details.
      </p>
    );
  return (
    <form action={action} className="relative space-y-4">
      <div className="absolute -left-[9999px]" aria-hidden>
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className={labelClass}>
        Phone number or email
        <input name="who" required maxLength={200} defaultValue={state.typed?.who} className={`${inputClass} mt-1.5 h-12 text-base`} />
      </label>
      {company ? <input type="hidden" name="company" value={company} /> : <CompanyPick picked={state.typed?.company} />}
      <FormMessage error={state.error} />
      <button type="submit" disabled={pending} className={`${secondaryButton} mo-press h-12 w-full text-base`}>
        <Busy pending={pending} idle="Send me my link" busy="Sending" />
      </button>
    </form>
  );
}

/** Set or change the password used to sign in on another phone or computer. */
export function PasswordForm({ token, hasPassword }: { token: string; hasPassword: boolean }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(setCustomerPassword.bind(null, token), {});
  return (
    <form action={action} className="space-y-3" key={state.saved ? "saved" : "form"}>
      {hasPassword && (
        <label className={labelClass}>
          Current password
          <input name="current" type="password" required autoComplete="current-password" className={`${inputClass} mt-1.5`} />
        </label>
      )}
      <label className={labelClass}>
        {hasPassword ? "New password" : "Password"} <span className="font-normal text-muted">(at least 8 characters)</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={`${inputClass} mt-1.5`} />
      </label>
      <label className={labelClass}>
        Same password again
        <input name="again" type="password" required minLength={8} autoComplete="new-password" className={`${inputClass} mt-1.5`} />
      </label>
      {state.saved ? <p className="text-sm text-success">Saved. Sign in with your phone number or email and this password.</p> : <FormMessage error={state.error} />}
      <button type="submit" disabled={pending} className={`${primaryButton} mo-press`}>
        <Busy pending={pending} idle={hasPassword ? "Change password" : "Set password"} busy="Saving" />
      </button>
    </form>
  );
}

export function SignOutButton() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => signOutCustomer())} className={`${secondaryButton} mo-press`}>
      {pending ? "Signing out…" : "Sign out on this device"}
    </button>
  );
}

/** Opening the private link keeps this device signed in, so the installed app opens on the account. */
export function RememberDevice({ token }: { token: string }) {
  useEffect(() => {
    rememberThisDevice(token).catch(() => {});
  }, [token]);
  return null;
}
