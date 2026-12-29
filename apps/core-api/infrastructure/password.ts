import { and, eq } from 'drizzle-orm';
import { getDb } from '../../../db';
import { metadata } from '../../../db/schema';
const key=(user:string)=>'password-v1:'+user;
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(value:string){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));}
async function hash(password:string,salt:string){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},k,256)));}
type State={salt:string;hash:string;session:string;expires:number;attempts:number;blockedUntil:number};
async function read(user:string):Promise<State|null>{const [r]=await getDb().select().from(metadata).where(eq(metadata.id,key(user))).limit(1);return r?JSON.parse(r.value) as State:null;}
async function write(user:string,state:State,previous?:State){const db=getDb();const value=JSON.stringify(state);const result=previous?await db.update(metadata).set({value}).where(and(eq(metadata.id,key(user)),eq(metadata.value,JSON.stringify(previous)))).returning():await db.insert(metadata).values({id:key(user),value}).onConflictDoNothing().returning();if(result.length!==1)throw new Error('Настройки изменились. Повторите попытку');}
export async function passwordEnabled(user:string){return !!await read(user);}
export async function passwordUnlocked(user:string,token?:string){const s=await read(user);return !s || (!!token && s.expires>Date.now() && s.session===await digest(token));}
async function issue(user:string,s:State,previous?:State){const token=random();await write(user,{...s,session:await digest(token),expires:Date.now()+8*3600000,attempts:0,blockedUntil:0},previous);return token;}
export async function enablePassword(user:string,password:string){if(await read(user))throw new Error('Пароль уже установлен');const salt=random();return issue(user,{salt,hash:await hash(password,salt),session:'',expires:0,attempts:0,blockedUntil:0});}
export async function unlockPassword(user:string,password:string){const s=await read(user);if(!s)throw new Error('Пароль не установлен');if(s.blockedUntil>Date.now())throw new Error('Повторите через 15 минут');if(await hash(password,s.salt)!==s.hash){const attempts=s.attempts+1;await write(user,{...s,attempts:attempts>=5?0:attempts,blockedUntil:attempts>=5?Date.now()+15*60000:0},s);throw new Error('Неверный пароль');}return issue(user,s,s);}
export async function disablePassword(user:string,password:string){await unlockPassword(user,password);await getDb().delete(metadata).where(eq(metadata.id,key(user)));}
