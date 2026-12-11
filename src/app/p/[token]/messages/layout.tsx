import type { Metadata } from "next";
import { lastInterface } from "@/lib/data/customer-interface";
import { appMeta } from "../../_app/meta";

/** Both interfaces have messages (D-098): the pages install the one the customer is in. */
export async function generateMetadata(): Promise<Metadata> {
  return appMeta((await lastInterface()) ?? "boat");
}

export default function MessagesLayout({ children }: LayoutProps<"/p/[token]/messages">) {
  return children;
}
