import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { INTERFACE_COOKIE, asInterface, homeInterface, interfaceHome, type AppInterface, type CustomerKinds } from "@/lib/app-interface";
import { prisma } from "@/lib/prisma";

/** Invoices made from a boat rental: they belong to the trip, not to work on the customer's boat. */
export const rentalInvoiceIds = cache(async (customerId: string) => {
  const rows = await prisma.rentalBooking.findMany({ where: { customerId, invoiceId: { not: null } }, select: { invoiceId: true } });
  return rows.map((r) => r.invoiceId!);
});

/** What we do for this customer, read from their records (D-098). */
export const customerKinds = cache(async (customerId: string): Promise<CustomerKinds> => {
  const [trips, rentalInvoices, vessels, jobs, offers, appointments, warranties] = await Promise.all([
    prisma.rentalBooking.count({ where: { customerId, status: { not: "DECLINED" } } }),
    rentalInvoiceIds(customerId),
    prisma.vessel.count({ where: { customerId, active: true } }),
    prisma.jobCard.count({ where: { customerId } }),
    prisma.offer.count({ where: { customerId, status: { not: "DRAFT" } } }),
    prisma.appointment.count({ where: { customerId } }),
    prisma.warranty.count({ where: { customerId } }),
  ]);
  const boat = vessels + jobs + offers + appointments + warranties > 0 || (await prisma.invoice.count({ where: { customerId, id: { notIn: rentalInvoices } } })) > 0;
  return { boat, rent: trips > 0 };
});

/** The interface last used on this device, if any. */
export const lastInterface = async () => asInterface((await cookies()).get(INTERFACE_COOKIE)?.value);

/** Shared pages (messages, my details): the interface the customer is in, else the one their records say. */
export async function currentInterface(customerId: string) {
  return (await lastInterface()) ?? homeInterface(await customerKinds(customerId), null);
}

/** Where a customer lands: the interface they asked for (the door they came in by), else the one their records say. */
export async function customerHome(token: string, customerId: string, wanted?: AppInterface | null) {
  const kinds = await customerKinds(customerId);
  return interfaceHome(token, wanted ?? homeInterface(kinds, await lastInterface()), kinds.rent);
}

/** The companies that rent boats out. With none, the app does not mention renting to new people at all. */
export const rentingCompanies = cache(async () => {
  const rows = await prisma.websiteSettings.findMany({ where: { showRentals: true }, select: { company: { select: { slug: true } } } });
  return rows.map((r) => r.company.slug);
});
