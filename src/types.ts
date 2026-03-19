export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: any;
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: any;
  updatedAt: any;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  role: 'user' | 'model';
  content: string;
  createdAt: any;
  metadata?: {
    groundingChunks?: any[];
    imageUrl?: string;
    videoUrl?: string;
    audioUrl?: string;
  };
}
