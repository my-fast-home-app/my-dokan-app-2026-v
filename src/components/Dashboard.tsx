'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where, getDocs } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import type { Customer, Payment, Work } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import Image from 'next/image';
import { Button } from './ui/button';
import { useRouter } from 'next/navigation';
import { Users, BellRing, UserPlus, IndianRupee, Briefcase, LineChart, Send, Loader2 } from 'lucide-react';
import CustomerForm from './CustomerForm';
import { useToast } from '@/hooks/use-toast';

export default function Dashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [last30DaysPaid, setLast30DaysPaid] = useState(0);
  const [last7DaysWorks, setLast7DaysWorks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isTestingReminders, setIsTestingReminders] = useState(false);

  useEffect(() => {
    if (!user) {
        setLoading(false);
        return;
    }

    setLoading(true);
    const q = query(collection(db, 'customers'), where('userId', '==', user.uid));
    
    const unsubscribe = onSnapshot(q, async (querySnapshot) => {
      const customersData: Customer[] = [];
      querySnapshot.forEach((doc) => {
        customersData.push({ id: doc.id, ...doc.data() } as Customer);
      });
      setCustomers(customersData);

      if (customersData.length > 0) {
        const paymentPromises = customersData.map(c => getDocs(collection(db, 'customers', c.id, 'payments')));
        const workPromises = customersData.map(c => getDocs(collection(db, 'customers', c.id, 'works')));
        
        const [paymentSnapshotsByCustomer, workSnapshotsByCustomer] = await Promise.all([
            Promise.all(paymentPromises),
            Promise.all(workPromises)
        ]);

        // Payments calculation
        const allPayments: Payment[] = [];
        paymentSnapshotsByCustomer.forEach(paymentSnapshot => {
            paymentSnapshot.forEach(paymentDoc => {
                allPayments.push({ id: paymentDoc.id, ...paymentDoc.data() } as Payment);
            });
        });
        
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const last30DaysSum = allPayments
            .filter(payment => payment.date.toDate() >= thirtyDaysAgo)
            .reduce((sum, payment) => sum + payment.amount, 0);

        setLast30DaysPaid(last30DaysSum);

        // New works calculation
        const allWorks: Work[] = [];
        workSnapshotsByCustomer.forEach(workSnapshot => {
            workSnapshot.forEach(workDoc => {
                allWorks.push({ id: workDoc.id, ...workDoc.data() } as Work);
            });
        });
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const last7DaysCount = allWorks.filter(work => work.date.toDate() >= sevenDaysAgo).length;
        setLast7DaysWorks(last7DaysCount);

      } else {
        setLast30DaysPaid(0);
        setLast7DaysWorks(0);
      }

      setLoading(false);
    }, (error) => {
      console.error("Error fetching dashboard data:", error);
      toast({ title: "Error", description: "Failed to load dashboard data.", variant: "destructive" });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, toast]);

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
  
  const handleTestReminders = async () => {
    setIsTestingReminders(true);
    try {
        const response = await fetch('/api/cron/send-work-reminders');
        const data = await response.json();
        if (response.ok) {
            toast({
                title: 'Test Successful',
                description: data.message || 'Reminder check completed successfully.',
            });
        } else {
            throw new Error(data.details || data.error || 'Failed to trigger reminders.');
        }
    } catch (error: any) {
        toast({
            title: 'Test Failed',
            description: error.message,
            variant: 'destructive',
        });
    } finally {
        setIsTestingReminders(false);
    }
  };

  const shortcuts = [
    { name: 'সকল গ্রাহক', icon: Users, path: '/admin/customers' },
    { name: 'নোটিফিকেশন পাঠান', icon: BellRing, path: '/admin/notifications' },
    { name: 'কাজের তালিকা', icon: Briefcase, path: '/admin/works' },
    { name: 'পেমেন্টের তালিকা', icon: IndianRupee, path: '/admin/payments' },
    { name: 'মাসিক রিপোর্ট', icon: LineChart, path: '/admin/monthly-report' },
  ];

  return (
    <div className="space-y-8">
      {/* Stat Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">মোট গ্রাহক</CardTitle>
            <Image
              src="https://cdn-icons-png.freepik.com/512/13530/13530383.png"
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
            <CardTitle className="text-sm font-medium">মোট বিল</CardTitle>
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
            <CardTitle className="text-sm font-medium">মোট জমা</CardTitle>
            <Image src="https://cdn-icons-png.freepik.com/512/4272/4272841.png" alt="Total Paid" width={24} height={24} unoptimized className="h-6 w-6"/>
          </CardHeader>
          <CardContent>
             {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalPaid)}</div>}
          </CardContent>
        </Card>
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">মোট বকেয়া</CardTitle>
            <Image src="https://cdn-icons-png.freepik.com/512/7325/7325341.png" alt="Total Due" width={24} height={24} unoptimized className="h-6 w-6"/>
          </CardHeader>
          <CardContent>
             {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold text-destructive">{formatCurrency(stats.totalDue)}</div>}
          </CardContent>
        </Card>
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">গত ৩০ দিনে জমা</CardTitle>
            <Image
              src="https://cdn-icons-png.freepik.com/512/6582/6582139.png"
              alt="Last 30 days paid"
              width={24}
              height={24}
              unoptimized
              className="h-6 w-6"
            />
          </CardHeader>
          <CardContent>
             {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold text-green-600">{formatCurrency(last30DaysPaid)}</div>}
          </CardContent>
        </Card>
        <Card className="shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">গত ৭ দিনে নতুন কাজ</CardTitle>
            <Briefcase className="h-6 w-6 text-muted-foreground"/>
          </CardHeader>
          <CardContent>
             {loading ? <Skeleton className="h-8 w-1/2"/> : <div className="text-2xl font-bold">{last7DaysWorks}</div>}
          </CardContent>
        </Card>
      </div>

      {/* Shortcut Access */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>শর্টকাট অ্যাক্সেস (Shortcut Access)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {shortcuts.map((shortcut) => (
            <Button
              key={shortcut.name}
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => router.push(shortcut.path)}
            >
              <shortcut.icon className="h-8 w-8 text-primary" />
              <span>{shortcut.name}</span>
            </Button>
          ))}
          <CustomerForm>
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
            >
              <UserPlus className="h-8 w-8 text-primary" />
              <span>নতুন গ্রাহক যোগ</span>
            </Button>
          </CustomerForm>
           <Button
            variant="outline"
            className="h-24 flex-col gap-2"
            onClick={handleTestReminders}
            disabled={isTestingReminders}
          >
            {isTestingReminders ? (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            ) : (
              <Send className="h-8 w-8 text-primary" />
            )}
            <span>রিমাইন্ডার টেস্ট</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

    
