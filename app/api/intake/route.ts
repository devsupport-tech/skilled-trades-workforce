import { z } from 'zod';
import { candidateRegistrationBaseSchema } from '@/lib/validations/candidate-registration';
import { employerRequestSchema } from '@/lib/validations/employer-request';

const name = z.string().trim().min(2).max(100);
const email = z.email().max(255).toLowerCase();
const phone = z.string().trim().min(10).max(20).regex(/^[+0-9 ().-]+$/);
const context = z.string().trim().max(100).regex(/^[\p{L}\p{N} ._+-]*$/u).optional();
const contact = z.object({
  name, email,
  phone: phone.or(z.literal('')).optional(),
  company: z.string().trim().max(150).optional(),
  subject: z.string().trim().min(2).max(150),
  message: z.string().trim().min(10).max(2000),
});
const storm = z.object({
  name, email, phone,
  city: name,
  state: z.string().regex(/^[A-Z]{2}$/),
  trade: name,
  availability: name,
  notes: z.string().trim().max(1000).optional(),
  consent: z.literal(true),
});
const input = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('employer'), data: employerRequestSchema }),
  z.object({ kind: z.literal('candidate'), data: candidateRegistrationBaseSchema.omit({ resume: true, source: true }) }),
  z.object({ kind: z.literal('contact'), data: contact }),
  z.object({ kind: z.literal('storm_worker'), data: storm }),
  z.object({ kind: z.literal('storm_crew'), data: storm.extend({
    company: name,
    crewSize: z.coerce.number().int().min(1).max(1000),
  }) }),
]).and(z.object({ source: context, medium: context, campaign: context }));

const maxBytes = 24 * 1024;

async function readInput(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site' ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const result = input.safeParse(await readInput(request).catch(() => null));
  if (!result.success) {
    return Response.json({ error: 'Check the information you entered and try again.' }, { status: 422 });
  }

  const url = process.env.STW_SUPABASE_URL;
  const key = process.env.STW_SUPABASE_SERVICE_KEY;
  if (!url || !key) {
    return Response.json({ error: 'Submissions are temporarily unavailable.' }, { status: 503 });
  }

  const { kind, data, source, medium, campaign } = result.data;
  const contactEmail = kind === 'employer' ? data.contactEmail : data.email;
  try {
    const upstream = await fetch(new URL('/rest/v1/rpc/stw_receive_intake', url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        p_kind: kind, p_email: contactEmail, p_payload: data,
        p_attribution: { source, medium, campaign },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) throw new Error('Intake write failed');
    const id: unknown = await upstream.json();
    if (typeof id !== 'string') throw new Error('Intake reference missing');
    return Response.json({ id }, { status: 201 });
  } catch {
    return Response.json({ error: 'Your submission could not be confirmed. Please try again.' }, { status: 503 });
  }
}
