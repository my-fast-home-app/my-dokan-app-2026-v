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
      return 'No payments made yet.';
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
      toast({ title: 'Success', description: 'Reminder message generated!' });
    } catch (error) {
      console.error('Error generating message:', error);
      toast({ title: 'Error', description: 'Failed to generate message.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(generatedMessage);
    toast({ title: 'Copied!', description: 'Message copied to clipboard.' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate Reminder Message</CardTitle>
        <CardDescription>
          Use AI to craft a personalized payment reminder for this customer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label htmlFor="ai-notes" className="block text-sm font-medium text-gray-700 mb-1">
            Customer Payment Habits & Notes
          </label>
          <Textarea
            id="ai-notes"
            placeholder="e.g., Usually pays after a phone call. Prefers bKash."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
          />
           <p className="text-xs text-muted-foreground mt-1">These notes are saved with the customer.</p>
        </div>
        <Button onClick={handleGenerateMessage} disabled={loading} className="bg-primary hover:bg-primary/90 text-primary-foreground">
          {loading ? (
            <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Generating...</>
          ) : (
            <><Wand2 className="mr-2 h-4 w-4" /> Generate Message</>
          )}
        </Button>
        {generatedMessage && (
          <div className="space-y-2 pt-4">
            <h4 className="font-semibold">Generated Message:</h4>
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
