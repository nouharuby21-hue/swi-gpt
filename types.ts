
export interface LoreEntry {
  id: string;
  category: 'Character' | 'World' | 'Timeline' | 'Generic';
  question: string;
  answer: string;
  isSpoiler: boolean;
}

export interface StoryConfig {
  title: string;
  author: string;
  description: string;
  lore: LoreEntry[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}
