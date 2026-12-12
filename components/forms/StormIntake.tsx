'use client';

import { useState, type FormEvent } from 'react';
import { submitIntake } from '@/lib/submit-intake';
import { Button } from '@/components/ui/button';
import { StateSelect } from '@/components/forms/StateSelect';
import Link from 'next/link';

export function StormIntake({ crew }: { crew: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const fields = [
    { name: 'name', label: 'Full name', type: 'text' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'city', label: 'Base city', type: 'text' },
    { name: 'trade', label: 'Primary trade or capability', type: 'text' },
    { name: 'availability', label: 'Earliest availability', type: 'text' },
    ...(crew ? [
      { name: 'company', label: 'Crew or company name', type: 'text' },
      { name: 'crewSize', label: 'Available crew members', type: 'number' },
    ] : []),
  ];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await submitIntake(crew ? 'storm_crew' : 'storm_worker', {
        ...data, consent: data.consent === 'on',
      });
      setReference(result.id);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Submission failed. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="container mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-4 text-3xl font-bold">{crew ? 'Register a storm response crew' : 'Join the storm response roster'}</h1>
      <p className="mb-6 text-gray-700">Tell us where you’re based, what work you do, and when you’re available for deployment.</p>
      {reference ? <p role="status">Registration received. Your reference is {reference}.</p> : (
        <form onSubmit={submit} className="space-y-4">
          {fields.map(({ name, label, type }) => (
            <label key={name} className="block">
              {label}
              <input name={name} type={type} required min={type === 'number' ? 1 : undefined}
                max={type === 'number' ? 1000 : undefined} maxLength={type === 'email' ? 255 : 100}
                className="mt-1 block w-full rounded border border-gray-300 p-2" />
            </label>
          ))}
          <StateSelect id="state" name="state" label="Base state" required />
          <label className="block">
            Additional information (optional)
            <textarea name="notes" maxLength={1000} className="mt-1 block w-full rounded border border-gray-300 p-2" />
          </label>
          <label className="flex items-start gap-2">
            <input name="consent" type="checkbox" required className="mt-1" />
            <span>I agree to be contacted about storm response opportunities. <Link href="/privacy" className="underline">Privacy policy</Link></span>
          </label>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <Button type="submit" disabled={pending}>{pending ? 'Submitting…' : 'Submit registration'}</Button>
        </form>
      )}
    </main>
  );
}
