'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { type ShoppingListItem } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';
import { Skeleton } from './ui/skeleton';
import { PlusCircle, Trash2, Loader2, ShoppingCart } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const itemFormSchema = z.object({
  item: z.string().min(1, 'Item name cannot be empty.'),
});

export default function ShoppingListManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const form = useForm<z.infer<typeof itemFormSchema>>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: { item: '' },
  });

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'shopping_list'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ShoppingListItem));
      data.sort((a, b) => b.createdAt.toDate().getTime() - a.createdAt.toDate().getTime());
      setItems(data);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching shopping list:", error);
      toast({ title: "Error", description: "Could not fetch shopping list.", variant: "destructive" });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, toast]);

  const { pendingItems, purchasedItems } = useMemo(() => {
    const pending = items.filter(i => !i.isPurchased);
    const purchased = items.filter(i => i.isPurchased);
    return { pendingItems: pending, purchasedItems: purchased };
  }, [items]);

  const handleAddItem = async (values: z.infer<typeof itemFormSchema>) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'shopping_list'), {
        userId: user.uid,
        item: values.item,
        isPurchased: false,
        createdAt: Timestamp.now(),
      });
      form.reset();
    } catch (error) {
      console.error("Error adding item:", error);
      toast({ title: "Error", description: "Failed to add item.", variant: "destructive" });
    }
  };

  const toggleItemStatus = async (item: ShoppingListItem) => {
    const itemRef = doc(db, 'shopping_list', item.id);
    try {
      await updateDoc(itemRef, { isPurchased: !item.isPurchased });
    } catch (error) {
      console.error("Error updating item status:", error);
      toast({ title: "Error", description: "Failed to update item.", variant: "destructive" });
    }
  };

  const deleteItem = async (itemId: string) => {
    const itemRef = doc(db, 'shopping_list', itemId);
    try {
      await deleteDoc(itemRef);
    } catch (error) {
      console.error("Error deleting item:", error);
      toast({ title: "Error", description: "Failed to delete item.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>বাজারের তালিকা</CardTitle>
        <CardDescription>আপনার প্রয়োজনীয় জিনিসপত্রের তালিকা এখানে যোগ করুন এবং ট্র্যাক করুন।</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={form.handleSubmit(handleAddItem)} className="flex gap-2">
          <Input placeholder="নতুন আইটেম যোগ করুন (যেমন: চাল, ডাল)" {...form.register('item')} />
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
            <span className="hidden sm:inline ml-2">যোগ করুন</span>
          </Button>
        </form>
        {form.formState.errors.item && (
            <p className="text-sm font-medium text-destructive">{form.formState.errors.item.message}</p>
        )}

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 font-semibold">যেগুলো কেনা বাকি</h3>
              <div className="space-y-2">
                {pendingItems.length > 0 ? (
                  pendingItems.map(item => (
                    <div key={item.id} className="flex items-center gap-3 p-2 border rounded-md hover:bg-muted/50">
                      <Checkbox id={`item-${item.id}`} checked={item.isPurchased} onCheckedChange={() => toggleItemStatus(item)} />
                      <label htmlFor={`item-${item.id}`} className="flex-1 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        {item.item}
                      </label>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteItem(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">এই মুহূর্তে কেনার জন্য কিছু নেই।</p>
                )}
              </div>
            </div>

            {purchasedItems.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold">যেগুলো কেনা হয়েছে</h3>
                 <div className="space-y-2">
                    {purchasedItems.map(item => (
                        <div key={item.id} className="flex items-center gap-3 p-2 border rounded-md bg-accent/20 border-accent/30">
                        <Checkbox id={`item-${item.id}`} checked={item.isPurchased} onCheckedChange={() => toggleItemStatus(item)} />
                        <label htmlFor={`item-${item.id}`} className="flex-1 text-sm font-medium leading-none text-muted-foreground line-through peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                            {item.item}
                        </label>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteItem(item.id)}>
                            <Trash2 className="h-4 w-4" />
                        </Button>
                        </div>
                    ))}
                 </div>
              </div>
            )}
            
            {items.length === 0 && !loading && (
                 <div className="text-center py-10 text-muted-foreground">
                    <ShoppingCart className="mx-auto h-12 w-12 text-gray-300"/>
                    <h3 className="mt-2 text-sm font-medium">আপনার বাজারের তালিকা খালি</h3>
                    <p className="mt-1 text-sm text-gray-500">নতুন আইটেম যোগ করতে উপরের ফর্মটি ব্যবহার করুন।</p>
                </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
