import type { ContentCatalogAdapter, LessonEntry, SportCatalogEntry } from '@thiran/contracts';
import { EXAMPLE_LESSONS, EXAMPLE_SPORTS_CATALOG } from './sampleData';

export class TeamCatalogAdapter implements ContentCatalogAdapter {
  getSports(): SportCatalogEntry[] {
    return EXAMPLE_SPORTS_CATALOG;
  }

  getLessons(): LessonEntry[] {
    return EXAMPLE_LESSONS;
  }

  getLessonById(id: string): LessonEntry | undefined {
    return EXAMPLE_LESSONS.find((lesson) => lesson.id === id);
  }

  getProtocolNameKey(protocolId: string): string {
    return `protocols.${protocolId}`;
  }

  getCatalogStatus(): {
    source: 'team_curated_example' | 'connected_cms';
    coachContentConnected: boolean;
  } {
    return {
      source: 'team_curated_example',
      coachContentConnected: false,
    };
  }
}

export const contentCatalogAdapter = new TeamCatalogAdapter();
