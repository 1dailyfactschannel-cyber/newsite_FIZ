import { sameOrigin } from "@/app/request-origin";
import { eq } from "drizzle-orm";
import { readWorkspace, saveWorkspace } from "@/apps/core-api/infrastructure/repository";
import { applyCommand } from "@/apps/core-api/application/commands";
import { catalog } from "@/apps/core-api/application/catalog";
import { project, permitted } from "@/apps/core-api/application/access";
import { commandSchema } from "@/apps/core-api/presentation/validation";
import { fiscalReminderDue } from "@/apps/core-api/domain/customer-finance";
import { getSessionUser, unlockedUser } from "@/app/session";
import { getDb } from "@/db";
import { accounts, media } from "@/db/schema";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) => Response.json({ error: message }, { status, headers });

export async function GET(req: Request) {
  const isSite = new URL(req.url).searchParams.get("surface") === "website";
  try {
    const user = await unlockedUser();
    if (!user && !isSite) return (await getSessionUser()) ? error("Требуется дополнительный пароль", 423) : error("Требуется вход", 401);
    const {data} = await readWorkspace();
    if (isSite) return Response.json({data:catalog(data), signedIn:user?.role==="customer"},{headers});
    if (!user) return error("Требуется вход",401);
    const view = project(data,user);
    const [account] = await getDb().select({profile:accounts.profile}).from(accounts).where(eq(accounts.id,user.id));
    if (user.role==="customer") view.profile=account?.profile ?? {fullName:"",birthDate:"",phone:"",email:user.email,telegram:"",max:"",company:"",notifyEmail:true};
    return Response.json({data:{...view,fiscalReminderIds:view.orders.filter(o=>fiscalReminderDue(o)).map(o=>o.id)},signedIn:true},{headers});
  } catch { return error("Не удалось загрузить данные. Проверьте подключение к БД.",500); }
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return error("Недопустимый источник",403);
  const user = await unlockedUser();
  if (!user) return error("Требуется вход",401);
  const input = commandSchema.safeParse(await req.json().catch(()=>null));
  if (!input.success) return error("Проверьте обязательные поля и формат данных.",400);
  try {
    const {data,version}=await readWorkspace();
    const c=input.data;
    if (!permitted(data,user,c)) return error("Недостаточно прав",403);
    if(c.type==="saveProfile") {
      await getDb().update(accounts).set({profile:{...c.profile,email:user.email}}).where(eq(accounts.id,user.id));
      return Response.json({id:user.id},{headers});
    }
    const file = c.type==="sendTicketMessage"?c.attachment:c.type==="publishFinalDocument"?c.file.url:c.type==="saveArticle"?c.article.cover:"";
    if(file) {
      const [asset]=await getDb().select({owner:media.owner}).from(media).where(eq(media.id,file.split("/").pop() || ""));
      if(!asset || (user.role!=="admin" && asset.owner!==user.id)) return error("Файл недоступен",403);
    }
    if(c.type==="signBankForm") c.signer=user.email;
    if(c.type==="createOrder" && user.role==="customer") c.email=user.email;
    const result=applyCommand(data,c);
    if(c.type==="createTicket" && user.role==="customer") {
      const ticket=data.tickets.find(t=>t.id===result.id);
      if(ticket) ticket.customerId=data.customers.find(x=>x.email===user.email && x.name===c.customer)?.id;
    }
    await saveWorkspace(version,data);
    return Response.json(result,{headers});
  } catch(e) {return error(e instanceof Error && /^[А-ЯЁ]/.test(e.message)?e.message:"Не удалось сохранить данные",400);}
}
