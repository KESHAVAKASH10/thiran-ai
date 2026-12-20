export type Scope='review'|'protocol'|'report'|'timeline'|'institution';
export interface Actor {id:string;name:string;roles:('athlete'|'guardian'|'coach'|'administrator')[];ageBand:'minor'|'adult';guardianOf?:string[];organizationIds?:string[];coachVerifiedUntilMs?:number;verificationSource?:string}
export interface Organization {id:string;name:string;verifiedUntilMs:number;verificationSource:string;website:string;region:string;opportunities:{id:string;title:string;sport:string;ageBands:('minor'|'adult')[];accessibility:string[];cost:'free'|'paid'|'unknown'}[]}
/** Implement with authenticated server data. Browser-supplied roles are not authentication. */
export interface TrustProvider {currentActor():Actor|null;actor(id:string):Actor|null;organizations():Organization[]}
export class GuestTrustProvider implements TrustProvider {
 private guest:Actor={id:'local-guest',name:'Guest',roles:['athlete'],ageBand:'minor'};
 currentActor(){return structuredClone(this.guest);}actor(id:string){return id===this.guest.id?this.currentActor():null;}organizations(){return [];}
}
export const copy=<T>(v:T):T=>structuredClone(v);
export function required(value:unknown,max=500):asserts value is string {if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('Enter valid text.');}
export function timestamp(value:number){if(!Number.isFinite(value)||value<0)throw Error('Invalid timestamp.');}
export interface Consent {id:string;subjectId:string;recipientId:string;scopes:Scope[];expiresAt:number;createdAt:number;guardianApprovedBy?:string;revokedAt?:number}
const scopes:Scope[]=['review','protocol','report','timeline','institution'];
export class ConsentRegistry {
 private records=new Map<string,Consent>();
 constructor(readonly trust:TrustProvider=new GuestTrustProvider(),readonly now:()=>number=Date.now){}
 actor(){const actor=this.trust.currentActor();if(!actor)throw Error('Sign in through a trusted identity provider.');return copy(actor);}
 coach(){const actor=this.actor();if(!actor.roles.includes('coach')||actor.ageBand!=='adult'||!actor.verificationSource||!(actor.coachVerifiedUntilMs!>this.now()))throw Error('A currently verified qualified coach is required.');return actor;}
 grant(recipientId:string,permissions:Scope[],expiresAt:number){if(this.records.size>=2000)throw Error('Consent record limit reached.');const actor=this.actor();required(recipientId);const target=this.trust.actor(recipientId);if(!target||target.id===actor.id||!Array.isArray(permissions)||!permissions.length||permissions.some(p=>!scopes.includes(p)))throw Error('Choose an identified recipient and valid permissions.');timestamp(expiresAt);if(expiresAt<=this.now()||expiresAt>this.now()+90*86400000)throw Error('Consent must expire within 90 days.');const value:Consent={id:crypto.randomUUID(),subjectId:actor.id,recipientId,scopes:[...new Set(permissions)],expiresAt,createdAt:this.now()};this.records.set(value.id,value);return copy(value);}
 approveAsGuardian(id:string){const actor=this.actor(),record=this.records.get(id);if(!record||record.revokedAt!==undefined||record.expiresAt<=this.now()||actor.ageBand!=='adult'||!actor.roles.includes('guardian')||!actor.guardianOf?.includes(record.subjectId))throw Error('The linked guardian must approve this active consent.');record.guardianApprovedBy=actor.id;return copy(record);}
 revoke(id:string){const record=this.records.get(id),actor=this.actor();if(!record||actor.id!==record.subjectId&&!actor.guardianOf?.includes(record.subjectId))throw Error('Only the subject or linked guardian can revoke consent.');record.revokedAt=this.now();}
 canRead(subjectId:string,scope:Scope){const actor=this.actor();if(actor.id===subjectId)return true;const subject=this.trust.actor(subjectId);if(!subject)return false;return [...this.records.values()].some(r=>r.subjectId===subjectId&&r.recipientId===actor.id&&r.scopes.includes(scope)&&r.revokedAt===undefined&&r.expiresAt>this.now()&&(subject.ageBand==='adult'||!!r.guardianApprovedBy&&this.trust.actor(r.guardianApprovedBy)?.ageBand==='adult'&&!!this.trust.actor(r.guardianApprovedBy)?.roles.includes('guardian')&&!!this.trust.actor(r.guardianApprovedBy)?.guardianOf?.includes(subjectId)));}
 requireRead(subjectId:string,scope:Scope){if(!this.canRead(subjectId,scope))throw Error('Active scoped consent and required guardian approval are missing.');}
 list(){const actor=this.actor();return copy([...this.records.values()].filter(r=>r.subjectId===actor.id||r.recipientId===actor.id||actor.guardianOf?.includes(r.subjectId)));}
}
