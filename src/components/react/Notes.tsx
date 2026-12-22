import { useState } from "react";
import { ListTodo, Plus, Trash2 } from "lucide-react";
import { put, remove } from "../../lib/sync";
import Collapse from "./Collapse";
import MotionList from "./MotionList";
import Segmented from "./Segmented";
import { useSync } from "./useSync";

interface NoteData {
  text: string;
  list: "todo" | "note";
  done: boolean;
  created: string;
}

export default function Notes() {
  const { items } = useSync();
  const [list, setList] = useState<NoteData["list"]>("todo");
  const [text, setText] = useState("");

  const notes = items("note")
    .map((i) => ({ id: i.id, data: i.data as unknown as NoteData }))
    .filter((n) => n.data.list === list)
    .sort((a, b) => Number(a.data.done) - Number(b.data.done) || b.data.created.localeCompare(a.data.created));

  function add(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!text.trim()) return;
    put("note", crypto.randomUUID(), { text: text.trim(), list, done: false, created: new Date().toISOString() });
    setText("");
  }

  return (
    <section className="card">
      <h2 className="card-title"><ListTodo size={20} aria-hidden="true" /> Entre nosotros</h2>
      <Segmented label="Tipo de lista" className="mb-3">
        <button type="button" aria-pressed={list === "todo"} onClick={() => setList("todo")}>Pendientes</button>
        <button type="button" aria-pressed={list === "note"} onClick={() => setList("note")}>Notas</button>
      </Segmented>
      <form onSubmit={add} className="flex gap-2">
        <input
          className="field"
          maxLength={500}
          placeholder={list === "todo" ? "Algo por hacer…" : "Un mensaje para el otro…"}
          aria-label={list === "todo" ? "Nuevo pendiente" : "Nueva nota"}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-icon btn-primary" aria-label="Añadir"><Plus aria-hidden="true" /></button>
      </form>
      <div key={list} className={list === "note" ? "from-right" : "from-left"}>
        <MotionList className="mt-3 grid max-h-72 gap-2 overflow-x-hidden overflow-y-auto">
          {notes.map(({ id, data }) => (
            <li key={id} className="row flex items-center gap-2 py-1 pr-1 pl-3">
              {data.list === "todo" ? (
                <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={data.done} onChange={(e) => put("note", id, { ...data, done: e.target.checked })} />
                  <span className="min-w-0 break-words"><span className="strike" data-done={data.done || undefined}>{data.text}</span></span>
                </label>
              ) : (
                <p className="min-w-0 flex-1 py-2 break-words whitespace-pre-wrap">{data.text}</p>
              )}
              <button type="button" className="btn btn-icon" aria-label={`Borrar ${data.text}`} onClick={() => remove(id)}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </MotionList>
        <Collapse open={!notes.length}><p className="mt-2 text-center text-sm text-muted">{list === "todo" ? "Nada pendiente." : "Aún no hay notas."}</p></Collapse>
      </div>
    </section>
  );
}
