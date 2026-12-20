import type {Receipt} from '../types';
import {ExerciseRuntime,type ExerciseKind,type ExerciseOptions} from './index';
type Snapshot=ReturnType<ExerciseRuntime['snapshot']>;
async function database(){return new Promise<IDBDatabase>((resolve,reject)=>{if(typeof indexedDB==='undefined'){reject(Error('INDEXEDDB_UNAVAILABLE'));return;}const r=indexedDB.open('thiran-exercise-checkpoints',1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transact<T>(mode:IDBTransactionMode,action:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await database();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('sessions',mode);const req=action(tx.objectStore('sessions'));let result:T;req.onsuccess=()=>{result=req.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('CHECKPOINT_ABORTED'));});}finally{db.close();}}
/** Explicit opt-in only: counters and bounded event summaries, never frames or skeleton histories. */
export async function saveExercise(snapshot:Snapshot,receipts:Receipt[]=[],options:ExerciseOptions={}){const assessmentOptions:ExerciseOptions={};for(const key of ['dwellFrames','minDurationMs','maxDurationMs','flexionAngle','extensionAngle','angleRules'] as const)if(options[key]!==undefined)Object.assign(assessmentOptions,{[key]:structuredClone(options[key])});new ExerciseRuntime(snapshot.kind,assessmentOptions).restore(snapshot);const value=structuredClone({schemaVersion:1,snapshot,assessmentOptions,receipts:receipts.slice(-100)});await transact('readwrite',s=>s.put(value,snapshot.kind));}
export async function loadExerciseBundle(kind:ExerciseKind):Promise<{snapshot:Snapshot;receipts:Receipt[]}|undefined>{
 const value=await transact<unknown>('readonly',s=>s.get(kind));if(value===undefined)return;
 const v=value as {schemaVersion:number;snapshot:Snapshot;assessmentOptions?:ExerciseOptions;receipts?:Receipt[]};
 if(v.schemaVersion!==1||v.snapshot?.kind!==kind||!Array.isArray(v.snapshot.events))throw Error('INVALID_EXERCISE_CHECKPOINT');
 new ExerciseRuntime(kind,v.assessmentOptions??{}).restore(v.snapshot);
 const receipts=v.receipts??[];const ids=new Set(v.snapshot.events.map(e=>e.id));
 if(!Array.isArray(receipts)||receipts.length>100||receipts.some(r=>!r||!ids.has(r.eventId)||r.protocolId!=='exercise-'+kind||!['mediapipe','synthetic'].includes(r.source)||!Array.isArray(r.observationTimestamps)||r.observationTimestamps.some(t=>!Number.isFinite(t)||t<0)))throw Error('INVALID_EXERCISE_CHECKPOINT');
 return structuredClone({snapshot:v.snapshot,receipts});
}
export async function loadExercise(kind:ExerciseKind){return (await loadExerciseBundle(kind))?.snapshot;}

export async function deleteExercise(kind:ExerciseKind){await transact('readwrite',s=>s.delete(kind));}
