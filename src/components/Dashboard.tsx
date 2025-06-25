'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Customer } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import Image from 'next/image';

export default function Dashboard() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const q = query(collection(db, 'customers'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const customersData: Customer[] = [];
      querySnapshot.forEach((doc) => {
        customersData.push({ id: doc.id, ...doc.data() } as Customer);
      });
      setCustomers(customersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const stats = useMemo(() => {
    const totalDue = customers.reduce((acc, customer) => acc + (customer.dueAmount ?? 0), 0);
    const totalBilled = customers.reduce((acc, customer) => acc + (customer.totalBilled ?? 0), 0);
    const totalPaid = customers.reduce((acc, customer) => acc + (customer.totalPaid ?? 0), 0);

    return {
      totalCustomers: customers.length,
      totalDue,
      totalBilled,
      totalPaid,
    }
  }, [customers]);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Image
              src="https://cdn-icons-gif.freepik.com/10051/10051272.gif"
              alt="Total Customers"
              width={24}
              height={24}
              unoptimized
              className="h-6 w-6"
            />
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold">{stats.totalCustomers}</div>}
          </CardContent>
        </Card>
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Billed</CardTitle>
            <Image
              src="https://cdn-icons-png.freepik.com/512/18096/18096271.png"
              alt="Total Billed"
              width={24}
              height={24}
              unoptimized
              className="h-6 w-6"
            />
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold">{formatCurrency(stats.totalBilled)}</div>}
          </CardContent>
        </Card>
         <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
            <Image
              src="https://cdn-icons-png.freepik.com/512/4272/4272841.png"
              alt="Total Paid"
              width={24}
              height={24}
              unoptimized
              className="h-6 w-6"
            />
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalPaid)}</div>}
          </CardContent>
        </Card>
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Due</CardTitle>
            <Image
              src="https://cdn-icons-png.freepik.com/512/7325/7325341.png"
              alt="Total Due"
              width={24}
              height={24}
              unoptimized
              className="h-6 w-6"
            />
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold text-destructive">{formatCurrency(stats.totalDue)}</div>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
