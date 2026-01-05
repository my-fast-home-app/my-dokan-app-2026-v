'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import { Loader2, Send, Trash2, Bell } from 'lucide-react';
import { sendPushNotificationToAll, deleteSentNotification } from '@/actions/send-notifications';
import { collection, onSnapshot, query, orderBy } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import type { AppNotification } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from './ui/skeleton';

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.'),
  body: z.string().min(1, 'Message body is required.'),
});

export default function NotificationForm() {
    const [loading, setLoading] = useState(false);
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [listLoading, setListLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);
    const { toast } = useToast();

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: { title: '', body: '' },
    });

    useEffect(() => {
        if (!db) return;
        setListLoading(true);
        const q = query(collection(db, 'sent_notifications'), orderBy('timestamp', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const notifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
            setNotifications(notifs);
            setListLoading(false);
        }, (error) => {
            console.error("Error fetching notifications:", error);
            toast({ title: 'Error', description: 'Could not fetch notifications.', variant: 'destructive' });
            setListLoading(false);
        });
        return () => unsubscribe();
    }, [toast]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        setLoading(true);
        try {
            const result = await sendPushNotificationToAll(values);
            if (result.success) {
                toast({ title: 'Success', description: `${result.message} (${result.successCount} sent, ${result.failureCount} failed).` });
                form.reset();
            } else {
                throw new Error(result.message);
            }
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };
    
    const handleDelete = async (notificationId: string) => {
        setIsDeleting(notificationId);
        try {
            const result = await deleteSentNotification(notificationId);
            if (result.success) {
                toast({ title: 'Success', description: result.message });
            } else {
                throw new Error(result.message);
            }
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        } finally {
            setIsDeleting(null);
        }
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>নোটিফিকেশন পাঠান</CardTitle>
                    <CardDescription>যেসকল গ্রাহক নোটিফিকেশন চালু করেছেন, তাদের কাছে বার্তা পাঠান।</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="title"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>শিরোনাম</FormLabel>
                                        <FormControl>
                                            <Input placeholder="যেমন, বিশেষ অফার!" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="body"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>বার্তা</FormLabel>
                                        <FormControl>
                                            <Textarea placeholder="যেমন, আপনার পরবর্তী পেমেন্টে ১০% ছাড়।" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" disabled={loading} className="w-full">
                                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                                {loading ? 'পাঠানো হচ্ছে...' : 'নোটিফিকেশন পাঠান'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>

            <Card className="mt-8">
                <CardHeader>
                    <CardTitle>পূর্ববর্তী নোটিফিকেশন</CardTitle>
                    <CardDescription>আপনার পাঠানো সকল নোটিফিকেশনের তালিকা।</CardDescription>
                </CardHeader>
                <CardContent>
                    {listLoading ? (
                         <div className="space-y-4">
                            <Skeleton className="h-20 w-full" />
                            <Skeleton className="h-20 w-full" />
                            <Skeleton className="h-20 w-full" />
                        </div>
                    ) : notifications.length > 0 ? (
                        <div className="space-y-4">
                            {notifications.map(notif => (
                                <Card key={notif.id} className="p-4 flex justify-between items-start gap-4">
                                    <div className="flex items-start gap-4 flex-1">
                                        <div className="bg-primary/10 text-primary p-2 rounded-full mt-1">
                                            <Bell className="h-5 w-5"/>
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-bold">{notif.title}</p>
                                            <p className="text-sm text-muted-foreground">{notif.body}</p>
                                            {notif.timestamp && (
                                                <p className="text-xs text-muted-foreground mt-2">
                                                    {formatDistanceToNow(notif.timestamp.toDate(), { addSuffix: true })}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive flex-shrink-0" disabled={isDeleting === notif.id}>
                                            {isDeleting === notif.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>আপনি কি নিশ্চিত?</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            এই নোটিফিকেশনটি তালিকা থেকে মুছে ফেলা হবে। এই কাজটি আর ফেরানো যাবে না।
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel>বাতিল করুন</AlertDialogCancel>
                                          <AlertDialogAction onClick={() => handleDelete(notif.id)}>ডিলিট করুন</AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10 text-muted-foreground">
                            <Bell className="mx-auto h-12 w-12 text-gray-300"/>
                            <h3 className="mt-2 text-sm font-medium">এখনও কোনো নোটিফিকেশন পাঠানো হয়নি</h3>
                            <p className="mt-1 text-sm text-gray-500">প্রথম নোটিফিকেশন পাঠাতে উপরের ফর্মটি ব্যবহার করুন।</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </>
    );
}
