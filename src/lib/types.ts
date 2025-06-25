import type { Timestamp } from 'firebase/firestore';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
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
}

export interface Payment {
  id:string;
  customerId: string;
  amount: number;
  date: Timestamp;
  note: string;
  userId: string;
}
