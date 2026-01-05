'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, Timestamp } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import type { Work, Payment } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { startOfMonth, endOfMonth, format, subMonths, addMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface MonthlyStats {
  totalBilled: number;
  totalPaid: number;
  dailyData: { date: string; billed: number, paid: number }[];
}

export default function MonthlyReport() {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [stats, setStats] = useState<MonthlyStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      fetchReportData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, currentMonth]);

  const fetchReportData = async () => {
    if (!user) return;
    setLoading(true);
    setStats(null);

    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);

    try {
      // 1. Fetch all customers for the user
      const customersRef = collection(db, 'customers');
      const customersQuery = query(customersRef, where('userId', '==', user.uid));
      const customerSnapshot = await getDocs(customersQuery);
      
      const emptyStats = {
          totalBilled: 0,
          totalPaid: 0,
          dailyData: Array.from({ length: new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate() }, (_, i) => ({
              date: (i + 1).toString(),
              billed: 0,
              paid: 0,
          })),
      };

      if (customerSnapshot.empty) {
          setStats(emptyStats);
          setLoading(false);
          return;
      }

      // 2. Fetch works and payments for each customer
      const workPromises = customerSnapshot.docs.map(doc => getDocs(collection(doc.ref, 'works')));
      const paymentPromises = customerSnapshot.docs.map(doc => getDocs(collection(doc.ref, 'payments')));

      const worksSnapshots = await Promise.all(workPromises);
      const paymentsSnapshots = await Promise.all(paymentPromises);

      const allWorks: Work[] = [];
      worksSnapshots.forEach(snapshot => snapshot.forEach(doc => allWorks.push(doc.data() as Work)));

      const allPayments: Payment[] = [];
      paymentsSnapshots.forEach(snapshot => snapshot.forEach(doc => allPayments.push(doc.data() as Payment)));
      
      // 3. Filter by date range on the client
      const works = allWorks.filter(work => {
          const workDate = work.date.toDate();
          return workDate >= start && workDate <= end;
      });
      const payments = allPayments.filter(payment => {
          const paymentDate = payment.date.toDate();
          return paymentDate >= start && paymentDate <= end;
      });

      const totalBilled = works.reduce((sum, work) => sum + work.amount, 0);
      const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);

      // Aggregate data by day for the chart
      const dailyMap = new Map<string, { billed: number, paid: number }>();
      
      // Initialize all days of the month
      for (let i = 1; i <= new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate(); i++) {
        const dateStr = format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i), 'd');
        dailyMap.set(dateStr, { billed: 0, paid: 0 });
      }

      works.forEach(work => {
        const day = format(work.date.toDate(), 'd');
        const current = dailyMap.get(day) || { billed: 0, paid: 0 };
        dailyMap.set(day, { ...current, billed: current.billed + work.amount });
      });

      payments.forEach(payment => {
        const day = format(payment.date.toDate(), 'd');
        const current = dailyMap.get(day) || { billed: 0, paid: 0 };
        dailyMap.set(day, { ...current, paid: current.paid + payment.amount });
      });

      const dailyData = Array.from(dailyMap.entries()).map(([date, data]) => ({
        date: date,
        billed: data.billed,
        paid: data.paid,
      }));

      setStats({ totalBilled, totalPaid, dailyData });

    } catch (error) {
      console.error("Error fetching monthly report:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div>
            <CardTitle>মাসিক রিপোর্ট (Monthly Report)</CardTitle>
            <CardDescription>View a summary of your business activity for the selected month.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={handlePrevMonth} disabled={loading}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-lg font-semibold w-32 text-center">
              {format(currentMonth, 'MMMM yyyy')}
            </span>
            <Button variant="outline" size="icon" onClick={handleNextMonth} disabled={loading}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
        {!loading && stats && (
          <div className="space-y-8">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>Total Billed This Month</CardTitle></CardHeader>
                <CardContent><p className="text-3xl font-bold">{formatCurrency(stats.totalBilled)}</p></CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Total Paid This Month</CardTitle></CardHeader>
                <CardContent><p className="text-3xl font-bold text-green-600">{formatCurrency(stats.totalPaid)}</p></CardContent>
              </Card>
            </div>
            
            <Card>
              <CardHeader>
                <CardTitle>Daily Activity</CardTitle>
                <CardDescription>Billed vs. Paid amounts for each day of the month.</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.dailyData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'Day of Month', position: 'insideBottom', offset: -5 }}/>
                    <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(value as number)} />
                    <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }} formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="billed" fill="hsl(var(--primary))" name="Billed" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="paid" fill="hsl(var(--accent))" name="Paid" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

          </div>
        )}
        {!loading && !stats && <p>Could not fetch data for this month.</p>}
      </CardContent>
    </Card>
  );
}
