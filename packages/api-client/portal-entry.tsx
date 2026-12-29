import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { home, type Identity, type Role } from "../contracts/identity";
import { viewportForUserAgent } from "../ui/viewport-policy";
import "../../app/globals.css";

export function mountPortal(role: Role, render: (identity: Identity) => ReactNode) {
  function Gate() {
    const [identity,setIdentity] = useState<Identity | null>(null);
    const [error,setError] = useState(false);
    useEffect(() => {
      const controller = new AbortController();
      async function authenticate() {
        try {
          const response=await fetch("/api/auth/session",{cache:"no-store",signal:controller.signal});
          if (response.status===401) {window.location.replace("/login?role="+role);return;}
          if (!response.ok) throw new Error("Identity service unavailable");
          const user=await response.json() as Identity;
          if (user.role!==role) {window.location.replace("/login?role="+role);return;}
          if (user.mustChange) {window.location.replace("/login/change?role="+role+"&next="+encodeURIComponent(home(role)));return;}
          setIdentity(user);
        } catch { if (!controller.signal.aborted) setError(true); }
      }
      void authenticate();
      return ()=>controller.abort();
    },[]);
    if (error) return <main className="card" role="alert">Сервис авторизации недоступен. <button className="btn" onClick={()=>window.location.reload()}>Повторить</button></main>;
    return identity ? render(identity) : <main role="status" style={{padding:24}}>Загрузка…</main>;
  }
  const viewport=viewportForUserAgent(navigator.userAgent);
  const meta=document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta && viewport.width===1440) meta.content="width=1440";
  const root=document.getElementById("root");
  if (!root) throw new Error("Portal root missing");
  createRoot(root).render(<Gate/>);
}
