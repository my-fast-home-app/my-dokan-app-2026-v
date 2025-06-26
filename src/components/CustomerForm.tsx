'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { db, auth } from '@/lib/firebase';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import type { Customer } from '@/lib/types';
import { Loader2 } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits.'),
  address: z.string().min(3, 'Address is required.'),
  notes: z.string().optional(),
  password: z.string().optional(),
}).refine(data => {
    // If a password is provided, it must be at least 6 characters.
    return !data.password || data.password.length >= 6;
}, {
    message: 'Password must be at least 6 characters.',
    path: ['password'],
});

type CustomerFormProps = {
  children: React.ReactNode;
  customer?: Customer;
  onSuccess?: () => void;
};

export default function CustomerForm({ children, customer, onSuccess }: CustomerFormProps) {
  const { user: adminUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? '',
      notes: customer?.notes ?? '',
      password: '',
    },
  });
  
  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!adminUser || !auth) {
      toast({ title: 'Error', description: 'You must be logged in as an admin.', variant: 'destructive' });
      return;
    }
    setLoading(true);

    try {
      if (customer) {
        // Edit existing customer
        const cleanedNewPhone = values.phone.replace(/\D/g, '');

        // 1. Update phone number via API if it has changed
        if (cleanedNewPhone !== customer.phone) {
            const phoneResponse = await fetch('/api/admin/update-customer-phone', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    customerId: customer.id,
                    oldPhone: customer.phone,
                    newPhone: cleanedNewPhone,
                }),
            });

            if (!phoneResponse.ok) {
                const errorData = await phoneResponse.json();
                throw new Error(errorData.error || 'Failed to update phone number.');
            }
        }
        
        // 2. Update other customer details in Firestore
        const customerRef = doc(db, 'customers', customer.id);
        const { password, phone, ...otherData } = values; // Exclude password and phone
        await setDoc(customerRef, otherData, { merge: true });

        toast({ title: 'Success', description: 'Customer updated successfully.' });

      } else {
        // Add new customer
        const password = values.password || '123456';
        const cleanedPhone = values.phone.replace(/\D/g, '');
        const customerEmail = `+88${cleanedPhone}@customer.lekhajokha`;
        
        await createUserWithEmailAndPassword(auth, customerEmail, password);
        
        const { password: _password, ...customerData } = values;
        await addDoc(collection(db, 'customers'), {
          ...customerData,
          phone: cleanedPhone,
          userId: adminUser.uid,
          totalBilled: 0,
          totalPaid: 0,
          dueAmount: 0,
        });

        toast({ title: 'Success', description: 'Customer added successfully.' });
      }
      form.reset();
      onSuccess?.();
      setOpen(false);
    } catch (error: any) {
      console.error('Error saving customer: ', error);
      let description = 'একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
      if (error.code === 'auth/email-already-in-use') {
        description = 'এই ফোন নম্বর দিয়ে একজন গ্রাহক আগে থেকেই রেজিস্টার করা আছে।';
      } else if (error.code === 'auth/weak-password') {
        description = 'পাসওয়ার্ডটি দুর্বল। অনুগ্রহ করে অন্তত ৬ অক্ষরের একটি শক্তিশালী পাসওয়ার্ড দিন।';
      } else if (error.message) {
        description = error.message;
      }
      toast({ title: 'ত্রুটি', description, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{customer ? 'Edit Customer' : 'Add New Customer'}</DialogTitle>
          <DialogDescription>
            {customer ? 'Update the details for this customer.' : 'Fill in the details for the new customer.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Rahim Uddin" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. 017..." {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Bazar Road" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {!customer && (
                 <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Password (Optional)</FormLabel>
                        <FormControl>
                            <Input type="password" placeholder="••••••••" {...field} />
                        </FormControl>
                        <FormDescription>
                            Leave blank to set default password to '123456'.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            )}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Pays on time" {...field} disabled={loading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? 'Saving...' : 'Save Customer'}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
