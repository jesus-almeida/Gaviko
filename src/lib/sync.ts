import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { KINDS, mergeItem, stamp, type Item, type Kind } from "./items";
import { isObject, read, write } from "./storage";

const PROJECT = "fnvdkuhmdkwsnukwbshs";
export const SUPABASE_URL = `https://${PROJECT}.supabase.co`;
// Clave publicable: es pública por diseño; los datos los protege la seguridad por fila.
const KEY = "sb_publishable_w2VApWG0NqBDHMzT_1OZkg_67JjTfys";
const SESSION_KEY = `sb-${PROJECT}-auth-token`;
const ITEMS = "sync_items";
const PENDING = "sync_pending";
const COUPLE = "sync_couple";

export type SyncStatus = "local" | "syncing" | "synced" | "offline" | "denied";

let client: Promise<SupabaseClient> | null = null;
export function getClient(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(SUPABASE_URL, KEY));
  return client;
}

let items: Record<string, Item> | null = null;
let status: SyncStatus = "local";
let version = 0;
let channel: RealtimeChannel | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const all = () => (items ??= read<Record<string, Item>>(ITEMS, {}, isObject));
const pending = () => new Set(read<string[]>(PENDING, [], Array.isArray));

function emit() {
  version++;
  listeners.forEach((listener) => listener());
}

function setStatus(next: SyncStatus) {
  if (status === next) return;
  status = next;
  emit();
}

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const getVersion = () => version;
export const getStatus = () => status;
export const hasSession = () => typeof localStorage !== "undefined" && localStorage.getItem(SESSION_KEY) !== null;
/** Quién tiene la sesión abierta en este teléfono. */
export function currentPerson(): "veronica" | "gabriel" | null {
  const session = read<{ user?: { email?: string } }>(SESSION_KEY, {}, isObject);
  const name = session.user?.email?.split("@")[0];
  return name === "veronica" || name === "gabriel" ? name : null;
}
export const getCoupleId = () => localStorage.getItem(COUPLE);
export const pendingCount = () => pending().size;

export function getItems(kind: Kind): Item[] {
  return Object.values(all()).filter((item) => item.kind === kind && !item.deleted);
}

function save(id: string, kind: Kind, data: Record<string, unknown>, deleted: boolean) {
  const current = all()[id];
  all()[id] = { id, kind, data, deleted, updatedAt: stamp(current) };
  write(ITEMS, all());
  write(PENDING, [...pending().add(id)]);
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => void push(), 400);
}

export const put = (kind: Kind, id: string, data: object) => save(id, kind, data as Record<string, unknown>, false);

export function remove(id: string) {
  const current = all()[id];
  if (current) save(id, current.kind, current.data, true);
}

export function importItems(raw: string) {
  const parsed: unknown = JSON.parse(raw);
  if (!isObject(parsed)) return;
  for (const item of Object.values(parsed) as Item[]) {
    // Una fila inválida haría fallar la subida de todas, por eso se filtra aquí.
    if (isObject(item) && KINDS.includes(item.kind) && /^.{1,80}$/.test(String(item.id)) && isObject(item.data) && !item.deleted) {
      put(item.kind, item.id, item.data);
    }
  }
}

interface Row {
  id: string;
  kind: Kind;
  data: Record<string, unknown>;
  updated_at: string;
  deleted: boolean;
}

function apply(rows: Row[]) {
  for (const row of rows) {
    const incoming: Item = { id: row.id, kind: row.kind, data: row.data, updatedAt: row.updated_at, deleted: row.deleted };
    all()[row.id] = mergeItem(all()[row.id], incoming);
  }
  write(ITEMS, all());
  emit();
}

async function push() {
  if (!hasSession() || status === "denied") return;
  const ids = [...pending()];
  if (!ids.length) return;
  const sent = ids.map((id) => all()[id]).filter((item): item is Item => !!item);
  setStatus("syncing");
  const supabase = await getClient();
  const { error } = await supabase.from("items").upsert(
    sent.map((i) => ({ id: i.id, kind: i.kind, data: i.data, updated_at: i.updatedAt, deleted: i.deleted })),
    { onConflict: "couple_id,id" },
  );
  if (error) return setStatus("offline");
  // Solo se quita de la cola lo que no volvió a cambiar mientras se subía.
  const left = pending();
  for (const item of sent) if (all()[item.id]?.updatedAt === item.updatedAt) left.delete(item.id);
  write(PENDING, [...left]);
  setStatus("synced");
}

async function pull() {
  const supabase = await getClient();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("items")
      .select("id,kind,data,updated_at,deleted")
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    apply(data as Row[]);
    if (data.length < 1000) return;
  }
}

export async function syncNow() {
  if (!hasSession()) return setStatus("local");
  if (!navigator.onLine) return setStatus("offline");
  setStatus("syncing");
  try {
    const supabase = await getClient();
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) return setStatus("local");
    const { data: member, error } = await supabase.from("members").select("couple_id").eq("user_id", session.session.user.id).maybeSingle();
    if (error) throw error;
    if (!member) return setStatus("denied");
    localStorage.setItem(COUPLE, member.couple_id);
    emit();
    await pull();
    await push();
    channel ??= supabase
      .channel("items")
      .on("postgres_changes", { event: "*", schema: "public", table: "items" }, (payload) => apply([payload.new as Row]))
      .subscribe();
    if (getStatus() === "syncing") setStatus("synced");
  } catch {
    setStatus("offline");
  }
}

let started = false;
export function startSync() {
  if (started) return;
  started = true;
  window.addEventListener("online", () => void syncNow());
  window.addEventListener("offline", () => hasSession() && setStatus("offline"));
  document.addEventListener("visibilitychange", () => !document.hidden && void syncNow());
  window.addEventListener("storage", (event) => {
    if (event.key === ITEMS) {
      items = null;
      emit();
    }
  });
  void syncNow();
}

export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const supabase = await getClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return error.status === 400 ? "Correo o contraseña incorrectos." : "No se pudo entrar. Inténtalo de nuevo.";
    await syncNow();
    return null;
  } catch {
    return "Sin conexión. Inténtalo cuando vuelva la red.";
  }
}

/** Cierra la sesión y borra los datos compartidos de este dispositivo. */
export async function signOut() {
  const supabase = await getClient();
  if (channel) await supabase.removeChannel(channel);
  channel = null;
  await supabase.auth.signOut({ scope: "local" });
  items = {};
  localStorage.removeItem(ITEMS);
  localStorage.removeItem(PENDING);
  localStorage.removeItem(COUPLE);
  if ("caches" in window) await caches.delete("fotos");
  setStatus("local");
  emit();
}
