'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, getDocs, orderBy, Timestamp } from 'firebase/compat/firestore';
import { db, auth, app } from '@/lib/firebase';
import { useAuth } from '@/components/AuthProvider';
import { signOut, updatePassword } from 'firebase/compat/auth';
import { useRouter } from 'next/navigation';
import type { Customer, Work, Payment, AppNotification, WorkStatus } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { format, formatDistanceToNow } from 'date-fns';
import { LogOut, KeyRound, Loader2, Bell } from 'lucide-react';
import Image from 'next/image';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { sendTelegramMessage } from '@/services/telegram';
import { requestNotificationPermissionAndSaveToken, registerServiceWorker } from '@/lib/fcm-client';
import { getMessaging, onMessage } from 'firebase/messaging';
import BloodDonorList from '@/components/BloodDonorList';
import { Badge } from '@/components/ui/badge';
import UserAppLayout from '@/components/UserAppLayout';

const passwordFormSchema = z.object({
  newPassword: z.string().min(6, 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "পাসওয়ার্ড দুটি মিলছে না।",
  path: ['confirmPassword'],
});

const getStatusVariant = (status: WorkStatus): 'default' | 'secondary' | 'accent' | 'destructive' => {
    switch (status) {
        case 'কাজ শুরু করা হয়েছে':
            return 'secondary';
        case 'কাজ জমা দেয়া হয়েছে':
            return 'default';
        case 'কাজ সম্পন্ন করা হয়েছে':
            return 'accent';
        default:
            return 'secondary';
    }
};

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [view, setView] = useState('overview');

  const passwordForm = useForm<z.infer<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const paymentFormSchema = z.object({
    amount: z.coerce
      .number({ invalid_type_error: 'দয়া করে একটি বৈধ সংখ্যা লিখুন।' })
      .positive('টাকার পরিমাণ অবশ্যই ০ এর বেশি হতে হবে।')
      .max(customer?.dueAmount ?? Infinity, `বকেয়ার চেয়ে বেশি টাকা দেয়া যাবে না। সর্বোচ্চ পরিমাণ ${formatCurrency(customer?.dueAmount ?? 0)}।`),
  });

  const paymentForm = useForm<z.infer<typeof paymentFormSchema>>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      amount: 0,
    },
  });

  useEffect(() => {
    if (customer && customer.dueAmount > 0) {
      paymentForm.setValue('amount', customer.dueAmount);
    }
  }, [customer, paymentForm, isPaymentDialogOpen]);

  const onPaymentSubmit = (values: z.infer<typeof paymentFormSchema>) => {
    handleBkashPayment(values.amount);
  };

  useEffect(() => {
    registerServiceWorker();
    if (customer) {
        requestNotificationPermissionAndSaveToken(customer.id);
    }
    let unsubscribe: (() => void) | undefined;
    if (app && 'Notification' in window && Notification.permission === 'granted') {
        const messaging = getMessaging(app);
        unsubscribe = onMessage(messaging, (payload) => {
            console.log('Foreground message received.', payload);
            toast({
                title: payload.notification?.title,
                description: payload.notification?.body,
            });
        });
    }
    return () => {
        if (unsubscribe) unsubscribe();
    };
  }, [customer, toast]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !user.email) {
      setLoading(false);
      return;
    }

    const fetchCustomerData = async () => {
      setLoading(true);
      setError(null);
      try {
        const userEmail = user.email;
        if (!userEmail || !userEmail.startsWith('+88') || !userEmail.endsWith('@customer.lekhajokha')) {
          setError('এটি একটি বৈধ গ্রাহক অ্যাকাউন্ট নয়।');
          setLoading(false);
          return;
        }

        const customerPhone = userEmail.substring(3, userEmail.indexOf('@'));
        const q = query(collection(db, 'customers'), where('phone', '==', customerPhone));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          setError('এই ফোন নম্বরের জন্য কোনো অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে সহায়তার জন্য যোগাযোগ করুন।');
          setLoading(false);
          return;
        }

        const customerDoc = querySnapshot.docs[0];
        const customerData = { id: customerDoc.id, ...customerDoc.data() } as Customer;
        
        const unsubCustomer = onSnapshot(doc(db, 'customers', customerData.id), (doc) => {
            setCustomer({ id: doc.id, ...doc.data() } as Customer);
        });

        const worksQuery = query(collection(db, 'customers', customerData.id, 'works'), orderBy('date', 'desc'));
        const unsubWorks = onSnapshot(worksQuery, (snapshot) => {
          setWorks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Work)));
        });

        const paymentsQuery = query(collection(db, 'customers', customerData.id, 'payments'), orderBy('date', 'desc'));
        const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
          setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment)));
        });

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const sevenDaysAgoTimestamp = Timestamp.fromDate(sevenDaysAgo);

        const notificationsQuery = query(
            collection(db, 'customers', customerData.id, 'notifications'),
            where('timestamp', '>=', sevenDaysAgoTimestamp),
            orderBy('timestamp', 'desc')
        );
        const unsubNotifications = onSnapshot(notificationsQuery, (snapshot) => {
            const fetchedNotifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
            setNotifications(fetchedNotifications);
        });
        
        setLoading(false);
        return () => {
          unsubCustomer();
          unsubWorks();
          unsubPayments();
          unsubNotifications();
        };

      } catch (e) {
        console.error("Error fetching customer data:", e);
        setError('আপনার ডেটা আনতে ব্যর্থ হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।');
        setLoading(false);
      }
    };
    fetchCustomerData();
  }, [user, authLoading]);

  const handleSignOut = async () => {
    if (auth) {
      if (customer) {
        const message = `*👋 গ্রাহক লগআউট*\n\n*👤 নাম:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\nএই গ্রাহক এইমাত্র সিস্টেম থেকে লগআউট করেছেন।`;
        await sendTelegramMessage(message);
      } else if (user) {
        await sendTelegramMessage(`*👋 গ্রাহক লগআউট*\n\nএকজন গ্রাহক (\`${user.email}\`) এইমাত্র সিস্টেম থেকে লগআউট করেছেন।`);
      }
      await signOut(auth);
    }
    router.push('/login');
  };

  const handlePasswordChange = async (values: z.infer<typeof passwordFormSchema>) => {
    if (!user || !customer) {
      toast({ title: 'ত্রুটি', description: 'আপনি লগইন করেননি।', variant: 'destructive' });
      return;
    }
    try {
      await updatePassword(user, values.newPassword);
      toast({ title: 'সফল', description: 'আপনার পাসওয়ার্ড আপডেট করা হয়েছে।' });
      const message = `*🔑 পাসওয়ার্ড পরিবর্তন*\n\n*👤 নাম:* ${customer.name}\n*📞 ফোন:* \`+88${customer.phone}\`\n\nএই গ্রাহক এইমাত্র তার পাসওয়ার্ড পরিবর্তন করেছেন।`;
      await sendTelegramMessage(message);
      passwordForm.reset();
      setIsPasswordDialogOpen(false);
    } catch (error: any) {
      let description = 'পাসওয়ার্ড আপডেট করতে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।';
      if (error.code === 'auth/requires-recent-login') {
        description = 'এটি একটি নিরাপত্তা-সংবেদনশীল কাজ। পাসওয়ার্ড পরিবর্তন করার আগে অনুগ্রহ করে সাইন আউট করে আবার সাইন ইন করুন।';
      }
      toast({ title: 'ত্রুটি', description, variant: 'destructive' });
    }
  };

  const handleBkashPayment = async (amount: number) => {
    if (!customer || amount <= 0) return;
    setIsPaying(true);
    try {
      const response = await fetch('/api/bkash/initiate-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amount,
          customerPhone: customer.phone,
          invoiceId: `inv-${customer.id}-${Date.now()}`
        })
      });
      const data = await response.json();
      if (response.ok && data.bkashURL) {
        window.location.href = data.bkashURL;
      } else {
        throw new Error(data.error || 'Failed to initiate bKash payment.');
      }
    } catch (error: any) {
      toast({ title: 'পেমেন্ট ত্রুটি', description: error.message, variant: 'destructive' });
      setIsPaying(false);
    }
  };

  if (loading || authLoading) {
    return (
       <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-16 h-16 border-4 border-primary border-solid border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
     return (
      <div className="container mx-auto p-4 sm:p-6 lg:p-8 text-center">
        <Card className="max-w-md mx-auto mt-10">
            <CardHeader> <CardTitle className="text-destructive">অ্যাক্সেস ত্রুটি</CardTitle> </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">{error}</p>
                <Button onClick={handleSignOut} className="mt-6">
                    <LogOut className="mr-2 h-4 w-4" /> লগইন পেজে যান
                </Button>
            </CardContent>
        </Card>
      </div>
    );
  }

  if (!customer) return null;

  const renderContent = () => {
    switch (view) {
      case 'overview':
        return (
          <Card>
            <CardHeader>
                <CardTitle>অ্যাকাউন্টের সারসংক্ষেপ</CardTitle>
                <CardDescription>আপনার অ্যাকাউন্টের অবস্থার একটি দ্রুত পর্যালোচনা।</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-3">
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">মোট বিল</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/18096/18096271.png" alt="Total Billed" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{formatCurrency(customer.totalBilled)}</div></CardContent>
                    </Card>
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">মোট পরিশোধ</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/4272/4272841.png" alt="Total Paid" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold text-green-600">{formatCurrency(customer.totalPaid)}</div></CardContent>
                    </Card>
                    <Card className="shadow-md">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">মোট বকেয়া</CardTitle>
                            <Image src="https://cdn-icons-png.freepik.com/512/7325/7325341.png" alt="Total Due" width={24} height={24} unoptimized className="h-6 w-6"/>
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold text-destructive">{formatCurrency(customer.dueAmount)}</div></CardContent>
                    </Card>
                </div>
                {customer.dueAmount > 0 && (
                <div className="mt-6 text-center">
                    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
                        <DialogTrigger asChild>
                            <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground">
                                বকেয়া পরিশোধ করুন
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>বকেয়া পরিশোধ করুন</DialogTitle>
                                <DialogDescription>
                                    আপনার বর্তমান বকেয়া {formatCurrency(customer.dueAmount)}। কত টাকা পেমেন্ট করতে চান তা লিখুন।
                                </DialogDescription>
                            </DialogHeader>
                            <Form {...paymentForm}>
                                <form onSubmit={paymentForm.handleSubmit(onPaymentSubmit)} className="space-y-4 py-4">
                                    <FormField
                                        control={paymentForm.control}
                                        name="amount"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>টাকার পরিমাণ</FormLabel>
                                                <FormControl>
                                                    <Input type="number" step="any" placeholder="টাকার পরিমাণ" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <DialogFooter>
                                        <Button type="submit" className="w-full" disabled={isPaying}>
                                            {isPaying ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> প্রসেসিং হচ্ছে...</>) : (`বিকাশ-এ পেমেন্ট করুন`)}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
                )}
            </CardContent>
          </Card>
        );
      case 'work':
        return (
          <Card>
            <CardHeader><CardTitle>কাজের ইতিহাস</CardTitle></CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>তারিখ</TableHead>
                            <TableHead>বিবরণ</TableHead>
                            <TableHead>স্ট্যাটাস</TableHead>
                            <TableHead className="text-right">পরিমাণ</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {works.map(work => (
                            <TableRow key={work.id}>
                                <TableCell>{format(work.date.toDate(), 'PP')}</TableCell>
                                <TableCell className="font-medium">{work.title}</TableCell>
                                <TableCell>
                                    {work.status && <Badge variant={getStatusVariant(work.status)}>{work.status}</Badge>}
                                </TableCell>
                                <TableCell className="text-right font-medium">{formatCurrency(work.amount)}</TableCell>
                            </TableRow>
                        ))}
                        {works.length === 0 && (<TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-10">কোনো কাজের ইতিহাস পাওয়া যায়নি।</TableCell></TableRow>)}
                    </TableBody>
                </Table>
            </CardContent>
          </Card>
        );
      case 'payments':
        return (
          <Card>
            <CardHeader><CardTitle>পেমেন্টের ইতিহাস</CardTitle></CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>তারিখ</TableHead>
                            <TableHead>নোট</TableHead>
                            <TableHead className="text-right">পরিমাণ</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {payments.map(payment => (
                            <TableRow key={payment.id}>
                                <TableCell>{format(payment.date.toDate(), 'PP')}</TableCell>
                                <TableCell>{payment.note || '-'}</TableCell>
                                <TableCell className="text-right font-medium text-green-600">{formatCurrency(payment.amount)}</TableCell>
                            </TableRow>
                        ))}
                        {payments.length === 0 && (<TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-10">কোনো পেমেন্টের ইতিহাস পাওয়া যায়নি।</TableCell></TableRow>)}
                    </TableBody>
                </Table>
            </CardContent>
          </Card>
        );
      case 'notifications':
        return (
          <Card>
            <CardHeader>
                <CardTitle>নোটিফিকেশন</CardTitle>
                <CardDescription>এখানে আপনার গত ৭ দিনের নোটিফিকেশনগুলো রয়েছে।</CardDescription>
            </CardHeader>
            <CardContent>
                {notifications.length > 0 ? (
                    <div className="space-y-4">
                        {notifications.map(notif => (
                            <div key={notif.id} className="p-4 border rounded-md flex items-start gap-4 hover:bg-muted/50">
                                <div className="bg-primary/10 text-primary p-2 rounded-full mt-1">
                                    <Bell className="h-5 w-5"/>
                                </div>
                                <div>
                                    <p className="font-bold">{notif.title}</p>
                                    <p className="text-sm text-muted-foreground">{notif.body}</p>
                                    <p className="text-xs text-muted-foreground mt-2">
                                        {formatDistanceToNow(notif.timestamp.toDate(), { addSuffix: true })}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-10 text-muted-foreground">
                        <Bell className="mx-auto h-12 w-12 text-gray-300"/>
                        <h3 className="mt-2 text-sm font-medium">এখনও কোনো নোটিফিকেশন নেই</h3>
                        <p className="mt-1 text-sm text-gray-500">আপনার কোনো নতুন নোটিফিকেশন নেই।</p>
                    </div>
                )}
            </CardContent>
          </Card>
        );
      case 'bloodDonors':
        return <BloodDonorList isReadOnly adminId={customer.userId} />;
      default:
        return null;
    }
  };

  return (
    <>
      <UserAppLayout
        user={user}
        customer={customer}
        onSignOut={handleSignOut}
        onPasswordChangeClick={() => setIsPasswordDialogOpen(true)}
        onViewChange={setView}
        activeView={view}
      >
        {renderContent()}
      </UserAppLayout>
      
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
              <DialogTitle>আপনার পাসওয়ার্ড পরিবর্তন করুন</DialogTitle>
              <DialogDescription> নিচে আপনার নতুন পাসওয়ার্ড দিন এবং নিশ্চিত করুন। </DialogDescription>
          </DialogHeader>
          <Form {...passwordForm}>
              <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4 py-4">
                <FormField
                    control={passwordForm.control}
                    name="newPassword"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>নতুন পাসওয়ার্ড</FormLabel>
                        <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                <FormField
                    control={passwordForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>নতুন পাসওয়ার্ড নিশ্চিত করুন</FormLabel>
                        <FormControl>
                        <Input type="password" placeholder="••••••••" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                <DialogFooter>
                    <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                    {passwordForm.formState.isSubmitting ? 'সংরক্ষণ করা হচ্ছে...' : 'পাসওয়ার্ড সংরক্ষণ করুন'}
                    </Button>
                </DialogFooter>
              </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
