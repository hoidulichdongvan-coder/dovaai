export interface Message {
  role: 'user' | 'model';
  content: string;
}

export type AssistantMode = 'tourism' | 'restaurant' | 'marketing';

export interface Booking {
  id: string;
  customerName: string;
  guests: number;
  time: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  notes?: string;
}
