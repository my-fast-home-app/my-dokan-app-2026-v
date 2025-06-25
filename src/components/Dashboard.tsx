'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Customer } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { PlusCircle, Search } from 'lucide-react';
import CustomerForm from './CustomerForm';
import { useRouter } from 'next/navigation';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import Image from 'next/image';

export default function Dashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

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

  const filteredCustomers = useMemo(() =>
    customers.filter(customer =>
      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.phone.includes(searchTerm)
    ),
  [customers, searchTerm]);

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
      
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <CardTitle className="text-xl">Customers</CardTitle>
            <div className="flex w-full md:w-auto gap-2">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/>
                <Input
                  placeholder="Search by name or phone"
                  className="pl-9"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <CustomerForm>
                <Button className="bg-accent hover:bg-accent/90 text-accent-foreground">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Add Customer
                </Button>
              </CustomerForm>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {loading && Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-3">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
              </Card>
            ))}
            {!loading && filteredCustomers.map(customer => (
              <Card 
                key={customer.id} 
                className="p-4 flex flex-col justify-between hover:shadow-xl hover:border-primary transition-all cursor-pointer"
                onClick={() => router.push(`/admin/customers/${customer.id}`)}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <h3 className="font-bold text-lg font-headline">{customer.name}</h3>
                    <div className={`text-xs font-bold p-1 rounded ${customer.dueAmount > 0 ? 'text-destructive-foreground bg-destructive/80' : 'text-green-800 bg-green-200'}`}>
                      {customer.dueAmount > 0 ? 'DUE' : 'PAID'}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{customer.phone}</p>
                  <p className="text-sm text-muted-foreground truncate">{customer.address}</p>
                </div>
                <div className="mt-4 border-t pt-2">
                  <div className="text-sm">Due: <span className="font-bold">{formatCurrency(customer.dueAmount)}</span></div>
                </div>
              </Card>
            ))}
            {!loading && filteredCustomers.length === 0 && (
              <div className="col-span-full text-center py-10">
                <p className="text-muted-foreground">No customers found.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
