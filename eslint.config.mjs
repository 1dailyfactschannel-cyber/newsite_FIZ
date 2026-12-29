import {defineConfig,globalIgnores} from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
export default defineConfig([...nextVitals,...nextTs,{files:["apps/admin-portal/**/*.tsx","packages/ui/editor.tsx"],rules:{"@next/next/no-img-element":"off"}},globalIgnores(['dist/**','.vinext/**','.wrangler/**','.sites-runtime/**','outputs/**','work/**'])]);
