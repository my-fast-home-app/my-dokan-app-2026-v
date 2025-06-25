'use client';

import { useState } from 'react';
import { generatePersonalizedReminderMessage } from '@/ai/flows/generate-reminder-message';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Textarea } from './ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Wand2, Copy, RefreshCw } from 'lucide-react';
import type { Customer, Payment } from '@/lib/types';
import { format } from 'date-fns';

type ReminderGeneratorProps = {
  customer: Customer;
  payments: Payment[];
};

export default function ReminderGenerator({ customer, payments }: ReminderGeneratorProps) {
  const [notes, setNotes] = useState(customer.notes || '');
  const [generatedMessage, setGeneratedMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const createPaymentHistorySummary = () => {
    if (payments.length === 0) {
      return 'এখনও কোনো পেমেন্ট করা হয়নি।';
    }
    const history = payments
      .slice(0, 5) // Get latest 5 payments
      .map(p => `Paid ${p.amount} on ${format(p.date.toDate(), 'PP')}`)
      .join('; ');
    return history;
  }

  const handleGenerateMessage = async () => {
    setLoading(true);
    setGeneratedMessage('');
    try {
      const input = {
        customerName: customer.name,
        dueAmount: customer.dueAmount,
        paymentHistory: createPaymentHistorySummary(),
        notes: notes,
      };
      const result = await generatePersonalizedReminderMessage(input);
      setGeneratedMessage(result.reminderMessage);
      toast({ title: 'সাফল্য', description: 'রিমাইন্ডার বার্তা তৈরি হয়েছে!' });
    } catch (error) {
      console.error('Error generating message:', error);
      toast({ title: 'ত্রুটি', description: 'বার্তা তৈরি করতে ব্যর্থ হয়েছে।', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(generatedMessage);
    toast({ title: 'কপি হয়েছে!', description: 'বার্তাটি ক্লিপবোর্ডে কপি করা হয়েছে।' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>রিমাইন্ডার বার্তা তৈরি করুন</CardTitle>
        <CardDescription>
          এই গ্রাহকের জন্য AI ব্যবহার করে একটি ব্যক্তিগত পেমেন্ট রিমাইন্ডার তৈরি করুন।
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label htmlFor="ai-notes" className="block text-sm font-medium text-gray-700 mb-1">
            গ্রাহকের পেমেন্টের অভ্যাস এবং নোট
          </label>
          <Textarea
            id="ai-notes"
            placeholder="যেমন, সাধারণত ফোন কলের পরে পেমেন্ট করে। বিকাশ পছন্দ করে।"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
          />
           <p className="text-xs text-muted-foreground mt-1">এই নোটগুলো গ্রাহকের তথ্যের সাথে সংরক্ষিত থাকে।</p>
        </div>
        <Button onClick={handleGenerateMessage} disabled={loading} className="bg-primary hover:bg-primary/90 text-primary-foreground">
          {loading ? (
            <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> তৈরি হচ্ছে...</>
          ) : (
            <><Wand2 className="mr-2 h-4 w-4" /> বার্তা তৈরি করুন</>
          )}
        </Button>
        {generatedMessage && (
          <div className="space-y-2 pt-4">
            <h4 className="font-semibold">তৈরি করা বার্তা:</h4>
            <div className="p-4 border rounded-md bg-muted relative">
              <p className="whitespace-pre-wrap">{generatedMessage}</p>
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 h-7 w-7"
                onClick={handleCopyToClipboard}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
