import {FinanceError} from './errors';

export function assertFields(value:unknown, requiredKeys:readonly string[], optionalKeys:readonly string[] = []): asserts value is Record<string,unknown> {
  if(value===null || typeof value!=='object' || Array.isArray(value)) throw new FinanceError('INVALID_RECORD');
  const proto:unknown=Object.getPrototypeOf(value);
  if(proto!==Object.prototype && proto!==null) throw new FinanceError('INVALID_RECORD');
  const descriptors=Object.getOwnPropertyDescriptors(value);
  const allowed=new Set([...requiredKeys,...optionalKeys]);
  if(Reflect.ownKeys(value).some(key=>typeof key!=='string'||!allowed.has(key)) || requiredKeys.some(key=>!Object.hasOwn(descriptors,key)) || Object.values(descriptors).some(d=>!Object.hasOwn(d,'value')||!d.enumerable)) throw new FinanceError('INVALID_RECORD');
}
export function assertId(value:unknown): asserts value is string {
  if(typeof value!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_:.-]{0,127}$/.test(value)) throw new FinanceError('INVALID_ID');
}
export function utcInstant(value:unknown): string {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) throw new FinanceError('INVALID_INSTANT');
  const date=new Date(value);
  if(!Number.isFinite(date.getTime())||date.toISOString()!==value) throw new FinanceError('INVALID_INSTANT');
  return value;
}
export function financialDate(value:unknown): string {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new FinanceError('INVALID_DATE');
  const date=new Date(`${value}T00:00:00.000Z`);
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value) throw new FinanceError('INVALID_DATE');
  return value;
}
export function safeText(value:unknown,max:number,allowEmpty=false): string {
  if(typeof value!=='string'||!Number.isSafeInteger(max)||max<1||value.length>max||(!allowEmpty&&value.trim().length===0)||[...value].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127)||/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value)) throw new FinanceError('INVALID_TEXT');
  return value;
}
export function enumValue<const T extends readonly string[]>(value:unknown, values:T): T[number] {
  if(typeof value!=='string'||!values.includes(value)) throw new FinanceError('INVALID_ENUM');
  return value as T[number];
}
export function nullableText(value:unknown,max:number): string|null { return value===null?null:safeText(value,max); }
export function nullableId(value:unknown): string|null { if(value===null)return null;assertId(value);return value; }
export function scoped(profileId:string, otherProfileId:string): void { if(profileId!==otherProfileId)throw new FinanceError('PROFILE_MISMATCH'); }
export function uniqueIds(values:readonly {id:string}[]): void { const seen=new Set<string>(); for(const v of values){assertId(v.id);if(seen.has(v.id))throw new FinanceError('DUPLICATE_ID');seen.add(v.id);} }
