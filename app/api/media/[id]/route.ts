import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import { unlockedUser } from "@/app/session";
import { readWorkspace } from "@/apps/core-api/infrastructure/repository";
import { project } from "@/apps/core-api/application/access";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^[a-f0-9-]+$/.test(id))return new Response("Not found",{status:404});
  const u=await unlockedUser(), {data}=await readWorkspace(), url="/api/media/"+id;
  const [asset]=await getDb().select().from(media).where(eq(media.id,id)).limit(1);
  if(!asset)return new Response("Not found",{status:404});
  const publicImage=asset.mime.startsWith("image/") && data.articles.some(a=>a.status==="published"&&(a.cover===url||a.body.includes('src="'+url+'"')));
  const view=u?project(data,u):null;
  if(!publicImage && !(u && (u.role==="admin"||u.id===asset.owner||view?.documents.some(d=>d.finalFile?.url===url)||view?.tickets.some(t=>t.messages?.some(m=>m.attachment===url)))))return new Response("Not found",{status:404});
  return new Response(new Uint8Array(Buffer.from(asset.content,"base64")),{headers:{"Content-Type":asset.mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":asset.mime.startsWith("image/")?"inline":"attachment"}});
}
