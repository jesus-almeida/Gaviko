import { useEffect, useState } from "react";
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, UserRound } from "lucide-react";
import { getClient, hasSession, pendingCount, signIn, signOut, type SyncStatus } from "../../lib/sync";
import { useSync } from "./useSync";

const LABELS: Record<SyncStatus, string> = {
  local: "Solo en este dispositivo",
  syncing: "Sincronizando…",
  synced: "Sincronizado",
  offline: "Sin conexión, se subirá luego",
  denied: "Esta cuenta no pertenece a Gaviko",
};

export default function Account() {
  const { status, ready } = useSync();
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const signedIn = ready && hasSession();

  useEffect(() => {
    if (!signedIn) return setUser(null);
    void getClient().then(async (s) => setUser((await s.auth.getSession()).data.session?.user.email ?? null));
  }, [signedIn]);

  async function submit(event: { preventDefault(): void }) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await signIn(email, password);
    setBusy(false);
    if (problem) setError(problem);
    else setPassword("");
  }

  async function leave() {
    const waiting = pendingCount();
    if (waiting && !confirm(`Hay ${waiting} cambios sin subir que se perderán. ¿Salir de todos modos?`)) return;
    await signOut();
  }

  const StatusIcon = status === "synced" ? Cloud : status === "syncing" ? RefreshCw : CloudOff;

  return (
    <section className="card">
      <h2 className="card-title"><UserRound size={20} aria-hidden="true" /> Cuenta</h2>
      <p role="status" className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
        <StatusIcon size={17} aria-hidden="true" className={status === "syncing" ? "animate-spin" : ""} />
        {LABELS[status]}
      </p>
      {signedIn ? (
        <>
          <p className="mb-3 truncate">{user}</p>
          <button type="button" className="btn w-full" onClick={() => void leave()}><LogOut size={18} aria-hidden="true" /> Cerrar sesión</button>
        </>
      ) : (
        <form onSubmit={submit} className="grid gap-2">
          <input className="field" type="email" required autoComplete="username" placeholder="Correo" aria-label="Correo" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="field" type="password" required autoComplete="current-password" placeholder="Contraseña" aria-label="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={busy}><LogIn size={18} aria-hidden="true" /> {busy ? "Entrando…" : "Entrar"}</button>
          <p role="alert" className="text-sm font-semibold text-up">{error}</p>
        </form>
      )}
    </section>
  );
}
