'use client';

import { useState, ChangeEvent, useEffect } from 'react';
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
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import type { Customer } from '@/lib/types';
import { Loader2, Upload } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { ScrollArea } from './ui/scroll-area';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits.'),
  address: z.string().min(3, 'Address is required.'),
  notes: z.string().optional(),
  password: z.string().optional(),
  photo: z.any().optional(),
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
  const [imagePreview, setImagePreview] = useState<string | null>(customer?.photoURL || null);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? '',
      notes: customer?.notes ?? '',
      password: '',
      photo: undefined,
    },
  });

  useEffect(() => {
    if (customer?.photoURL) {
      setImagePreview(customer.photoURL);
    } else {
      setImagePreview(null);
    }
    form.reset({
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? '',
      notes: customer?.notes ?? '',
      password: '',
      photo: undefined,
    });
  }, [customer, form, open]);

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      form.setValue('photo', file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const uploadPhoto = async (file: File): Promise<{url: string, delete_url: string}> => {
    const apiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY;
    if (!apiKey) {
      throw new Error('ImgBB API key is not configured.');
    }

    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();
    if (result.success) {
      return result.data;
    } else {
      throw new Error(result.error?.message || 'Failed to upload image to ImgBB.');
    }
  };
  
  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!adminUser || !auth) {
      toast({ title: 'Error', description: 'You must be logged in as an admin.', variant: 'destructive' });
      return;
    }
    setLoading(true);

    try {
      let photoURL = customer?.photoURL || '';
      let photoDeleteURL = customer?.photoDeleteURL || '';

      if (values.photo) {
          const uploadResult = await uploadPhoto(values.photo);
          photoURL = uploadResult.url;
          photoDeleteURL = uploadResult.delete_url;
      }
      
      if (customer) {
        // Edit existing customer
        const cleanedNewPhone = values.phone.replace(/\D/g, '');
        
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
        
        const customerRef = doc(db, 'customers', customer.id);
        const { password, phone, photo, ...otherData } = values;
        const customerUpdateData = { ...otherData, phone: cleanedNewPhone, photoURL, photoDeleteURL };

        setDoc(customerRef, customerUpdateData, { merge: true }).catch(async (serverError) => {
            const permissionError = new FirestorePermissionError({
                path: customerRef.path,
                operation: 'update',
                requestResourceData: customerUpdateData,
            });
            errorEmitter.emit('permission-error', permissionError);
        });

        toast({ title: 'Success', description: 'Customer updated successfully.' });

      } else {
        // Add new customer
        const password = values.password || '123456';
        const cleanedPhone = values.phone.replace(/\D/g, '');
        const customerEmail = `+88${cleanedPhone}@customer.lekhajokha`;
        
        const userCredential = await createUserWithEmailAndPassword(auth, customerEmail, password);
        const newCustomerId = userCredential.user.uid;
        
        const { password: _password, photo, ...customerDataWithoutPassword } = values;
        const newCustomerData = {
          ...customerDataWithoutPassword,
          id: newCustomerId,
          phone: cleanedPhone,
          userId: adminUser.uid,
          photoURL,
          photoDeleteURL,
          totalBilled: 0,
          totalPaid: 0,
          dueAmount: 0,
        };

        const customerRef = doc(db, 'customers', newCustomerId);
        setDoc(customerRef, newCustomerData).catch(async (serverError) => {
            const permissionError = new FirestorePermissionError({
                path: customerRef.path,
                operation: 'create',
                requestResourceData: newCustomerData,
            });
            errorEmitter.emit('permission-error', permissionError);
        });

        toast({ title: 'Success', description: 'Customer added successfully.' });
      }
      form.reset();
      setImagePreview(null);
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
      <DialogContent className="flex flex-col">
        <DialogHeader className='flex-shrink-0'>
          <DialogTitle>{customer ? 'Edit Customer' : 'Add New Customer'}</DialogTitle>
          <DialogDescription>
            {customer ? 'Update the details for this customer.' : 'Fill in the details for the new customer.'}
          </DialogDescription>
        </DialogHeader>
        <div className='flex-grow overflow-y-auto'>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 h-full flex flex-col">
            <ScrollArea className="pr-6 flex-grow">
              <div className="space-y-4 py-4">
                <div className="flex flex-col items-center gap-4">
                    <Avatar className="h-24 w-24">
                        <AvatarImage src={imagePreview || undefined} alt="Customer photo" />
                        <AvatarFallback>{customer?.name?.substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
                    </Avatar>
                    <FormField
                    control={form.control}
                    name="photo"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel htmlFor="photo-upload" className="cursor-pointer inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">
                            <Upload className="h-4 w-4" />
                            <span>{imagePreview ? 'Change Photo' : 'Upload Photo'}</span>
                        </FormLabel>
                        <FormControl>
                            <Input
                            id="photo-upload"
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={handleImageChange}
                            disabled={loading}
                            />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                </div>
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
              </div>
            </ScrollArea>
            <DialogFooter className="pt-4 flex-shrink-0">
              <Button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? 'Saving...' : 'Save Customer'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
