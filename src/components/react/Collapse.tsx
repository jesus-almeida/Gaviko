import type { ReactNode } from "react";

/** Contenido que se abre y se cierra con altura animada. Cerrado no se puede enfocar ni tocar. */
export default function Collapse({ open, className = "", children }: { open: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`collapsible ${className}`} data-open={open || undefined}>
      <div>{children}</div>
    </div>
  );
}
