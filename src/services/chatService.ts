import type { ProviderConfig } from '../types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries = 2,
  timeoutMs = 30000
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if ((res.status === 503 || res.status === 429) && attempt < retries) {
        attempt++;
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (attempt < retries) {
          attempt++;
          continue;
        }
        throw new Error(`Request timed out after ${timeoutMs / 1000}s.`);
      }
      throw err;
    }
  }
}

export async function sendChatMessage(params: {
  messages: ChatMessage[];
  documentContext?: { documentId: string; variant: string; text: string } | null;
  providerConfig: ProviderConfig;
}): Promise<string> {
  const { messages, documentContext, providerConfig } = params;

  if (!providerConfig.enabled || providerConfig.providerId === 'demo-heuristic') {
    const docNote = documentContext
      ? ` Attached document ${documentContext.documentId} (${documentContext.variant}) has ${documentContext.text.trim().split(/\s+/).filter(Boolean).length} words and ${documentContext.text.length} characters.`
      : '';
    return `Demo Mode is active (no external AI API connected).${docNote} Open Settings and select Google Gemini API (e.g. gemini-3.5-flash-lite) or an OpenAI-compatible provider to chat with an LLM.`;
  }

  const systemText = [
    'You are the METAINTEL Research Assistant, helping users analyze academic documents, metadata extraction (title, authors, submission_date, academic_unit, keywords), distractors, missing fields, and text preprocessing.',
    'Be concise, accurate, and honest. Never invent metadata that is not present in the attached document.',
    documentContext
      ? `\nATTACHED DOCUMENT (${documentContext.documentId}, ${documentContext.variant}):\n"""\n${documentContext.text.trim()}\n"""`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (providerConfig.providerId === 'gemini') {
    if (!providerConfig.apiKey.trim()) {
      throw new Error('API key is required for Gemini provider.');
    }
    const model = providerConfig.modelName || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(providerConfig.apiKey.trim())}`;

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: { temperature: 0.2 },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) throw new Error('Empty response from Gemini API.');
    return reply;
  }

  if (providerConfig.providerId === 'openai-compatible') {
    if (!providerConfig.apiKey.trim()) {
      throw new Error('API key is required for OpenAI-compatible provider.');
    }
    const baseUrl = (providerConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const res = await fetchWithRetry(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerConfig.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: providerConfig.modelName || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemText },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Provider error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (!reply) throw new Error('Empty response from provider.');
    return reply;
  }

  throw new Error(`Unsupported provider: ${providerConfig.providerId}`);
}
