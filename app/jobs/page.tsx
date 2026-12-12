import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function JobsPage() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-bold">Work with Skilled Trades Workforce</h1>
      <p className="my-5 text-lg text-gray-700">
        Register for staffing opportunities in skilled trades, industrial work, and office support across Greater Houston.
      </p>
      <Button asChild><Link href="/apply">Register for work</Link></Button>
      <p className="mt-5"><Link href="/storm-center" className="text-blue-700 underline">Looking for storm response work?</Link></p>
    </main>
  );
}
