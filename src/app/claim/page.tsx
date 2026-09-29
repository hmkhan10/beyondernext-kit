'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

const claimSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type ClaimValues = z.infer<typeof claimSchema>;

type ClaimState = 'idle' | 'loading' | 'success' | 'error';

export default function ClaimPage() {
  const [state, setState] = useState<ClaimState>('idle');
  const [submittedEmail, setSubmittedEmail] = useState('');

  const form = useForm<ClaimValues>({
    resolver: zodResolver(claimSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ClaimValues) {
    setState('loading');
    setSubmittedEmail(values.email);

    try {
      const res = await fetch('/api/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: values.email }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.success) {
        setState('error');
        toast.error(data?.error ?? 'Something went wrong. Please try again.');
        return;
      }

      setState('success');
      toast.success('Check your inbox! We sent a login link.');
    } catch {
      setState('error');
      toast.error('Could not reach the server. Please try again.');
    }
  }

  if (state === 'success') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-950 p-4">
        <div className="w-full max-w-md rounded-xl border border-stone-800 bg-stone-900/50 p-8 text-center backdrop-blur">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10">
            <Mail className="h-6 w-6 text-emerald-500" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-stone-100">Check your inbox!</h1>
          <p className="mt-2 text-sm text-stone-400">
            We sent a login link to{' '}
            <span className="font-medium text-stone-200">{submittedEmail}</span>. Click it to access
            your dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-950 p-4">
      <div className="w-full max-w-md rounded-xl border border-stone-800 bg-stone-900/50 p-8 backdrop-blur">
        <h1 className="text-2xl font-semibold text-stone-100">Claim Your Access</h1>
        <p className="mt-2 text-sm text-stone-400">
          Enter the email you used at checkout to receive your login link.
        </p>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium text-stone-200">Email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      disabled={state === 'loading'}
                      className="h-11 bg-stone-800/50 text-stone-100 placeholder:text-stone-500"
                    />
                  </FormControl>
                  <FormMessage className="text-red-400" />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              disabled={state === 'loading'}
              className="w-full bg-red-600 text-white hover:bg-red-700"
            >
              {state === 'loading' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending…
                </>
              ) : (
                'Send Login Link'
              )}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
