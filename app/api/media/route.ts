import { sameOrigin } from "@/app/request-origin";
import { unlockedUser } from "@/app/session";
import { getDb } from "@/db";
import { scanUpload } from "@/apps/core-api/infrastructure/antivirus";
import { storeObject, deleteObject } from "@/apps/core-api/infrastructure/object-storage";
import { media } from "@/db/schema";
export async function POST(req: Request) {
  if(!sameOrigin(req))return new Response("Forbidden",{status:403});
  const u=await unlockedUser();
  if(!u)return new Response("Unauthorized",{status:401});
  const file=(await req.formData()).get("file");
  if(!(file instanceof File)||file.size>5*1024*1024||!["image/jpeg","image/png","image/webp","image/gif","application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.type)) return Response.json({error:"Допустимы JPG, PNG, WebP, GIF, PDF, DOCX до 5 МБ"},{status:400});
  const bytes=Buffer.from(await file.arrayBuffer());
  const scan=await scanUpload(bytes);
  if(scan==="infected")return Response.json({error:"Файл не прошёл проверку безопасности"},{status:422});
  if(scan!=="clean")return Response.json({error:"Проверка безопасности временно недоступна"},{status:503});
  const id=crypto.randomUUID();
  const objectKey = "uploads/" + id;
  try {
    await storeObject(objectKey, bytes, file.type);
  } catch { return Response.json({error:"Файловое хранилище недоступно"},{status:503}); }
  try {
    await getDb().insert(media).values({id,owner:u.id,mime:file.type,content:"",objectKey});
  } catch {
    await deleteObject(objectKey).catch(()=>console.error("Orphaned media object", id));
    return Response.json({error:"Не удалось сохранить файл"},{status:503});
  }
  return Response.json({url:"/api/media/"+id});
}
