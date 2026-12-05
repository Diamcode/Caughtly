export type ToolId =
  | 'figma'
  | 'cursor'
  | 'linear'
  | 'notion'
  | 'claude'
  | 'chatgpt'
  | 'github-copilot'
  | 'grokbot';

export type FeedCategory = {
  domain: string;
  value: string;
};

export type Source = {
  toolId: ToolId;
  toolName: string;
  /** Feed is RSS/Atom. Markdown is a server-rendered HTML changelog. */
  kind: 'feed' | 'markdown';
  /** URL the function fetches. */
  url: string;
  /** Page used to resolve entry links. Dated notes store this as source_url. */
  pageUrl?: string;
  /** Hosts allowed on source_url. Protocol must already be https. */
  allowedHosts: readonly string[];
  /** h1 date and h2 title notes that share pageUrl. Claude's article list leaves this unset. */
  datedNotes?: boolean;
  /** Keep an item only when it has this category. Domain is compared case-insensitively. */
  category?: FeedCategory;
  /** Same-host feed pages, including the first. Clamped to MAX_FEED_PAGES. */
  maxPages?: number;
  /** Keep the URL fragment. Grok Bot items share one path and differ by hash. */
  keepFragment?: boolean;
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
  {
    toolId: 'chatgpt',
    toolName: 'ChatGPT',
    kind: 'markdown',
    url: 'https://help.openai.com/en/articles/6825453-chatgpt-release-notes',
    pageUrl: 'https://help.openai.com/en/articles/6825453-chatgpt-release-notes',
    allowedHosts: ['help.openai.com'],
    datedNotes: true,
  },
  {
    toolId: 'github-copilot',
    toolName: 'GitHub Copilot',
    kind: 'feed',
    url: 'https://blog.github.com/changelog/feed/',
    allowedHosts: ['blog.github.com'],
    category: { domain: 'changelog-label', value: 'Copilot' },
    maxPages: 4,
  },
  {
    toolId: 'grokbot',
    toolName: 'Grok Bot',
    kind: 'feed',
    url: 'https://grok.com/product/bot/changelog/rss.xml',
    allowedHosts: ['grok.com'],
    keepFragment: true,
  },
];
