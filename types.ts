export interface LanguageOption {
  id: string;
  name: string;
  flag: string;
  voiceName: string;
}

export enum ProficiencyLevel {
  Beginner = 'Beginner',
  Intermediate = 'Intermediate',
  Advanced = 'Advanced',
}

export interface TopicOption {
  id: string;
  label: string;
  icon: string;
}

export interface TranscriptMessage {
  id: string;
  source: 'user' | 'ai';
  text: string;
  timestamp: number;
  isFinal: boolean;
}

export const LANGUAGES: LanguageOption[] = [
  { id: 'Spanish', name: 'Spanish', flag: '🇪🇸', voiceName: 'Puck' },
  { id: 'French', name: 'French', flag: '🇫🇷', voiceName: 'Charon' },
  { id: 'German', name: 'German', flag: '🇩🇪', voiceName: 'Fenrir' },
  { id: 'Japanese', name: 'Japanese', flag: '🇯🇵', voiceName: 'Kore' },
  { id: 'English', name: 'English', flag: '🇺🇸', voiceName: 'Zephyr' },
];

export const TOPICS: TopicOption[] = [
  { id: 'daily_life', label: 'Daily Life', icon: '☕' },
  { id: 'travel', label: 'Travel & Directions', icon: '✈️' },
  { id: 'food', label: 'Food & Dining', icon: '🍔' },
  { id: 'hobbies', label: 'Hobbies & Interests', icon: '🎨' },
  { id: 'business', label: 'Business & Work', icon: '💼' },
];
