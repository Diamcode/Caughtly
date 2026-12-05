import type { Role, ToolId } from '@/data/types';

export type ToolCategory = 'assistant' | 'design' | 'engineering' | 'image' | 'productivity';

export type ToolInfo = {
  id: ToolId;
  name: string;
  subtitle: string;
  category: ToolCategory;
};

export const TOOL_CATALOG: ToolInfo[] = [
  { id: 'chatgpt', name: 'ChatGPT', subtitle: 'AI assistant', category: 'assistant' },
  { id: 'claude', name: 'Claude', subtitle: 'AI assistant', category: 'assistant' },
  { id: 'figma', name: 'Figma', subtitle: 'Design tool', category: 'design' },
  { id: 'cursor', name: 'Cursor', subtitle: 'AI code editor', category: 'engineering' },
  { id: 'midjourney', name: 'Midjourney', subtitle: 'Image generation', category: 'image' },
  { id: 'notion', name: 'Notion', subtitle: 'Notes and docs', category: 'productivity' },
  { id: 'linear', name: 'Linear', subtitle: 'Issue tracking', category: 'productivity' },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    subtitle: 'AI code assistant',
    category: 'engineering',
  },
  { id: 'grokbot', name: 'Grok Bot', subtitle: 'AI teammate', category: 'assistant' },
];

export const ROLE_TOOL_DEFAULTS: Record<Role, ToolId[]> = {
  designer: ['figma', 'chatgpt', 'midjourney'],
  engineer: ['cursor', 'github-copilot', 'chatgpt'],
  product: ['chatgpt', 'notion', 'linear'],
  founder: ['chatgpt', 'claude', 'notion'],
  marketing: ['chatgpt', 'claude', 'figma'],
  other: ['chatgpt'],
};

/** Onboarding defaults for one or two roles. Earlier roles keep their order. */
export function defaultToolsForRoles(roles: Role[]): ToolId[] {
  const out: ToolId[] = [];
  for (const role of roles) {
    for (const id of ROLE_TOOL_DEFAULTS[role]) {
      if (!out.includes(id)) out.push(id);
    }
  }
  return out;
}

export function getToolInfo(id: ToolId): ToolInfo | undefined {
  return TOOL_CATALOG.find((tool) => tool.id === id);
}

export type ToolColor = {
  /** Soft wash for chips, card edge, “For you” border */
  tint: string;
  /** Dark brand ink for initials / emphasis on tint */
  ink: string;
};

/** Pastel tool washes — same family as the mood-blob palette */
export const tools: Record<ToolId, ToolColor> = {
  chatgpt: { tint: '#E8F3EA', ink: '#3D6B4F' },
  claude: { tint: '#FFE8D6', ink: '#9A5B2E' },
  figma: { tint: '#FFE8EF', ink: '#9A4570' },
  cursor: { tint: '#EBE4FF', ink: '#5A4A8C' },
  midjourney: { tint: '#D9F0FF', ink: '#3D6A8A' },
  notion: { tint: '#F0EEF0', ink: '#4A4640' },
  linear: { tint: '#E4E8FF', ink: '#3F4A8C' },
  'github-copilot': { tint: '#E8F3EA', ink: '#3D6B4F' },
  grokbot: { tint: '#E7EEF2', ink: '#3E5160' },
};

export function getToolColor(toolId: ToolId): ToolColor {
  return tools[toolId];
}

/** One or two initials for the rounded tool chip */
export function getToolInitials(toolName: string): string {
  const parts = toolName.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return toolName.slice(0, 2).toUpperCase();
}
