import {FinanceError} from './errors';
import type {DataClassification,SourceEvidence,SourceIdentity} from './models';
import {assertFields,assertId,enumValue,financialDate,nullableId,nullableText,safeText,scoped,utcInstant} from './validation';
export const SOURCE_TYPES=['MANUAL','VERIFIED_BANK_CONNECTION','VERIFIED_BROKER_CONNECTION','VERIFIED_CARD_CONNECTION','INVESTMENT_STATEMENT','SPENDING_STATEMENT','SYSTEM_DERIVED','SYNTHETIC_DEMO','USER_CORRECTION','OTHER_VERIFIED_SOURCE'] as const;
export const VERIFICATIONS=['UNVERIFIED','USER_CONFIRMED','SOURCE_VERIFIED','REJECTED'] as const;
export const ACCEPTANCES=['OBSERVED','ACCEPTED','REJECTED','SUPERSEDED','CONFLICT'] as const;
export const COVERAGES=['FULL','PARTIAL','UNKNOWN'] as const;
export type TrustedFinanceScope=Readonly<{profileId:string;classification:DataClassification}>;
export function validateSourceEvidence(value:unknown,scope:TrustedFinanceScope):SourceEvidence{
  assertId(scope.profileId);enumValue(scope.classification,['PRIVATE_FINANCIAL','SYNTHETIC']);
  assertFields(value,['profileId','id','sourceType','providerRef','accountScope','externalId','sourceVersion','observedDate','observedAt','retrievedAt','recordedAt','periodStart','periodEnd','verification','status','coverage','fingerprint','description','supersedesId','classification']);
  assertId(value.profileId);assertId(value.id);scoped(scope.profileId,value.profileId);
  const classification=enumValue(value.classification,['PRIVATE_FINANCIAL','SYNTHETIC']);const sourceType=enumValue(value.sourceType,SOURCE_TYPES);
  if(classification!==scope.classification||(classification==='PRIVATE_FINANCIAL'&&sourceType==='SYNTHETIC_DEMO'))throw new FinanceError('CLASSIFICATION_MISMATCH');
  const observedDate=value.observedDate===null?null:financialDate(value.observedDate),observedAt=value.observedAt===null?null:utcInstant(value.observedAt);
  const periodStart=value.periodStart===null?null:financialDate(value.periodStart),periodEnd=value.periodEnd===null?null:financialDate(value.periodEnd);
  if((periodStart===null)!==(periodEnd===null)||(periodStart!==null&&periodEnd!==null&&periodStart>periodEnd))throw new FinanceError('INVALID_SOURCE');
  const fingerprint=value.fingerprint===null?null:safeText(value.fingerprint,64);if(fingerprint!==null&&!/^[a-f0-9]{64}$/.test(fingerprint))throw new FinanceError('INVALID_SOURCE');
  const supersedesId=nullableId(value.supersedesId);if(supersedesId===value.id)throw new FinanceError('INVALID_SOURCE');
  const retrievedAt=utcInstant(value.retrievedAt),recordedAt=utcInstant(value.recordedAt);if(retrievedAt>recordedAt)throw new FinanceError('INVALID_SOURCE');
  return Object.freeze({profileId:value.profileId,id:value.id,sourceType,providerRef:nullableText(value.providerRef,128),accountScope:nullableText(value.accountScope,256),externalId:nullableText(value.externalId,256),sourceVersion:safeText(value.sourceVersion,128),observedDate,observedAt,retrievedAt,recordedAt,periodStart,periodEnd,verification:enumValue(value.verification,VERIFICATIONS),status:enumValue(value.status,ACCEPTANCES),coverage:enumValue(value.coverage,COVERAGES),fingerprint,description:safeText(value.description,1024,true),supersedesId,classification});
}
export function validateSourceIdentity(value:unknown):SourceIdentity{
  assertFields(value,['profileId','provider','accountScope','externalId','version','entityKind','targetId']);assertId(value.profileId);assertId(value.targetId);
  return Object.freeze({profileId:value.profileId,provider:safeText(value.provider,128),accountScope:safeText(value.accountScope,256),externalId:safeText(value.externalId,256),version:safeText(value.version,128),entityKind:safeText(value.entityKind,64),targetId:value.targetId});
}
/** Target is intentionally absent: one external identity cannot map to two local targets. */
export function sourceIdentityKey(value:unknown):string{const v=validateSourceIdentity(value);return JSON.stringify([v.profileId,v.provider,v.accountScope,v.externalId,v.version,v.entityKind]);}
