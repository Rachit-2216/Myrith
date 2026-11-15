import {copyFile,mkdir,readFile,readdir} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
export const nativePackages=Object.freeze({"better-sqlite3-multiple-ciphers":"13.1.1","@node-rs/argon2":"2.2.2","@node-rs/argon2-win32-x64-msvc":"2.2.2"});
export function isNativeRuntimeFile(file){
  const p=file.replaceAll("\\","/").replace(/^\//,"");
  return /^node_modules\/better-sqlite3-multiple-ciphers\/(package\.json|LICENSE|lib\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.js|prebuilds\/win32-x64\.node)$/.test(p) ||
    /^node_modules\/@node-rs\/argon2\/(package\.json|index\.js|LICENSE)$/.test(p) ||
    /^node_modules\/@node-rs\/argon2-win32-x64-msvc\/(package\.json|argon2\.win32-x64-msvc\.node)$/.test(p);
}
export async function copyNativeRuntime(buildPath,platform,arch){
  if(platform!=="win32" || arch!=="x64")throw new Error("Native security runtime is verified for Windows x64 only");
  for(const [name,version] of Object.entries(nativePackages)){
    let source;
    if(name==="better-sqlite3-multiple-ciphers")source=dirname(require.resolve(name+"/package.json"));
    else source=dirname(require.resolve(name));
    const meta=JSON.parse(await readFile(join(source,"package.json"),"utf8"));if(meta.version!==version)throw new Error("Native dependency version mismatch");
    async function visit(relative=""){
      for(const entry of await readdir(join(source,relative),{withFileTypes:true})){
        const child=join(relative,entry.name);const target="node_modules/"+name+"/"+child.replaceAll("\\","/");
        if(entry.isDirectory()){if(name==="better-sqlite3-multiple-ciphers" && (child==="lib" || child.startsWith("lib\\") || child==="prebuilds"))await visit(child);}
        else if(isNativeRuntimeFile(target)){const output=resolve(buildPath,target);await mkdir(dirname(output),{recursive:true});await copyFile(join(source,child),output);}
      }
    }
    await visit();
  }
}
