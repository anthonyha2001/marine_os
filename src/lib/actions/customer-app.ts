"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { asInterface } from "@/lib/app-interface";
import { customerHome } from "@/lib/data/customer-interface";
import { portalCustomer } from "@/lib/data/portal";
import { forgetOnDevice, rememberOnDevice } from "@/lib/customer-session";

// The customer app (D-090): sign in with a phone number or email and a password, remember the device,
// set or change the password, sign out. The private link keeps working as before.

export type SignInState = { error?: string };
export type PasswordState = { error?: string; saved?: boolean };

const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;
const digits = (v: string) => v.replace(/\D/g, "").replace(/^(00)?961/, "").replace(/^0+/, "");
let dummy: string | null = null;
const dummyHash = async () => (dummy ??= await bcrypt.hash("not-a-password", 10));
const NOPE = "The phone number, email or password is not right.";

/** Every customer whose email or phone matches (phones compared by their digits, as typed in the app). */
async function customersFor(who: string) {
  if (who.includes("@")) return prisma.customer.findMany({ where: { email: { equals: who.trim(), mode: "insensitive" } }, take: 5 });
  const want = digits(who);
  if (want.length < 6) return [];
  const rows = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "Customer" WHERE regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${"%" + want.slice(-6)}`;
  if (!rows.length) return [];
  const list = await prisma.customer.findMany({ where: { id: { in: rows.map((r) => r.id) } } });
  return list.filter((c) => c.phone && digits(c.phone) === want);
}

const signInSchema = z.object({ who: z.string().trim().min(5, "Enter your phone number or email").max(200), password: z.string().min(1, "Enter your password").max(200) });

/** Public: the sign-in form of the app. Wrong passwords lock the account for 15 minutes after five tries. */
export async function signInCustomer(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { who, password } = parsed.data;
  const found = (await customersFor(who)).filter((c) => c.passwordHash);
  const now = new Date();
  for (const c of found) {
    if (c.signInLockedUntil && c.signInLockedUntil > now) return { error: `Too many wrong tries. Please wait ${LOCK_MINUTES} minutes, or ask us for your link.` };
    if (await bcrypt.compare(password, c.passwordHash!)) {
      if (!c.portalToken) return { error: "Your account is closed. Please contact us." };
      await prisma.customer.update({ where: { id: c.id }, data: { signInFails: 0, signInLockedUntil: null } });
      await rememberOnDevice(c.portalToken);
      redirect(await customerHome(c.portalToken, c.id, asInterface(formData.get("for")))); // the door they came in by (D-098)
    }
  }
  for (const c of found) {
    const fails = c.signInFails + 1;
    await prisma.customer.update({ where: { id: c.id }, data: fails >= LOCK_AFTER ? { signInFails: 0, signInLockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) } : { signInFails: fails } });
  }
  if (!found.length) await bcrypt.compare(password, await dummyHash()); // same time either way
  return { error: NOPE };
}

/** Public: forget this device. */
export async function signOutCustomer() {
  await forgetOnDevice();
  redirect("/p/start");
}

/** Opening the private link keeps the customer signed in on this device (the link proves who they are). */
export async function rememberThisDevice(portalToken: string): Promise<{ error?: string }> {
  const me = await portalCustomer(portalToken);
  if (!me) return { error: "This link is no longer valid." };
  await rememberOnDevice(portalToken);
  return {};
}

const passwordSchema = z
  .object({ current: z.string().max(200).optional(), password: z.string().min(8, "Use at least 8 characters").max(200), again: z.string() })
  .refine((d) => d.password === d.again, { message: "The two passwords are not the same", path: ["again"] });

/** Set (or change) the password used to sign in to the app on another device. */
export async function setCustomerPassword(portalToken: string, _prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const me = await portalCustomer(portalToken);
  if (!me) return { error: "This link is no longer valid." };
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = await prisma.customer.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true, email: true, phone: true } });
  if (!row.email && !row.phone) return { error: "Add a phone number or email in your details first: you sign in with it." };
  if (row.passwordHash && !(await bcrypt.compare(parsed.data.current ?? "", row.passwordHash))) return { error: "Your current password is not right." };
  await prisma.customer.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(parsed.data.password, 10), passwordSetAt: new Date(), signInFails: 0, signInLockedUntil: null } });
  return { saved: true };
}
