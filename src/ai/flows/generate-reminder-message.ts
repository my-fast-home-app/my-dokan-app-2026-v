// src/ai/flows/generate-reminder-message.ts
'use server';

/**
 * @fileOverview Generates a personalized customer payment reminder message.
 *
 * - generatePersonalizedReminderMessage - A function that generates a personalized reminder message.
 * - GeneratePersonalizedReminderMessageInput - The input type for the generatePersonalizedReminderMessage function.
 * - GeneratePersonalizedReminderMessageOutput - The return type for the generatePersonalizedReminderMessage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GeneratePersonalizedReminderMessageInputSchema = z.object({
  customerName: z.string().describe('The name of the customer.'),
  dueAmount: z.number().describe('The amount the customer owes.'),
  paymentHistory: z.string().describe('A summary of the customer\'s payment history.'),
  notes: z.string().describe('Any notes about the customer, their payment habits, or special circumstances.'),
});
export type GeneratePersonalizedReminderMessageInput = z.infer<
  typeof GeneratePersonalizedReminderMessageInputSchema
>;

const GeneratePersonalizedReminderMessageOutputSchema = z.object({
  reminderMessage: z.string().describe('The personalized reminder message.'),
});
export type GeneratePersonalizedReminderMessageOutput = z.infer<
  typeof GeneratePersonalizedReminderMessageOutputSchema
>;

export async function generatePersonalizedReminderMessage(
  input: GeneratePersonalizedReminderMessageInput
): Promise<GeneratePersonalizedReminderMessageOutput> {
  return generatePersonalizedReminderMessageFlow(input);
}

const generatePersonalizedReminderMessagePrompt = ai.definePrompt({
  name: 'generatePersonalizedReminderMessagePrompt',
  input: {schema: GeneratePersonalizedReminderMessageInputSchema},
  output: {schema: GeneratePersonalizedReminderMessageOutputSchema},
  prompt: `You are an assistant that crafts personalized payment reminder messages for customers.  You will be given the customer's name, their due amount, a summary of their payment history, and any notes about the customer.

  Using this information, generate a polite but firm reminder message to encourage timely payment.

  Customer Name: {{{customerName}}}
  Due Amount: {{{dueAmount}}}
  Payment History: {{{paymentHistory}}}
  Notes: {{{notes}}}

  Reminder Message:`,
});

const generatePersonalizedReminderMessageFlow = ai.defineFlow(
  {
    name: 'generatePersonalizedReminderMessageFlow',
    inputSchema: GeneratePersonalizedReminderMessageInputSchema,
    outputSchema: GeneratePersonalizedReminderMessageOutputSchema,
  },
  async input => {
    const {output} = await generatePersonalizedReminderMessagePrompt(input);
    return output!;
  }
);
