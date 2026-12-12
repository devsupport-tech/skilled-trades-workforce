export async function submitIntake(kind: string, data: unknown) {
  const params = new URLSearchParams(window.location.search);
  const attribution = Object.fromEntries(['source', 'medium', 'campaign'].flatMap((field) => {
    const value = params.get(`utm_${field}`)?.slice(0, 100);
    return value && /^[\p{L}\p{N} ._+-]+$/u.test(value) ? [[field, value]] : [];
  }));
  const result = await fetch('/api/intake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, data, ...attribution }),
  });
  if (!result.ok) {
    const detail = await result.json().catch(() => null);
    throw new Error(detail?.error ?? 'Submission failed. Please try again.');
  }
  return result.json() as Promise<{ id: string }>;
}
