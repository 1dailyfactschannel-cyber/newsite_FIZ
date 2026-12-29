import { redirect } from "next/navigation";
import { getSessionUser } from "@/packages/api-client/server-session";
import { safeNext, home } from "@/packages/contracts/identity";
export default async function Page({searchParams}: {searchParams:Promise<{next?:string;error?:string}>}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.mustChange) redirect(home(user.role));
  const p = await searchParams;
  return <main style={{maxWidth:420,margin:"10vh auto",padding:24}}><h1>Установите новый пароль</h1><form className="card stack" action="/api/auth/change" method="post"><input type="hidden" name="next" value={safeNext(user.role,p.next || home(user.role))}/><label>Новый пароль<input type="password" minLength={12} maxLength={128} name="password" autoComplete="new-password" required/></label><label>Повторите пароль<input type="password" minLength={12} maxLength={128} name="repeat" autoComplete="new-password" required/></label>{p.error && <p role="alert">Укажите новый пароль длиной от 12 символов, отличный от временного.</p>}<button className="btn primary">Сохранить</button></form></main>;
}
