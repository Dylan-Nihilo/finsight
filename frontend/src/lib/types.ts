export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  isStreaming?: boolean;
  error?: boolean;
}

export interface Source {
  company: string;
  page: number;
}

export interface Document {
  filename: string;
  size_mb: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export type AppStatus =
  | "connecting"
  | "loading-documents"
  | "indexing"
  | "ready"
  | "error";
