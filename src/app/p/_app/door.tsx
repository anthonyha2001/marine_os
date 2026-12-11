import { Anchor, Sailboat } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { INTERFACE_NAME, type AppInterface } from "@/lib/app-interface";

/** The pages before signing in, in the colours and name of the interface the visitor picked (D-098). */
export function Door({ which, children }: { which: AppInterface | null; children: React.ReactNode }) {
  if (!which) return children;
  const Icon = which === "rent" ? Anchor : Sailboat;
  return (
    <div data-app={which}>
      <div className="app-band">
        <p className="mx-auto flex min-h-12 max-w-5xl items-center gap-2 px-4 text-sm font-semibold">
          <Icon className="size-4" aria-hidden /> {INTERFACE_NAME[which]}
        </p>
      </div>
      {children}
      <InstallApp title={`Install ${INTERFACE_NAME[which]}`} dismissKey="customer-app:install-dismissed" />
    </div>
  );
}
