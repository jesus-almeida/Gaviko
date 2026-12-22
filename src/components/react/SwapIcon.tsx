import type { LucideIcon } from "lucide-react";

/** Dos iconos en el mismo sitio: al cambiar, uno sale girando mientras entra el otro. */
export default function SwapIcon({ on, from: From, to: To, size = 18 }: { on: boolean; from: LucideIcon; to: LucideIcon; size?: number }) {
  return (
    <span className="swap" data-on={on || undefined} aria-hidden="true">
      <From size={size} />
      <To size={size} />
    </span>
  );
}
