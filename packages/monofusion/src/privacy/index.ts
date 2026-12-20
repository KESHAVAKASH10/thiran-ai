/** Own only session-created resources. Cleanup is idempotent and runs all entries even when one throws. */
export class SessionResources {
 private releases=new Set<()=>void>();
 add(release:()=>void){this.releases.add(release);let active=true;return ()=>{if(!active)return;active=false;this.releases.delete(release);release();};}
 trackStream(stream:MediaStream){return this.add(()=>stream.getTracks().forEach(track=>track.stop()));}
 trackObjectUrl(url:string){return this.add(()=>URL.revokeObjectURL(url));}
 trackWorker(worker:Worker){return this.add(()=>worker.terminate());}
 clear(){const releases=[...this.releases];this.releases.clear();const errors:unknown[]=[];for(const release of releases)try{release();}catch(error){errors.push(error);}return errors;}
 get size(){return this.releases.size;}
}
export const LOCAL_PROCESSING_POLICY=Object.freeze({rawVideoRetention:false,landmarkHistoryPersistence:false,microphoneRequested:false,telemetry:false,identityTemplates:false});
