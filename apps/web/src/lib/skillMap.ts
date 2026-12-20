import type { ContentCatalogAdapter, InterestTag } from '@thiran/contracts';

export type SkillNodeKind = 'sport' | 'skill' | 'lesson';

export interface SkillMapNode {
  id: string;
  kind: SkillNodeKind;
  labelKey: string;
  fallbackLabel: string;
  routeTo: string;
  summaryKey?: string;
}

export interface SkillMapEdge {
  id: string;
  fromId: string;
  toId: string;
  relationKey: string;
  fallbackRelation: string;
}

export interface SkillMapGraph {
  nodes: SkillMapNode[];
  edges: SkillMapEdge[];
  isSampleCatalog: boolean;
}

const INTEREST_SKILLS: InterestTag[] = ['speed', 'agility', 'precision', 'team', 'endurance'];

export function buildSkillMapGraph(catalog: ContentCatalogAdapter): SkillMapGraph {
  const sports = catalog.getSports();
  const lessons = catalog.getLessons();
  const status = catalog.getCatalogStatus();

  const nodes: SkillMapNode[] = [];
  const edges: SkillMapEdge[] = [];
  const addedIds = new Set<string>();

  for (const skill of INTEREST_SKILLS) {
    const id = `skill:${skill}`;
    addedIds.add(id);
    nodes.push({
      id,
      kind: 'skill',
      labelKey: `discover.interests.${skill}`,
      fallbackLabel: skill,
      routeTo: `/discover?interest=${skill}`,
    });
  }

  for (const sport of sports) {
    const sportNodeId = `sport:${sport.id}`;
    if (!addedIds.has(sportNodeId)) {
      addedIds.add(sportNodeId);
      nodes.push({
        id: sportNodeId,
        kind: 'sport',
        labelKey: sport.titleKey,
        fallbackLabel: sport.id,
        summaryKey: sport.subtitleKey,
        routeTo: `/assess?sport=${sport.id}&protocol=${sport.protocolId}`,
      });
    }

    for (const interest of sport.interests) {
      edges.push({
        id: `edge-${sport.id}-${interest}`,
        fromId: sportNodeId,
        toId: `skill:${interest}`,
        relationKey: 'viz.skillMap.usesSkill',
        fallbackRelation: 'uses skill',
      });
    }

    const lesson = lessons.find((l) => l.id === sport.lessonId);
    if (lesson) {
      const lessonNodeId = `lesson:${lesson.id}`;
      if (!addedIds.has(lessonNodeId)) {
        addedIds.add(lessonNodeId);
        nodes.push({
          id: lessonNodeId,
          kind: 'lesson',
          labelKey: lesson.titleKey,
          fallbackLabel: lesson.id,
          summaryKey: lesson.summaryKey,
          routeTo: `/learn?lesson=${lesson.id}`,
        });
      }
      edges.push({
        id: `edge-${sport.id}-lesson-${lesson.id}`,
        fromId: sportNodeId,
        toId: lessonNodeId,
        relationKey: 'viz.skillMap.exploreLesson',
        fallbackRelation: 'explore lesson',
      });
    }
  }

  return {
    nodes,
    edges,
    isSampleCatalog: !status.coachContentConnected,
  };
}

export function resolveSkillNodeById(
  graph: SkillMapGraph,
  nodeId: string
): SkillMapNode | null {
  return graph.nodes.find((n) => n.id === nodeId) ?? null;
}

