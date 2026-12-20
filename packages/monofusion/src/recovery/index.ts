import {ProtocolRuntime} from '../protocol';
import type {Receipt} from '../types';
export interface StoredCheckpoint {schemaVersion:1;sessionId:string;protocolId:string;protocolVersion:string;completed:number;receipts:Receipt[]}
export interface CheckpointStore {put(value:StoredCheckpoint):Promise<void>;get(sessionId:string):Promise<unknown>;delete(sessionId:string):Promise<void>}
/** Explicit construction opts into browser-local persistence; no raw frames or pose history. */
export class IndexedDBCheckpointStore implements CheckpointStore {
 private open(){return new Promise<IDBDatabase>((resolve,reject)=>{if(typeof indexedDB==='undefined'){reject(Error('INDEXEDDB_UNAVAILABLE'));return;}const r=indexedDB.open('thiran-opt-in-checkpoints',1);r.onupgradeneeded=()=>r.result.createObjectStore('sessions',{keyPath:'sessionId'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 private async transaction<T>(mode:IDBTransactionMode,action:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await this.open();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('sessions',mode);const request=action(tx.objectStore('sessions'));let result:T;request.onsuccess=()=>{result=request.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('CHECKPOINT_ABORTED'));});}finally{db.close();}}
 async put(value:StoredCheckpoint){await this.transaction('readwrite',s=>s.put(value));}
 get(id:string){return this.transaction('readonly',s=>s.get(id));}
 async delete(id:string){await this.transaction('readwrite',s=>s.delete(id));}
}
export class RecoveryManager {
 constructor(private runtime:ProtocolRuntime,private sessionId:string=crypto.randomUUID(),private store?:CheckpointStore){}
 interrupt(reason:string){this.runtime.interrupt(reason);}
 checkpoint(){const completed=this.runtime.getReceipts().filter(r=>r.decision==='OBSERVED'||r.decision==='ESTIMATED');return {sessionId:this.sessionId,protocolId:this.runtime.definition.id,protocolVersion:this.runtime.definition.version,completedEventIds:completed.map(r=>r.eventId),lastCompletedTimestampMs:Math.max(0,...completed.flatMap(r=>r.observationTimestamps)),currentState:this.runtime.state};}
 resume(ready:boolean){if(!ready)throw Error('CAPTURE_NOT_READY');this.runtime.resume();}
 snapshot():StoredCheckpoint{return structuredClone({schemaVersion:1,sessionId:this.sessionId,protocolId:this.runtime.definition.id,protocolVersion:this.runtime.definition.version,completed:this.runtime.completed,receipts:this.runtime.getReceipts().filter(r=>r.decision==='OBSERVED'||r.decision==='ESTIMATED')});}
 async saveSnapshot(value:StoredCheckpoint){if(!this.store)throw Error('PERSISTENCE_NOT_ENABLED');if(value.schemaVersion!==1||value.sessionId!==this.sessionId||value.protocolId!==this.runtime.definition.id||value.protocolVersion!==this.runtime.definition.version)throw Error('INVALID_CHECKPOINT');const validator=new ProtocolRuntime(this.runtime.definition);validator.restoreCompleted(value.receipts,value.completed);await this.store.put(structuredClone(value));}
 async save(){const captured=this.snapshot();await this.saveSnapshot(captured);}
 async restore(){if(!this.store)throw Error('PERSISTENCE_NOT_ENABLED');const value=await this.store.get(this.sessionId);if(value===undefined)return false;this.restoreValue(value);return true;}
 restoreValue(value:unknown){const v=value as StoredCheckpoint;if(!v||v.schemaVersion!==1||v.sessionId!==this.sessionId||v.protocolId!==this.runtime.definition.id||v.protocolVersion!==this.runtime.definition.version||!Array.isArray(v.receipts))throw Error('INVALID_CHECKPOINT');this.runtime.restoreCompleted(v.receipts,v.completed);}
 async deleteSession(){if(this.store)await this.store.delete(this.sessionId);this.runtime.clear();}
}
