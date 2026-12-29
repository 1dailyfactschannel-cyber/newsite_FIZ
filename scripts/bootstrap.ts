import postgres from "postgres";
import { sql as query } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { randomUUID } from "node:crypto";
import { accounts } from "../db/schema";
import { hashPassword, type Role } from "../apps/core-api/infrastructure/auth";
const url=process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const roles: Role[]=["admin","customer","service"];
const entries=roles.map(role=>{
  const prefix=role.toUpperCase();
  const defaultEmail=role==="customer"?"client@poscore.local":role+"@poscore.local";
  return {role,email:(process.env[prefix+"_EMAIL"] || defaultEmail).trim().toLowerCase(),password:process.env[prefix+"_PASSWORD"] || ""};
});
const single=process.argv[2];
const ifEmpty=single==="--if-empty";
const selected=single&&!ifEmpty?entries.filter(e=>e.role===single):entries;
const sql=postgres(url,{max:1});
try{
  const db=drizzle(sql);
  const created=await db.transaction(async tx=>{
    if (ifEmpty) {
      await tx.execute(query`LOCK TABLE accounts IN EXCLUSIVE MODE`);
      const existing=await tx.select({id:accounts.id}).from(accounts).limit(1);
      if (existing.length) return false;
    }
    if (!selected.length || selected.some(e=>!/^\S+@\S+\.\S+$/.test(e.email)||e.password.length<12||e.password.length>128)||new Set(selected.map(e=>e.password)).size!==selected.length) throw new Error("Specify a valid role/email and distinct initial passwords (12–128 characters).");
    await tx.insert(accounts).values(selected.map(e=>({id:randomUUID(),email:e.email,role:e.role,passwordHash:hashPassword(e.password)})));
    return true;
  });
  if (!created) console.log("Accounts already initialized; skipped.");
  else console.log("Created accounts: "+selected.map(e=>e.role+" "+e.email).join(", ")+". Change passwords on first login.");
} finally {await sql.end();}
