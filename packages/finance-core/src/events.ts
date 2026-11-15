import {FinanceError} from './errors';
import type {DataClassification} from './models';
import {assertFields,assertId,enumValue,financialDate,safeText,utcInstant} from './validation';
import {validateFlow,type Flow} from './flows';
export type EventStatus='DRAFT'|'PROPOSED'|'ACCEPTED'|'POSTED'|'REVERSED'|'DISPUTED'|'REJECTED';
export type FinancialEvent=Readonly<{profileId:string;id:string;type:Flow['type']|'REVERSAL';status:EventStatus;effectiveDate:string;settlementDate:string|null;recordedAt:string;description:string;payload:Flow|Readonly<{type:'REVERSAL';originalEventId:string}>;warnings:readonly string[];sourceIds:readonly string[];reversesEventId:string|null;correctsEventId:string|null;classification:DataClassification}>;
export function validateEvent(raw:unknown):FinancialEvent{
 assertFields(raw,['profileId','id','type','status','effectiveDate','settlementDate','recordedAt','description','payload','warnings','sourceIds','reversesEventId','correctsEventId','classification']);
 assertId(raw.profileId);assertId(raw.id);const status=enumValue(raw.status,['DRAFT','PROPOSED','ACCEPTED','POSTED','REVERSED','DISPUTED','REJECTED']);
 const effectiveDate=financialDate(raw.effectiveDate),settlementDate=raw.settlementDate===null?null:financialDate(raw.settlementDate);
 if(!Array.isArray(raw.sourceIds)||raw.sourceIds.length<1||raw.sourceIds.length>32||new Set(raw.sourceIds).size!==raw.sourceIds.length)throw new FinanceError('INVALID_SOURCE');
 for(const id of raw.sourceIds)assertId(id);
 if(!Array.isArray(raw.warnings)||raw.warnings.length>32)throw new FinanceError('INVALID_RECORD');
 const warnings=Object.freeze(raw.warnings.map(w=>safeText(w,128)));
 for(const key of ['reversesEventId','correctsEventId'] as const){if(raw[key]!==null)assertId(raw[key]);if(raw[key]===raw.id)throw new FinanceError('INVALID_RECORD');}
 let payload:FinancialEvent['payload'];
 if(raw.type==='REVERSAL'){assertFields(raw.payload,['type','originalEventId']);assertId(raw.payload.originalEventId);if(raw.payload.type!=='REVERSAL'||raw.reversesEventId!==raw.payload.originalEventId)throw new FinanceError('INVALID_RECORD');payload=Object.freeze({type:'REVERSAL',originalEventId:raw.payload.originalEventId});}
 else{payload=validateFlow(raw.payload);if(payload.type!==raw.type||raw.reversesEventId!==null)throw new FinanceError('INVALID_RECORD');}
 return Object.freeze({profileId:raw.profileId,id:raw.id,type:payload.type,status,effectiveDate,settlementDate,recordedAt:utcInstant(raw.recordedAt),description:safeText(raw.description,1024,true),payload,warnings,sourceIds:Object.freeze([...raw.sourceIds] as string[]),reversesEventId:raw.reversesEventId as string|null,correctsEventId:raw.correctsEventId as string|null,classification:enumValue(raw.classification,['PRIVATE_FINANCIAL','SYNTHETIC'])});
}
const transitions:Record<EventStatus,readonly EventStatus[]>={DRAFT:['PROPOSED','REJECTED'],PROPOSED:['ACCEPTED','REJECTED','DISPUTED'],ACCEPTED:['POSTED','REJECTED','DISPUTED'],POSTED:['REVERSED','DISPUTED'],DISPUTED:['REVERSED','REJECTED'],REVERSED:[],REJECTED:[]};
export function transitionEvent(event:FinancialEvent,status:EventStatus):FinancialEvent{
 if(!transitions[event.status]?.includes(status))throw new FinanceError('INVALID_TRANSITION');
 return Object.freeze({...event,status});
}
