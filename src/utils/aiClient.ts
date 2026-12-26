async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function askAiText(
  prompt: string,
  systemInstruction?: string
): Promise<string> {
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, systemInstruction }),
  });

  const data = await parseJsonSafely<{ text?: string; error?: string }>(res);
  if (!res.ok) {
    throw new Error(
      data?.error ||
        (res.status === 413
          ? 'Uploaded data is too large for AI processing.'
          : 'AI service is temporarily unavailable. Please try again.')
    );
  }
  return data?.text || '';
}

export async function askAiOcr(
  base64Data: string,
  mimeType: string,
  prompt?: string
): Promise<string> {
  const res = await fetch('/api/ai/ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Data, mimeType, prompt }),
  });

  const data = await parseJsonSafely<{ text?: string; error?: string }>(res);
  if (!res.ok) {
    throw new Error(
      data?.error ||
        (res.status === 413
          ? 'File is too large for AI OCR. Please compress or use a smaller file.'
          : 'OCR service is temporarily unavailable. Please try again.')
    );
  }
  return data?.text || '';
}
