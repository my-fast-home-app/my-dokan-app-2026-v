import type { Timestamp } from 'firebase/firestore';

export const workStatuses = ['কাজ জমা দেয়া হয়েছে', 'কাজ শুরু করা হয়েছে', 'কাজ সম্পন্ন করা হয়েছে'] as const;
export type WorkStatus = typeof workStatuses[number];

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  photoURL?: string;
  photoDeleteURL?: string;
  totalBilled: number;
  totalPaid: number;
  dueAmount: number;
  userId: string;
  fcmTokens?: string[];
}

export interface Work {
  id: string;
  customerId: string;
  title: string;
  description: string;
  amount: number;
  date: Timestamp;
  userId: string;
  status: WorkStatus;
}

export interface Payment {
  id:string;
  customerId: string;
  amount: number;
  date: Timestamp;
  note: string;
  userId: string;
}

export interface BloodDonor {
  id: string;
  name: string;
  bloodGroup: string;
  phone: string;
  address: string;
  lastDonationDate: Timestamp;
  isAvailable: boolean;
  userId: string;
  totalDonations?: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timestamp: Timestamp;
  read: boolean;
}

export interface PersonalTransaction {
  id: string;
  userId: string;
  type: 'income' | 'expense';
  description: string;
  amount: number;
  date: Timestamp;
}

export interface ShoppingListItem {
  id: string;
  userId: string;
  item: string;
  isPurchased: boolean;
  createdAt: Timestamp;
}
