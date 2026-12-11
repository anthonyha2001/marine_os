"use server";

import { prisma } from "@/lib/prisma";
import { portalCustomer } from "@/lib/data/portal";

// Saved boats on the customer's account (D-105), so the heart follows them on every device. The device keeps its own
// list too (it works signed out); signed in, the account's list wins, and boats saved on this device before its first
// sync are added to it once.

const ID = /^[a-z0-9]{10,40}$/i;

/** The account's saved boats after a sync. `first`: this device has never synced with this account. */
export async function syncSavedBoats(portalToken: string, local: string[], first: boolean): Promise<string[] | null> {
  const customer = await portalCustomer(portalToken);
  if (!customer) return null;
  if (first) {
    const ids = [...new Set(local.filter((id) => typeof id === "string" && ID.test(id)))].slice(0, 100);
    const boats = ids.length ? await prisma.rentalBoat.findMany({ where: { id: { in: ids } }, select: { id: true } }) : [];
    if (boats.length) await prisma.savedBoat.createMany({ data: boats.map((b) => ({ customerId: customer.id, boatId: b.id })), skipDuplicates: true });
  }
  const rows = await prisma.savedBoat.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: "desc" }, select: { boatId: true }, take: 100 });
  return rows.map((r) => r.boatId);
}

/** Save or unsave one boat on the account. */
export async function setSavedBoat(portalToken: string, boatId: string, on: boolean): Promise<{ ok: boolean }> {
  const customer = await portalCustomer(portalToken);
  if (!customer || !ID.test(boatId)) return { ok: false };
  if (on) {
    const boat = await prisma.rentalBoat.findUnique({ where: { id: boatId }, select: { id: true } });
    if (!boat) return { ok: false };
    await prisma.savedBoat.upsert({ where: { customerId_boatId: { customerId: customer.id, boatId } }, create: { customerId: customer.id, boatId }, update: {} });
  } else {
    await prisma.savedBoat.deleteMany({ where: { customerId: customer.id, boatId } });
  }
  return { ok: true };
}
