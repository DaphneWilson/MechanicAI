export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  engine?: string;
  vin?: string;
  licensePlate?: string;
  nickname?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: any;
  vehicles?: Vehicle[];
  bookmarks?: Bookmark[];
}

export interface Bookmark {
  id: string;
  vehicleId: string;
  manualId: string;
  sectionId: string;
  title: string;
  vehicleName: string;
  createdAt: any;
}

export interface ManualSection {
  id: string;
  title: string;
  content: string;
  isBookmarked?: boolean;
  notes?: string;
}

export interface QuickSpec {
  category: string;
  label: string;
  value: string;
  unit?: string;
}

export interface TSB {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  date: string;
}

export interface Recall {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  date: string;
}

export interface Manual {
  id: string;
  make: string;
  model: string;
  year: number;
  sections: ManualSection[];
  quickSpecs?: QuickSpec[];
  tsbs?: TSB[];
  recalls?: Recall[];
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
