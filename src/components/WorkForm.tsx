'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, setDoc, Timestamp, runTransaction } from 'firebase/firestore';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import type { Work } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from './ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const formSchema = z.object({
  title: z.string().min(2, 'Title is required.'),
  description: z.string().optional(),
  amount: z.coerce.number().positive('Amount must be positive.'),
  date: z.date(),
});

type WorkFormProps = {
  children: React.ReactNode;
  customerId: string;
  work?: Work;
  onSuccess?: () => void;
};

export default function WorkForm({ children, customerId, work, onSuccess }: WorkFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: work?.title ?? '',
      description: work?.description ?? '',
      amount: work?.amount ?? 0,
      date: work ? work.date.toDate() : new Date(),
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!user) return;
    setLoading(true);

    try {
        await runTransaction(db, async (transaction) => {
            const customerRef = doc(db, 'customers', customerId);
            const customerDoc = await transaction.get(customerRef);

            if (!customerDoc.exists()) {
                throw "Customer does not exist!";
            }

            const currentData = customerDoc.data();
            let newTotalBilled = currentData.totalBilled;
            
            if (work) {
                // Editing existing work
                const workRef = doc(db, 'customers', customerId, 'works', work.id);
                newTotalBilled = currentData.totalBilled - work.amount + values.amount;
                transaction.set(workRef, {
                    ...values,
                    date: Timestamp.fromDate(values.date),
                    userId: user.uid,
                    customerId,
                });
            } else {
                // Adding new work
                const workRef = doc(collection(db, 'customers', customerId, 'works'));
                newTotalBilled = currentData.totalBilled + values.amount;
                transaction.set(workRef, {
                    ...values,
                    date: Timestamp.fromDate(values.date),
                    userId: user.uid,
                    customerId,
                });
            }
            
            const newDueAmount = newTotalBilled - currentData.totalPaid;
            transaction.update(customerRef, {
                totalBilled: newTotalBilled,
                dueAmount: newDueAmount,
            });
        });

        toast({ title: 'Success', description: `Work entry ${work ? 'updated' : 'added'} successfully.` });
        form.reset({ title: '', description: '', amount: 0, date: new Date() });
        onSuccess?.();
        setOpen(false);
    } catch (error) {
        console.error('Error saving work: ', error);
        toast({ title: 'Error', description: 'Failed to save work entry.', variant: 'destructive' });
    } finally {
        setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{work ? 'Edit Work Entry' : 'Add New Work Entry'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Iron Gate Work" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., 12 ft iron gate welding" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g., 5000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Date</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? (
                            format(field.value, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
              {loading ? 'Saving...' : 'Save Work'}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
