export type AppTab = 'chat' | 'lessons' | 'provinces' | 'skills' | 'quiz';

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  image?: string;
  fileName?: string;
  fileType?: 'image' | 'pdf' | 'word';
  isError?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  tag: string;
}

export interface QuizHistoryEntry {
  id: string;
  topic: string;
  difficulty: string;
  score: number;
  total: number;
  completedAt: number;
  source: 'ai' | 'sample';
}

export interface AttachedFile {
  file: File;
  preview?: string;
  type: 'image' | 'pdf' | 'word';
}
