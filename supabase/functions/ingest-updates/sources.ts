export type ToolId = 'figma' | 'cursor' | 'linear' | 'notion' | 'claude';

export type Source = {
  toolId: ToolId;
  toolName: string;
  kind: 'feed' | 'markdown';
  /** URL the function fetches. */
  url: string;
  /** Official page stored on Claude items. Feed items use their own link. */
  pageUrl?: string;
};

export const SOURCES: readonly Source[] = [
  {
    toolId: 'figma',
    toolName: 'Figma',
    kind: 'feed',
    url: 'https://www.figma.com/release-notes/feed/atom.xml',
  },
  {
    toolId: 'cursor',
    toolName: 'Cursor',
    kind: 'feed',
    url: 'https://cursor.com/changelog/rss.xml',
  },
  {
    toolId: 'linear',
    toolName: 'Linear',
    kind: 'feed',
    url: 'https://linear.app/rss/changelog.xml',
  },
  {
    toolId: 'notion',
    toolName: 'Notion',
    kind: 'feed',
    url: 'https://www.notion.com/releases/rss.xml',
  },
  {
    toolId: 'claude',
    toolName: 'Claude',
    kind: 'markdown',
    url: 'https://support.claude.com/en/articles/12138966-release-notes.md',
    pageUrl: 'https://support.claude.com/en/articles/12138966-release-notes',
  },
];
