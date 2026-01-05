'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import type { Customer } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Search, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import CustomerForm from './CustomerForm';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

export default function CustomerList() {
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
      customersData.sort((a, b) => a.name.localeCompare(b.name));
      setCustomers(customersData);
      setLoading(false);
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: 'customers',
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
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

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <CardTitle className="text-xl">All Customers</CardTitle>
          <div className="flex w-full md:w-auto items-center gap-2">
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
                <UserPlus className="mr-2 h-4 w-4" />
                Add New Customer
              </Button>
            </CustomerForm>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading && Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-3">
              <div className="flex items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2">
                    <Skeleton className="h-4 w-[150px]" />
                    <Skeleton className="h-4 w-[100px]" />
                </div>
              </div>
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
                <div className="flex items-center gap-4">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={customer.photoURL} alt={customer.name} />
                    <AvatarFallback>{customer.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-bold text-lg font-headline">{customer.name}</h3>
                    <p className="text-sm text-muted-foreground">{customer.phone}</p>
                  </div>
                   <div className={`ml-auto text-xs font-bold p-1 rounded ${customer.dueAmount > 0 ? 'text-destructive-foreground bg-destructive/80' : 'text-green-800 bg-green-200'}`}>
                    {customer.dueAmount > 0 ? 'DUE' : 'PAID'}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-2 truncate">{customer.address}</p>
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
  );
}
