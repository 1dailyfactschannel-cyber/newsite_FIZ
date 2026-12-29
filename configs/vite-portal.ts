import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root=fileURLToPath(new URL("..",import.meta.url));
const portals={"customer-portal":"/lk/","admin-portal":"/admin/","service-portal":"/service/"} as const;
export default defineConfig(({mode})=>{
  if (!(mode in portals)) throw new Error("Choose a portal build mode");
  const name=mode as keyof typeof portals;
  return {root:resolve(root,"apps",name),base:portals[name],publicDir:false,plugins:[react()],
    resolve:{alias:{"@":root}},
    build:{outDir:resolve(root,"dist",name),emptyOutDir:true},
    server:{host:"127.0.0.1",proxy:{"/api":{target:"http://127.0.0.1:3001",changeOrigin:false}}}};
});
