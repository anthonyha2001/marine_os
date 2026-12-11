import { Star } from "lucide-react";

// Stars shown in the customer app and on the boat's page (D-103). Half a star is not drawn: the number says it.

export function StarRow({ value, size = "size-4", className = "" }: { value: number; size?: string; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={`inline-flex gap-0.5 ${className}`} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`${size} ${n <= full ? "fill-amber-400 text-amber-400" : "fill-transparent text-slate-300"}`} />
      ))}
    </span>
  );
}
