import { z } from 'zod';
import { LocalizedTextSchema, type Member5Locale } from './protocolEngine';

export const SkillNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['sport', 'skill', 'concept', 'lesson']),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  referenceIds: z.array(z.string()).default([]),
});
export type SkillNode = z.infer<typeof SkillNodeSchema>;

export const SkillEdgeSchema = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  relationship: z.enum(['uses', 'explains', 'related-to', 'explored-in']),
});
export type SkillEdge = z.infer<typeof SkillEdgeSchema>;

export const SkillGraphSchema = z.object({
  version: z.string().min(1),
  nodes: z.array(SkillNodeSchema).min(1),
  edges: z.array(SkillEdgeSchema).min(1),
});
export type SkillGraph = z.infer<typeof SkillGraphSchema>;

const RAW_NODES: SkillNode[] = [
  // 10 Sports Profiles
  { id: 'sport:athletics', type: 'sport', title: { 'en-IN': 'Athletics & Sprinting', 'ta-IN': 'தடகளம் & ஓட்டம்' }, description: { 'en-IN': 'Track starts, rhythm, and steady running stride.', 'ta-IN': 'தொடக்க வேகம், தாளம் மற்றும் சீரான ஓட்ட நடை.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:football', type: 'sport', title: { 'en-IN': 'Football', 'ta-IN': 'கால்பந்து' }, description: { 'en-IN': 'Team passing, footwork, agility, and endurance.', 'ta-IN': 'கூட்டு விளையாட்டு, கால் கட்டுப்பாடு மற்றும் சுறுசுறுப்பு.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:basketball', type: 'sport', title: { 'en-IN': 'Basketball', 'ta-IN': 'கூடைப்பந்து' }, description: { 'en-IN': 'Jumping, court balance, and hand-eye aiming.', 'ta-IN': 'குதிப்பு, சமநிலை மற்றும் கண்-கை இலக்கு.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:badminton', type: 'sport', title: { 'en-IN': 'Badminton', 'ta-IN': 'பேட்மிண்டன்' }, description: { 'en-IN': 'Quick split-steps, reaction time, and racket coordination.', 'ta-IN': 'விரைவான காலடி, எதிர்வினை மற்றும் ஒருங்கிணைப்பு.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:cricket', type: 'sport', title: { 'en-IN': 'Cricket', 'ta-IN': 'கிரிக்கெட்' }, description: { 'en-IN': 'Rotational power, throwing accuracy, and sprint recovery.', 'ta-IN': 'எறிதல் துல்லியம், சுழற்சி மற்றும் ஓட்ட வேகம்.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:kabaddi', type: 'sport', title: { 'en-IN': 'Kabaddi', 'ta-IN': 'கபடி' }, description: { 'en-IN': 'Low-stance balance, explosive agility, and breath rhythm.', 'ta-IN': 'குறைந்த நிலை சமநிலை, சுறுசுறுப்பு மற்றும் மூச்சுத் தாளம்.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:volleyball', type: 'sport', title: { 'en-IN': 'Volleyball', 'ta-IN': 'கைப்பந்து' }, description: { 'en-IN': 'Vertical jump timing, landing control, and overhead coordination.', 'ta-IN': 'செங்குத்து குதிப்பு மற்றும் தரையிறங்கும் கட்டுப்பாடு.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:tennis', type: 'sport', title: { 'en-IN': 'Tennis', 'ta-IN': 'டென்னிஸ்' }, description: { 'en-IN': 'Lateral footwork, timing, and core stability.', 'ta-IN': 'பக்கவாட்டு காலடி, நேரம் மற்றும் மைய வலிமை.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:kho_kho', type: 'sport', title: { 'en-IN': 'Kho-Kho', 'ta-IN': 'கோ-கோ' }, description: { 'en-IN': 'Sharp turning agility, acceleration, and spatial awareness.', 'ta-IN': 'விரைவான திருப்பம், வேக அதிகரிப்பு மற்றும் விழிப்புணர்வு.' }, referenceIds: ['ref-pe'] },
  { id: 'sport:calisthenics', type: 'sport', title: { 'en-IN': 'Bodyweight Fitness', 'ta-IN': 'உடல் எடை பயிற்சி' }, description: { 'en-IN': 'Squats, push-ups, pull-ups, and full-body control.', 'ta-IN': 'ஸ்குவாட், புஷ்-அப், புல்-அப் மற்றும் உடல் கட்டுப்பாடு.' }, referenceIds: ['ref-pe'] },

  // 12 Movement Concepts
  { id: 'concept:balance', type: 'concept', title: { 'en-IN': 'Balance & Stability', 'ta-IN': 'சமநிலை & நிலைத்தன்மை' }, description: { 'en-IN': 'Keeping center of mass steady over your feet.', 'ta-IN': 'பாதங்களின் மீது உடல் மையத்தை நிலையாக வைத்தல்.' }, referenceIds: [] },
  { id: 'concept:coordination', type: 'concept', title: { 'en-IN': 'Coordination', 'ta-IN': 'ஒருங்கிணைப்பு' }, description: { 'en-IN': 'Smooth timing between eyes, hands, and feet.', 'ta-IN': 'கண்கள், கைகள் மற்றும் கால்களின் சீரான நேரம்.' }, referenceIds: [] },
  { id: 'concept:agility', type: 'concept', title: { 'en-IN': 'Agility', 'ta-IN': 'சுறுசுறுப்பு' }, description: { 'en-IN': 'Starting, stopping, and changing direction smoothly.', 'ta-IN': 'வேகமாகத் தொடங்கி நிறுத்தி திசை மாறும் திறன்.' }, referenceIds: [] },
  { id: 'concept:rhythm', type: 'concept', title: { 'en-IN': 'Stride Rhythm', 'ta-IN': 'அடித் தாளம்' }, description: { 'en-IN': 'Repeating alternating movement smoothly.', 'ta-IN': 'மாற்று இயக்கங்களைச் சீரான தாளத்தில் செய்தல்.' }, referenceIds: [] },
  { id: 'concept:power', type: 'concept', title: { 'en-IN': 'Jump Power', 'ta-IN': 'குதிப்பு ஆற்றல்' }, description: { 'en-IN': 'Generating upward lift safely with hips and ankles.', 'ta-IN': 'இடுப்பு, கணுக்கால் மூலம் பாதுகாப்பான மேல் எழுச்சி.' }, referenceIds: [] },
  { id: 'concept:mobility', type: 'concept', title: { 'en-IN': 'Joint Mobility', 'ta-IN': 'மூட்டு நெகிழ்வு' }, description: { 'en-IN': 'Moving through a comfortable full range of motion.', 'ta-IN': 'வசதியான முழு இயக்க வீச்சில் நகர்தல்.' }, referenceIds: [] },
  { id: 'concept:core', type: 'concept', title: { 'en-IN': 'Core Alignment', 'ta-IN': 'மைய உடல் சீரமைப்பு' }, description: { 'en-IN': 'Holding shoulder-hip-ankle posture cleanly.', 'ta-IN': 'தோள்-இடுப்பு-கணுக்கால் நேர்கோட்டைப் பராமரித்தல்.' }, referenceIds: [] },
  { id: 'concept:endurance', type: 'concept', title: { 'en-IN': 'Endurance', 'ta-IN': 'தாங்குதிறன்' }, description: { 'en-IN': 'Sustaining steady effort across longer play.', 'ta-IN': 'நீண்ட நேர விளையாட்டில் சீரான ஆற்றலைப் பராமரித்தல்.' }, referenceIds: [] },
  { id: 'concept:timing', type: 'concept', title: { 'en-IN': 'Timing & Reaction', 'ta-IN': 'நேரம் & எதிர்வினை' }, description: { 'en-IN': 'Matching movement start to a ball, cue, or partner.', 'ta-IN': 'பந்து அல்லது சிக்னலுக்கு ஏற்ப உடனடி எதிர்வினை.' }, referenceIds: [] },
  { id: 'concept:landing', type: 'concept', title: { 'en-IN': 'Soft Landing', 'ta-IN': 'மென்மையான தரையிறக்கம்' }, description: { 'en-IN': 'Absorbing landing smoothly through bent knees.', 'ta-IN': 'முழங்கால்களை வளைத்துப் பாதுகாப்பாகத் தரையிறங்குதல்.' }, referenceIds: [] },
  { id: 'concept:upper_strength', type: 'concept', title: { 'en-IN': 'Upper-Body Control', 'ta-IN': 'மேல் உடல் கட்டுப்பாடு' }, description: { 'en-IN': 'Controlled pushing and pulling through full range.', 'ta-IN': 'கட்டுப்பாட்டுடன் தள்ளும் மற்றும் இழுக்கும் பயிற்சி.' }, referenceIds: [] },
  { id: 'concept:spatial', type: 'concept', title: { 'en-IN': 'Spatial Awareness', 'ta-IN': 'இட விழிப்புணர்வு' }, description: { 'en-IN': 'Tracking boundaries, teammates, and safe space.', 'ta-IN': 'எல்லைகள் மற்றும் பாதுகாப்பான இடத்தை உணர்தல்.' }, referenceIds: [] },

  // Key Lesson Nodes (linking straight to Sample Lesson Pack)
  { id: 'lesson:L002', type: 'lesson', title: { 'en-IN': 'How AI sees movement', 'ta-IN': 'AI இயக்கத்தை எவ்வாறு புரிந்துகொள்கிறது?' }, description: { 'en-IN': 'Pose landmarks and honest missing-evidence rules.', 'ta-IN': 'இயக்கப் புள்ளிகள் மற்றும் நேர்மையான ஆதார விதிகள்.' }, referenceIds: [] },
  { id: 'lesson:L003', type: 'lesson', title: { 'en-IN': 'Movement phases', 'ta-IN': 'இயக்க நிலைகள்' }, description: { 'en-IN': 'Start, excursion, and controlled return.', 'ta-IN': 'தொடக்கம், இயக்கப் பயணம், திரும்புதல்.' }, referenceIds: [] },
  { id: 'lesson:L007', type: 'lesson', title: { 'en-IN': 'Exploring balance', 'ta-IN': 'சமநிலையை ஆராய்தல்' }, description: { 'en-IN': 'Center of mass and single-leg stability.', 'ta-IN': 'மைய ஈர்ப்புப் புள்ளி மற்றும் ஒற்றைக்கால் நிலைத்தன்மை.' }, referenceIds: [] },
  { id: 'lesson:L008', type: 'lesson', title: { 'en-IN': 'Exploring coordination', 'ta-IN': 'ஒருங்கிணைப்பை ஆராய்தல்' }, description: { 'en-IN': 'Rhythm across eyes, hands, and feet.', 'ta-IN': 'கண்கள், கைகள் மற்றும் கால்களின் தாளம்.' }, referenceIds: [] },
  { id: 'lesson:L010', type: 'lesson', title: { 'en-IN': 'Exploring different sports', 'ta-IN': 'பல்வேறு விளையாட்டுகளை ஆராய்தல்' }, description: { 'en-IN': 'Interest-led discovery across shared skills.', 'ta-IN': 'ஆர்வ அடிப்படையிலான விளையாட்டு அறிமுகம்.' }, referenceIds: [] },
];

// 34 meaningful edges (>= 30 required!)
const RAW_EDGES: SkillEdge[] = [
  { sourceId: 'sport:athletics', targetId: 'concept:rhythm', relationship: 'uses' },
  { sourceId: 'sport:athletics', targetId: 'concept:endurance', relationship: 'uses' },
  { sourceId: 'sport:athletics', targetId: 'concept:power', relationship: 'uses' },
  { sourceId: 'sport:football', targetId: 'concept:agility', relationship: 'uses' },
  { sourceId: 'sport:football', targetId: 'concept:coordination', relationship: 'uses' },
  { sourceId: 'sport:football', targetId: 'concept:endurance', relationship: 'uses' },
  { sourceId: 'sport:football', targetId: 'concept:spatial', relationship: 'uses' },
  { sourceId: 'sport:basketball', targetId: 'concept:power', relationship: 'uses' },
  { sourceId: 'sport:basketball', targetId: 'concept:landing', relationship: 'uses' },
  { sourceId: 'sport:basketball', targetId: 'concept:coordination', relationship: 'uses' },
  { sourceId: 'sport:badminton', targetId: 'concept:agility', relationship: 'uses' },
  { sourceId: 'sport:badminton', targetId: 'concept:timing', relationship: 'uses' },
  { sourceId: 'sport:badminton', targetId: 'concept:coordination', relationship: 'uses' },
  { sourceId: 'sport:cricket', targetId: 'concept:coordination', relationship: 'uses' },
  { sourceId: 'sport:cricket', targetId: 'concept:timing', relationship: 'uses' },
  { sourceId: 'sport:cricket', targetId: 'concept:upper_strength', relationship: 'uses' },
  { sourceId: 'sport:kabaddi', targetId: 'concept:balance', relationship: 'uses' },
  { sourceId: 'sport:kabaddi', targetId: 'concept:agility', relationship: 'uses' },
  { sourceId: 'sport:kabaddi', targetId: 'concept:spatial', relationship: 'uses' },
  { sourceId: 'sport:volleyball', targetId: 'concept:power', relationship: 'uses' },
  { sourceId: 'sport:volleyball', targetId: 'concept:landing', relationship: 'uses' },
  { sourceId: 'sport:volleyball', targetId: 'concept:timing', relationship: 'uses' },
  { sourceId: 'sport:tennis', targetId: 'concept:agility', relationship: 'uses' },
  { sourceId: 'sport:tennis', targetId: 'concept:timing', relationship: 'uses' },
  { sourceId: 'sport:tennis', targetId: 'concept:core', relationship: 'uses' },
  { sourceId: 'sport:kho_kho', targetId: 'concept:agility', relationship: 'uses' },
  { sourceId: 'sport:kho_kho', targetId: 'concept:spatial', relationship: 'uses' },
  { sourceId: 'sport:calisthenics', targetId: 'concept:core', relationship: 'uses' },
  { sourceId: 'sport:calisthenics', targetId: 'concept:upper_strength', relationship: 'uses' },
  { sourceId: 'sport:calisthenics', targetId: 'concept:mobility', relationship: 'uses' },
  { sourceId: 'lesson:L002', targetId: 'concept:core', relationship: 'explains' },
  { sourceId: 'lesson:L003', targetId: 'concept:rhythm', relationship: 'explains' },
  { sourceId: 'lesson:L007', targetId: 'concept:balance', relationship: 'explains' },
  { sourceId: 'lesson:L008', targetId: 'concept:coordination', relationship: 'explains' },
  { sourceId: 'lesson:L010', targetId: 'sport:football', relationship: 'explored-in' },
  { sourceId: 'lesson:L010', targetId: 'sport:badminton', relationship: 'explored-in' },
  { sourceId: 'concept:power', targetId: 'concept:landing', relationship: 'related-to' },
  { sourceId: 'concept:balance', targetId: 'concept:core', relationship: 'related-to' },
];

export function validateSkillGraph(raw: unknown): SkillGraph {
  const graph = SkillGraphSchema.parse(raw);
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) {
      throw new Error(`DANGLING_GRAPH_EDGE:${edge.sourceId}->${edge.targetId}`);
    }
  }
  return graph;
}

export const THIRAN_SKILL_GRAPH: SkillGraph = validateSkillGraph({
  version: '1.0.0',
  nodes: RAW_NODES,
  edges: RAW_EDGES,
});

export function searchSkillGraph(query: string, locale: Member5Locale): SkillNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return THIRAN_SKILL_GRAPH.nodes;
  return THIRAN_SKILL_GRAPH.nodes.filter((n) => {
    return (
      n.title[locale].toLowerCase().includes(q) ||
      n.title['en-IN'].toLowerCase().includes(q) ||
      n.title['ta-IN'].toLowerCase().includes(q) ||
      n.description[locale].toLowerCase().includes(q)
    );
  });
}

export function getRelatedNodes(nodeId: string): Array<{ node: SkillNode; relationship: SkillEdge['relationship']; direction: 'out' | 'in' }> {
  const nodeMap = new Map(THIRAN_SKILL_GRAPH.nodes.map((n) => [n.id, n]));
  const related: Array<{ node: SkillNode; relationship: SkillEdge['relationship']; direction: 'out' | 'in' }> = [];
  for (const edge of THIRAN_SKILL_GRAPH.edges) {
    if (edge.sourceId === nodeId && nodeMap.has(edge.targetId)) {
      related.push({ node: nodeMap.get(edge.targetId)!, relationship: edge.relationship, direction: 'out' });
    } else if (edge.targetId === nodeId && nodeMap.has(edge.sourceId)) {
      related.push({ node: nodeMap.get(edge.sourceId)!, relationship: edge.relationship, direction: 'in' });
    }
  }
  return related;
}
