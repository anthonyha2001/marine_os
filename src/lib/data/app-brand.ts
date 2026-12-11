import "server-only";
import { cookies } from "next/headers";
import { BRAND_COOKIE, asBrand } from "@/lib/app-brand";

/** The company whose name the app carries on this device, if one is known (D-100). */
export const appBrand = async () => asBrand((await cookies()).get(BRAND_COOKIE)?.value);
