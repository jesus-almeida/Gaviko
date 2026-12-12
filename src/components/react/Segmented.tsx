import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

declare global {
  interface Window {
    deslizar?: (pill: Element, dx: number, dy: number) => number;
  }
}

/** Selector con un indicador que se desliza hasta la opción marcada con aria-pressed. */
export default function Segmented({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);

  function place() {
    const active = box.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const element = pill.current;
    if (!element) return;
    element.hidden = !active;
    if (!active) return;
    const x = active.offsetLeft;
    element.style.left = `${x}px`;
    element.style.width = `${active.offsetWidth}px`;
    box.current!.dataset.slide = "";
    if (last.current !== null) window.deslizar?.(element, last.current - x, 0);
    last.current = x;
  }

  useLayoutEffect(place);
  useEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={`segmented ${className}`} role="group" aria-label={label}>
      <span ref={pill} className="segmented-pill" aria-hidden="true" hidden />
      {children}
    </div>
  );
}
