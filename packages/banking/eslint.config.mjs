import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(js.configs.recommended,...tseslint.configs.recommended,{
  files:["src/**/*.ts"],rules:{"no-restricted-imports":["error",{patterns:["electron","electron/*","react","react/*","react-dom","node:*","fs","fs/*","path","crypto","child_process","worker_threads","better-sqlite3-multiple-ciphers"]}]}
});
