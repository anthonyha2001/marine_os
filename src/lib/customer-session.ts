import "server-only";
import { cookies } from "next/headers";
import { portalCustomer } from "@/lib/data/portal";

// The customer app (D-090) remembers who is signed in on this device with an http-only cookie that holds the
// customer's portal token, the same secret as their private link. Staff can still end it: "Reset link" or
// "Disable link" on the customer changes the token, and the cookie stops working.

export const CUSTOMER_COOKIE = "mos_customer";
const MAX_AGE = 180 * 24 * 60 * 60; // 180 days

export async function signedInToken() {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value ?? "";
  return (await portalCustomer(token)) ? token : null;
}

export async function rememberOnDevice(token: string) {
  (await cookies()).set(CUSTOMER_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/p", maxAge: MAX_AGE });
}

export async function forgetOnDevice() {
  (await cookies()).delete({ name: CUSTOMER_COOKIE, path: "/p" });
}
