'use client';

import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/compat/firestore';
import { db } from '@/lib/firebase';
import { type PersonalTransaction } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { PlusCircle, Edit, Trash2, Wallet, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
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
import { useToast } from '@/hooks/use-toast';
import PersonalTransactionForm from './PersonalTransactionForm';
import ShoppingListManager from './ShoppingListManager';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

export default function PersonalAccountManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [transactions, setTransactions] = useState<PersonalTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('transactions');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    };

    if (activeTab === 'transactions') {
        setLoading(true);
        const q = query(
        collection(db, 'personal_transactions'),
        where('userId', '==', user.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PersonalTransaction));
        data.sort((a, b) => b.date.toDate().getTime() - a.date.toDate().getTime());
        setTransactions(data);
        setLoading(false);
        }, (error) => {
            const permissionError = new FirestorePermissionError({
                path: 'personal_transactions',
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
            console.error("Error fetching personal transactions:", error);
            toast({ title: "Error", description: "Could not fetch personal transactions.", variant: "destructive" });
            setLoading(false);
        });

        return () => unsubscribe();
    }
  }, [user, toast, activeTab]);

  const { 
    totalIncome, 
    totalExpense, 
    balance, 
    incomeTransactions, 
    expenseTransactions,
    last30DaysIncome,
    last30DaysExpense
  } = useMemo(() => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const income = transactions.filter(t => t.type === 'income');
    const expense = transactions.filter(t => t.type === 'expense');

    const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = expense.reduce((sum, t) => sum + t.amount, 0);

    const last30DaysIncome = income
      .filter(t => t.date.toDate() >= thirtyDaysAgo)
      .reduce((sum, t) => sum + t.amount, 0);

    const last30DaysExpense = expense
      .filter(t => t.date.toDate() >= thirtyDaysAgo)
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      incomeTransactions: income,
      expenseTransactions: expense,
      last30DaysIncome,
      last30DaysExpense,
    };
  }, [transactions]);

  const handleDelete = async (transactionId: string) => {
    setIsDeleting(transactionId);
    const transactionRef = doc(db, 'personal_transactions', transactionId);
    deleteDoc(transactionRef)
    .then(() => {
        toast({ title: 'Success', description: 'Transaction deleted.' });
    })
    .catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: transactionRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    })
    .finally(() => {
        setIsDeleting(null);
    });
  };

  const renderTransactionCard = (transaction: PersonalTransaction) => (
    <Card key={transaction.id} className="p-4 flex justify-between items-start hover:bg-muted/50 transition-colors">
      <div className="flex-1">
        <p className="font-semibold">{transaction.description}</p>
        <p className="text-sm text-muted-foreground">{format(transaction.date.toDate(), 'PP')}</p>
      </div>
      <div className="flex flex-col items-end gap-2 ml-4">
        <p className={`font-bold text-lg ${transaction.type === 'income' ? 'text-green-600' : 'text-destructive'}`}>
          {formatCurrency(transaction.amount)}
        </p>
        <div className="flex items-center">
          <PersonalTransactionForm transaction={transaction} type={transaction.type}>
            <Button variant="ghost" size="icon" className="h-8 w-8"><Edit className="h-4 w-4"/></Button>
          </PersonalTransactionForm>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" disabled={isDeleting === transaction.id}>
                {isDeleting === transaction.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete this transaction record. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => handleDelete(transaction.id)}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </Card>
  );

  return (
    <Tabs defaultValue="transactions" onValueChange={setActiveTab}>
        <TabsList className="mb-4">
            <TabsTrigger value="transactions">আয়-ব্যয়</TabsTrigger>
            <TabsTrigger value="shoppingList">বাজারের তালিকা</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
            {loading ? (
                <div className="space-y-4">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-64 w-full" />
                </div>
            ) : (
                <div className="space-y-6">
                    <Card>
                        <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            <CardTitle>ব্যক্তিগত হিসাবের সারসংক্ষেপ</CardTitle>
                            <div className="flex gap-2">
                                <PersonalTransactionForm type="income">
                                <Button><PlusCircle className="mr-2 h-4 w-4" /> নতুন আয়</Button>
                                </PersonalTransactionForm>
                                <PersonalTransactionForm type="expense">
                                <Button variant="destructive"><PlusCircle className="mr-2 h-4 w-4" /> নতুন ব্যয়</Button>
                                </PersonalTransactionForm>
                            </div>
                        </CardHeader>
                        <CardContent>
                        <div className="grid gap-4 md:grid-cols-3">
                            <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">মোট আয়</CardTitle>
                                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent><p className="text-2xl font-bold text-green-600">{formatCurrency(totalIncome)}</p></CardContent>
                            </Card>
                            <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">মোট ব্যয়</CardTitle>
                                <TrendingDown className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent><p className="text-2xl font-bold text-destructive">{formatCurrency(totalExpense)}</p></CardContent>
                            </Card>
                            <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">বর্তমান ব্যালেন্স</CardTitle>
                                <Wallet className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent><p className="text-2xl font-bold">{formatCurrency(balance)}</p></CardContent>
                            </Card>
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">গত ৩০ দিনে আয়</CardTitle>
                                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent><p className="text-2xl font-bold text-green-600">{formatCurrency(last30DaysIncome)}</p></CardContent>
                            </Card>
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">গত ৩০ দিনে ব্যয়</CardTitle>
                                    <TrendingDown className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent><p className="text-2xl font-bold text-destructive">{formatCurrency(last30DaysExpense)}</p></CardContent>
                            </Card>
                        </div>
                        </CardContent>
                    </Card>
                    
                    <div className="grid md:grid-cols-2 gap-6">
                        <Card>
                            <CardHeader><CardTitle>আয়ের তালিকা</CardTitle></CardHeader>
                            <CardContent className="space-y-4 max-h-[500px] overflow-y-auto">
                            {incomeTransactions.length > 0
                                ? incomeTransactions.map(renderTransactionCard)
                                : <p className="text-muted-foreground text-center py-10">কোনো আয়ের হিসাব পাওয়া যায়নি।</p>}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader><CardTitle>ব্যয়ের তালিকা</CardTitle></CardHeader>
                            <CardContent className="space-y-4 max-h-[500px] overflow-y-auto">
                            {expenseTransactions.length > 0
                                ? expenseTransactions.map(renderTransactionCard)
                                : <p className="text-muted-foreground text-center py-10">কোনো ব্যয়ের হিসাব পাওয়া যায়নি।</p>}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}
        </TabsContent>

        <TabsContent value="shoppingList">
            <ShoppingListManager />
        </TabsContent>
    </Tabs>
  );
}
