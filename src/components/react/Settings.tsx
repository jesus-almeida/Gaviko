import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Info, Moon, SlidersHorizontal, Sun, Trash2, TriangleAlert, Upload, Wrench } from "lucide-react";
import { createBackup, parseBackup } from "../../lib/backup";
import { todayInCaracas } from "../../lib/rates";
import { importItems } from "../../lib/sync";
import Account from "./Account";
import SwapIcon from "./SwapIcon";

export default function Settings() {
  const [dark, setDark] = useState(false);
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);

  function toggleTheme(next: boolean) {
    setDark(next);
    if (next) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  function exportData() {
    const url = URL.createObjectURL(new Blob([createBackup((k) => localStorage.getItem(k))], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `gaviko-${todayInCaracas()}.json` });
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Respaldo descargado.");
  }

  async function importData(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("El archivo es demasiado grande.");
      for (const [key, value] of parseBackup(await file.text())) {
        if (key === "sync_items") importItems(value);
        else localStorage.setItem(key, value);
      }
      location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo importar.");
    }
  }

  async function clearAll() {
    localStorage.clear();
    if ("caches" in window) await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    const registrations = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(registrations.map((r) => r.unregister()));
    location.reload();
  }

  return (
    <div className="page-grid stagger lg:grid-cols-2">
      <Account />

      <section className="card">
        <h2 className="card-title"><SlidersHorizontal size={20} aria-hidden="true" /> Preferencias</h2>
        <label className="flex min-h-11 items-center justify-between font-semibold">
          <span className="flex items-center gap-2"><SwapIcon on={dark} from={Sun} to={Moon} /> Modo oscuro</span>
          <input type="checkbox" role="switch" className="switch-input sr-only" checked={dark} onChange={(e) => toggleTheme(e.target.checked)} />
          <span className="switch" aria-hidden="true" />
        </label>
      </section>

      <section className="card">
        <h2 className="card-title"><Info size={20} aria-hidden="true" /> Información</h2>
        <dl className="space-y-2">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Repositorio</dt>
            <dd>
              <a className="inline-flex items-center gap-1 font-semibold text-accent" href="https://github.com/jesus-almeida/Gaviko/" target="_blank" rel="noopener noreferrer">
                GitHub <ExternalLink size={15} aria-hidden="true" />
              </a>
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Desarrollador</dt>
            <dd className="font-semibold">Jesús Almeida</dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <h2 className="card-title"><Download size={20} aria-hidden="true" /> Respaldo</h2>
        <p className="mb-3 text-sm text-muted">Guarda o recupera tus pasajes, gastos e historial en un archivo.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={exportData}><Download size={18} aria-hidden="true" /> Exportar</button>
          <label className="btn flex-1 focus-within:outline-2 focus-within:outline-accent">
            <Upload size={18} aria-hidden="true" /> Importar
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void importData(e.target)} />
          </label>
        </div>
        <p role="status" className="mt-2 text-sm font-semibold">{message}</p>
      </section>

      <section className="card">
        <h2 className="card-title"><Wrench size={20} aria-hidden="true" /> Mantenimiento</h2>
        <button type="button" className="btn w-full" onClick={() => dialog.current?.showModal()}><Trash2 size={18} aria-hidden="true" /> Limpiar caché</button>
        <p className="mt-2 text-sm text-muted">Elimina los datos guardados en este dispositivo y la caché de la app.</p>
      </section>

      <dialog ref={dialog} className="w-[min(92vw,24rem)] p-6 text-center" aria-labelledby="clear-title">
        <TriangleAlert size={40} className="mx-auto text-up" aria-hidden="true" />
        <p id="clear-title" className="mt-3 font-semibold">¿Borrar todos los datos de este dispositivo? La app se reiniciará.</p>
        <div className="mt-4 flex justify-center gap-3">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Cancelar</button>
          <button type="button" className="btn btn-danger" onClick={() => void clearAll()}>Borrar</button>
        </div>
      </dialog>
    </div>
  );
}
