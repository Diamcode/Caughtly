export type ToolId = 'figma' | 'cursor' | 'linear' | 'notion' | 'claude';

export type Source = {
  toolId: ToolId;
  toolName: string;
  kind: 'feed' | 'markdown';
  /** URL the function fetches. */
  url: string;
  /** Page used to resolve Claude entry links. Feed items use their own link. */
  pageUrl?: string;
  /** Hosts allowed on source_url. Protocol must already be https. */
  allowedHosts: readonly string[];
};

export const SOURCES: readonly Source[] = [
  {
    toolId: 'figma',
    toolName: 'Figma',
    kind: 'feed',
    url: 'https://www.figma.com/release-notes/feed/atom.xml',
    allowedHosts: ['www.figma.com', 'figma.com'],
  },
  {
    toolId: 'cursor',
    toolName: 'Cursor',
    kind: 'feed',
    url: 'https://cursor.com/changelog/rss.xml',
    allowedHosts: ['cursor.com', 'www.cursor.com'],
  },
  {
    toolId: 'linear',
    toolName: 'Linear',
    kind: 'feed',
    url: 'https://linear.app/rss/changelog.xml',
    allowedHosts: ['linear.app'],
  },
  {
    toolId: 'notion',
    toolName: 'Notion',
    kind: 'feed',
    url: 'https://www.notion.com/releases/rss.xml',
    allowedHosts: ['www.notion.com', 'notion.com'],
  },
  {
    toolId: 'claude',
    toolName: 'Claude',
    kind: 'markdown',
    url: 'https://claude.com/changelog',
    pageUrl: 'https://claude.com/changelog',
    allowedHosts: ['claude.com'],
  },
];
