import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, Download, ImagePlus, Lock, Trash2, X } from "lucide-react";
import { deletePhotoFiles, photoBlob, photoUrl, uploadPhoto, type Photo } from "../../lib/photos";
import { formatDate, todayInCaracas } from "../../lib/rates";
import { hasSession, put, remove } from "../../lib/sync";
import Collapse from "./Collapse";
import MotionList from "./MotionList";
import Segmented from "./Segmented";
import { useSync } from "./useSync";

type Entry = Photo & { id: string };

function useUrl(path: string | undefined) {
  const [state, setState] = useState<{ path: string; url: string }>();
  useEffect(() => {
    if (!path) return;
    let live = true;
    photoUrl(path).then((url) => live && setState({ path, url }), () => {});
    return () => void (live = false);
  }, [path]);
  return state?.path === path ? state?.url : undefined;
}

function Thumb({ photo, onOpen }: { photo: Entry; onOpen: (element: HTMLElement) => void }) {
  const url = useUrl(photo.thumb);
  return (
    <button
      type="button"
      className="group aspect-square w-full overflow-hidden rounded-2xl bg-accent-soft transition-transform active:scale-95"
      aria-label={`Ampliar foto del ${formatDate(photo.date)}`}
      onClick={(e) => onOpen(e.currentTarget)}
    >
      {url && <img src={url} alt="" className="animate-pop size-full object-cover transition-transform duration-300 group-hover:scale-105" />}
    </button>
  );
}

