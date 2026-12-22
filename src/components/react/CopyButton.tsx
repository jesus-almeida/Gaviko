import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "../../lib/clipboard";
import SwapIcon from "./SwapIcon";

interface Props {
  /** Lo que se copia; sin texto el botón queda desactivado. */
  text: string | null;
  label: string;
  className?: string;
  children?: ReactNode;
}

export default function CopyButton({ text, label, className = "btn-icon", children }: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    if (!text) return;
    try {
      await copyText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className={`btn ${className} ${copied ? "text-down" : ""}`} aria-label={copied ? "Copiado" : `Copiar ${label}`} disabled={!text} onClick={() => void copy()}>
      <SwapIcon on={copied} from={Copy} to={Check} />
      {children}
    </button>
  );
}
