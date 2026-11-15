import {parseShortcutOverrides} from "./shortcuts";
import type {UiPreferences,UiPreferencePatch} from "./vault-api";
export const defaultUiPreferences:UiPreferences={version:1,theme:"dark",collapsed:false,density:"comfortable",locale:"en-IN",language:"auto",shortcuts:{}};
const keys=["theme","collapsed","density","locale","language","shortcuts"];
export function isUiPreferencePatch(value:unknown):value is UiPreferencePatch {
  if(!value || typeof value!=="object" || Array.isArray(value))return false;
  const p=value as Record<string,unknown>;const own=Reflect.ownKeys(p);
  if(!own.length || own.some(k=>typeof k!=="string" || !keys.includes(k)))return false;
  for(const key of own as string[]) {
    const v=p[key];
    if(key==="theme" && v!=="dark" && v!=="light")return false;
    if(key==="collapsed" && typeof v!=="boolean")return false;
    if(key==="density" && v!=="comfortable" && v!=="compact")return false;
    if(key==="locale" && v!=="en-IN" && v!=="en-US")return false;
    if(key==="language" && v!=="auto" && v!=="en" && v!=="hi")return false;
    if(key==="shortcuts"){
      if(!v || typeof v!=="object" || Array.isArray(v) || Object.keys(v).length>9)return false;
      const parsed=parseShortcutOverrides(v);const original=v as Record<string,unknown>;
      if(Reflect.ownKeys(original).length!==Object.keys(parsed).length || Object.entries(parsed).some(([id,chord])=>original[id]!==chord))return false;
    }
  }
  return true;
}
export function isUiPreferences(value:unknown):value is UiPreferences {
  if(!value || typeof value!=="object" || Array.isArray(value))return false;
  const p=value as Record<string,unknown>;if(p.version!==1 || Reflect.ownKeys(p).length!==7 || !keys.every(k=>Object.hasOwn(p,k)))return false;
  const {version:_version,...patch}=p;void _version;return isUiPreferencePatch(patch);
}
