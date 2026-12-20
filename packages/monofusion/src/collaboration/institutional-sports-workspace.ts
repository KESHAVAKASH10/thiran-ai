import {ConsentRegistry,copy,required} from './shared';
export interface InstitutionGroup {id:string;organizationId:string;name:string;memberIds:string[]}
export class InstitutionalSportsWorkspace {
 private groups=new Map<string,InstitutionGroup>();
 constructor(private access:ConsentRegistry){}
 private administrator(organizationId:string){const actor=this.access.actor(),organization=this.access.trust.organizations().find(o=>o.id===organizationId&&o.verifiedUntilMs>this.access.now()&&!!o.verificationSource);if(actor.ageBand!=='adult'||!actor.roles.includes('administrator')||!actor.organizationIds?.includes(organizationId)||!organization)throw Error('A verified organization and its authorized adult administrator are required.');return actor;}
 createGroup(organizationId:string,name:string){this.administrator(organizationId);required(name,200);if(this.groups.size>=100)throw Error('Group limit reached.');const group={id:crypto.randomUUID(),organizationId,name,memberIds:[]};this.groups.set(group.id,group);return copy(group);}
 enroll(groupId:string,subjectId:string){const group=this.groups.get(groupId);if(!group)throw Error('Group not found.');this.administrator(group.organizationId);this.access.requireRead(subjectId,'institution');if(!this.access.trust.actor(subjectId)?.roles.includes('athlete'))throw Error('Choose a known athlete with consent.');if(group.memberIds.length>=200)throw Error('Group is full.');if(!group.memberIds.includes(subjectId))group.memberIds.push(subjectId);return this.group(groupId);}
 group(id:string){const group=this.groups.get(id);if(!group)throw Error('Group not found.');this.administrator(group.organizationId);return {...copy(group),memberIds:group.memberIds.filter(subject=>this.access.canRead(subject,'institution'))};}
 list(organizationId:string){this.administrator(organizationId);return [...this.groups.values()].filter(g=>g.organizationId===organizationId).map(g=>this.group(g.id));}
 removeMember(groupId:string,subjectId:string){const group=this.groups.get(groupId);if(!group)throw Error('Group not found.');const actor=this.access.actor();if(actor.id!==subjectId&&!actor.guardianOf?.includes(subjectId))this.administrator(group.organizationId);group.memberIds=group.memberIds.filter(id=>id!==subjectId);}
 deleteGroup(id:string){const group=this.groups.get(id);if(!group)throw Error('Group not found.');this.administrator(group.organizationId);this.groups.delete(id);}
}