export default function Photos() {
  const { ready, items } = useSync();
  const signedIn = ready && hasSession();
  const [album, setAlbum] = useState("");
  const [newAlbum, setNewAlbum] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef(0);

  const all: Entry[] = signedIn
    ? items("photo")
        .map((i) => ({ id: i.id, ...(i.data as unknown as Photo) }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const albums = [...new Set(all.map((p) => p.album).filter(Boolean))].sort();
  const photos = album ? all.filter((p) => p.album === album) : all;
  // Sin Map.groupBy: Safari 16 (iPhone 8 Plus) no lo tiene.
  const months = photos.reduce((map, p) => map.set(p.date.slice(0, 7), [...(map.get(p.date.slice(0, 7)) ?? []), p]), new Map<string, Entry[]>());
  const index = photos.findIndex((p) => p.id === open);
  const current = photos[index];
  const thumb = useUrl(current?.thumb);
  const full = useUrl(current?.path);

  // La galería pública de muestra desaparece cuando ya hay fotos propias.
  useEffect(() => {
    document.getElementById("static-gallery")?.toggleAttribute("hidden", all.length > 0);
  }, [all.length]);

  useEffect(() => {
    if (current && !dialog.current?.open) dialog.current?.showModal();
    if (!current && dialog.current?.open) dialog.current.close();
  }, [current]);

  function view(id: string, from?: HTMLElement) {
    if (!from || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return setOpen(id);
    from.style.viewTransitionName = "foto";
    document.startViewTransition(() => {
      from.style.viewTransitionName = "";
      flushSync(() => setOpen(id));
      dialog.current?.showModal();
    });
  }

  const step = (delta: number) => {
    const next = photos[(index + delta + photos.length) % photos.length];
    if (next) setOpen(next.id);
  };

  async function upload(files: FileList) {
    setError("");
    const list = [...files];
    for (const [i, file] of list.entries()) {
      setBusy(`Subiendo ${i + 1} de ${list.length}…`);
      try {
        const { id, photo } = await uploadPhoto(file, newAlbum.trim(), todayInCaracas(new Date(file.lastModified)));
        put("photo", id, photo);
      } catch (problem) {
        const reason = problem instanceof Error ? problem.message : "error desconocido";
        setError(`No se pudo subir "${file.name}": ${reason}.`);
      }
    }
    setBusy("");
  }

  async function erase(photo: Entry) {
    if (!confirm("¿Borrar esta foto para los dos?")) return;
    try {
      await deletePhotoFiles(photo);
      remove(photo.id);
      setOpen(null);
    } catch {
      setError("No se pudo borrar. Necesitas conexión.");
    }
  }

  async function download() {
    setError("");
    setBusy("Preparando ZIP…");
    try {
      const { zipSync } = await import("fflate");
      const files: Record<string, Uint8Array> = {};
      for (const photo of photos) {
        const blob = await photoBlob(photo.path);
        const name = `${photo.date}_${photo.id.slice(0, 8)}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
        files[name] = new Uint8Array(await blob.arrayBuffer());
      }
      const url = URL.createObjectURL(new Blob([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
      const link = Object.assign(document.createElement("a"), { href: url, download: `gaviko-fotos-${todayInCaracas()}.zip` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setError("No se pudo crear el ZIP. Necesitas conexión para las fotos que aún no has visto.");
    }
    setBusy("");
  }

  const patch = (photo: Entry, change: Partial<Photo>) => {
    const { id, ...data } = photo;
    put("photo", id, { ...data, ...change });
  };

  return (
    <section className="card" aria-labelledby="private-gallery">
      <h2 id="private-gallery" className="card-title"><Lock size={20} aria-hidden="true" /> Nuestro álbum privado</h2>
      {!signedIn ? (
        <p className="text-muted">
          <a className="font-semibold text-accent underline" href="/ajustes">Inicia sesión en Ajustes</a> para ver y subir sus fotos.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <input className="field flex-1 basis-40" list="albums" maxLength={40} placeholder="Álbum (opcional)" aria-label="Álbum para las fotos nuevas" value={newAlbum} onChange={(e) => setNewAlbum(e.target.value)} />
            <datalist id="albums">{albums.map((a) => <option key={a} value={a} />)}</datalist>
            <label className="btn btn-primary has-focus-visible:outline-2">
              <ImagePlus size={18} aria-hidden="true" /> Añadir fotos
              <input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ""; }} />
            </label>
            {photos.length > 0 && (
              <button type="button" className="btn btn-icon" aria-label="Descargar fotos en ZIP" disabled={!!busy} onClick={() => void download()}>
                <Download size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <p role="status" className="mt-2 text-sm font-semibold text-muted">{busy}</p>
          <p role="alert" className="text-sm font-semibold text-up">{error}</p>
          {albums.length > 0 && (
            <Segmented label="Álbum" className="mb-3 overflow-x-auto">
              <button type="button" aria-pressed={!album} onClick={() => setAlbum("")}>Todas</button>
              {albums.map((a) => <button key={a} type="button" aria-pressed={album === a} onClick={() => setAlbum(a)}>{a}</button>)}
            </Segmented>
          )}
          <MotionList as="div">
            {[...months].map(([month, group]) => (
              <div key={month}>
                <h3 className="mt-3 mb-2 text-sm font-bold text-muted">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h3>
                <MotionList exit="shrink" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {group.map((photo) => <li key={photo.id}><Thumb photo={photo} onOpen={(el) => view(photo.id, el)} /></li>)}
                </MotionList>
              </div>
            ))}
          </MotionList>
          <Collapse open={!all.length && !busy}><p className="text-center text-sm text-muted">Todavía no hay fotos. Sube la primera.</p></Collapse>
        </>
      )}

      <dialog
        ref={dialog}
        aria-label="Foto ampliada"
        className="w-[min(94vw,60rem)] p-3"
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        onKeyDown={(e) => {
          if ((e.target as HTMLElement).tagName === "INPUT") return;
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {current && (
          <>
            <img
              src={full ?? thumb}
              alt={`Foto del ${formatDate(current.date)}`}
              className="mx-auto h-[58dvh] w-full rounded-2xl object-contain [view-transition-name:foto]"
              onTouchStart={(e) => (touch.current = e.touches[0]!.clientX)}
              onTouchEnd={(e) => {
                const delta = e.changedTouches[0]!.clientX - touch.current;
                if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1);
              }}
            />
            <div className="mt-3 flex justify-center gap-3">
              <button type="button" className="btn btn-icon" aria-label="Anterior" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></button>
              <button type="button" className="btn btn-icon" aria-label="Borrar foto" onClick={() => void erase(current)}><Trash2 size={18} aria-hidden="true" /></button>
              <button type="button" className="btn btn-icon" aria-label="Cerrar" onClick={() => setOpen(null)}><X aria-hidden="true" /></button>
              <button type="button" className="btn btn-icon" aria-label="Siguiente" onClick={() => step(1)}><ChevronRight aria-hidden="true" /></button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input className="field" type="date" aria-label="Fecha de la foto" value={current.date} onChange={(e) => e.target.value && patch(current, { date: e.target.value })} />
              <input key={current.id} className="field" list="albums" maxLength={40} placeholder="Álbum" aria-label="Álbum de la foto" defaultValue={current.album} onBlur={(e) => e.target.value.trim() !== current.album && patch(current, { album: e.target.value.trim() })} />
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
