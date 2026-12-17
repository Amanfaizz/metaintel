import type {
  ExtractedMetadata,
  ExtractionEvidence,
  ExtractionResult,
  FewShotExample,
  InputVariant,
  PromptMode,
  ProviderConfig,
} from '../types';
import { buildExtractionPrompt } from './promptBuilderService';
import { countTokens } from './tokenizerService';

/**
 * Local deterministic heuristic demonstrator (NOT an LLM).
 * Clearly flagged with isDemoMode = true so users never mistake it for real AI inference.
 * In few-shot mode, it applies additional pattern rules corresponding to the selected examples
 * (e.g., prose-embedded patterns when Example B is active, distractor filtering when Example E is active)
 * while strictly returning null/[] when fields are absent and retaining exact source evidence snippets.
 */
function runDemoHeuristicExtraction(
  documentId: string,
  text: string,
  mode: PromptMode,
  selectedExamples: FewShotExample[]
): { metadata: ExtractedMetadata; evidence: ExtractionEvidence } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const evidence: ExtractionEvidence = {};

  const hasExampleB = mode === 'few-shot' && selectedExamples.some((e) => e.id === 'ex-b');
  const hasExampleC = mode === 'few-shot' && selectedExamples.some((e) => e.id === 'ex-c');
  const hasExampleE = mode === 'few-shot' && selectedExamples.some((e) => e.id === 'ex-e');

  // 1. Title
  let title: string | null = null;
  const titleLabelLine = lines.find((l) => /^(title|document title|project title|study title)\s*[:\-]/i.test(l));
  if (titleLabelLine) {
    title = titleLabelLine.replace(/^(title|document title|project title|study title)\s*[:\-]\s*/i, '').trim();
    evidence.title = titleLabelLine;
  } else if (lines.length > 0 && lines[0].length <= 120 && !/^(authors?|date|department|keywords?)\s*:/i.test(lines[0])) {
    // Uppercase or standalone heading on line 1
    const first = lines[0];
    if (first === first.toUpperCase() && /[A-Z]/.test(first)) {
      title = first
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      evidence.title = first;
    } else if (hasExampleC || hasExampleB) {
      const quoted = text.match(/titled\s+"([^"]+)"/i);
      if (quoted) {
        title = quoted[1].trim();
        evidence.title = quoted[0];
      } else {
        title = first;
        evidence.title = first;
      }
    }
  }

  // 2. Authors
  let authors: string[] = [];
  const authorLine = lines.find((l) =>
    /^(authors?|prepared by|written by|submitted by|contributors?)\s*[:\-]/i.test(l)
  );
  if (authorLine) {
    const raw = authorLine.replace(/^(authors?|prepared by|written by|submitted by|contributors?)\s*[:\-]\s*/i, '').trim();
    if (raw && !/^(none|n\/a|not found|unknown)$/i.test(raw)) {
      authors = raw
        .split(/[;,&]|\band\b/i)
        .map((s) => s.trim())
        .filter((s) => s.length > 1);
      evidence.authors = authorLine;
    }
  } else if (hasExampleB) {
    const proseAuthor = text.match(/(?:researchers?|authors?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z']+)+(?:\s+and\s+[A-Z][a-z]+(?:\s+[A-Z][a-z']+)+)?)/);
    if (proseAuthor) {
      authors = proseAuthor[1].split(/\s+and\s+/i).map((s) => s.trim());
      evidence.authors = proseAuthor[0];
    }
  }

  // 3. Submission Date
  let submissionDate: string | null = null;
  const dateLine = lines.find((l) =>
    /^(submission date|date|submitted|filed on)\s*[:\-]/i.test(l)
  );
  if (dateLine) {
    const iso = dateLine.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (iso) {
      submissionDate = iso[1];
      evidence.submission_date = dateLine;
    }
  } else if (!hasExampleE || hasExampleC) {
    // Only pick standalone ISO date in header/footer lines if not treating body dates as distractors
    const headerOrFooter = [...lines.slice(0, 5), ...lines.slice(-4)];
    for (const l of headerOrFooter) {
      const iso = l.match(/\b(\d{4}-\d{2}-\d{2})\b/);
      if (iso) {
        submissionDate = iso[1];
        evidence.submission_date = l;
        break;
      }
    }
  }

  // 4. Academic Unit
  let academicUnit: string | null = null;
  const unitLine = lines.find((l) =>
    /^(academic unit|department|unit|school|division)\s*[:\-]/i.test(l)
  );
  if (unitLine) {
    academicUnit = unitLine
      .replace(/^(academic unit|department|unit|school|division)\s*[:\-]\s*/i, '')
      .trim();
    evidence.academic_unit = unitLine;
  } else if (hasExampleB || hasExampleC) {
    const deptMatch = text.match(/Department of ([A-Z][A-Za-z &]+)/);
    if (deptMatch) {
      academicUnit = `Department of ${deptMatch[1].trim()}`;
      evidence.academic_unit = deptMatch[0];
    }
  }

  // 5. Keywords
  let keywords: string[] = [];
  const kwLine = lines.find((l) =>
    /^(keywords?|tags?|topics?(?: covered)?)\s*[:\-]/i.test(l)
  );
  if (kwLine) {
    const rawKw = kwLine
      .replace(/^(keywords?|tags?|topics?(?: covered)?)\s*[:\-]\s*/i, '')
      .trim();
    keywords = rawKw
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
    evidence.keywords = kwLine;
  }

  return {
    metadata: {
      document_id: documentId,
      title: title || null,
      authors,
      submission_date: submissionDate || null,
      academic_unit: academicUnit || null,
      keywords,
    },
    evidence,
  };
}

function parseJsonResponse(rawText: string, documentId: string): ExtractedMetadata {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned) as Partial<ExtractedMetadata>;
  return {
    document_id: documentId,
    title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : null,
    authors: Array.isArray(parsed.authors)
      ? parsed.authors.map((a) => String(a).trim()).filter(Boolean)
      : [],
    submission_date:
      typeof parsed.submission_date === 'string' && parsed.submission_date.trim()
        ? parsed.submission_date.trim()
        : null,
    academic_unit:
      typeof parsed.academic_unit === 'string' && parsed.academic_unit.trim()
        ? parsed.academic_unit.trim()
        : null,
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean)
      : [],
  };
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
        throw new Error(`Request timed out after ${timeoutMs / 1000}s. The AI provider did not respond in time.`);
      }
      throw err;
    }
  }
}

export async function runMetadataExtraction(params: {
  documentId: string;
  documentText: string;
  inputVariant: InputVariant;
  mode: PromptMode;
  selectedExamples: FewShotExample[];
  providerConfig: ProviderConfig;
}): Promise<ExtractionResult> {
  const { documentId, documentText, inputVariant, mode, selectedExamples, providerConfig } = params;

  const builtPrompt = buildExtractionPrompt({
    documentId,
    documentText,
    mode,
    selectedExamples,
  });

  const promptTokenEstimate = countTokens(builtPrompt.fullPrompt, 'cl100k_base');

  if (!providerConfig.enabled || providerConfig.providerId === 'demo-heuristic') {
    const { metadata, evidence } = runDemoHeuristicExtraction(
      documentId,
      documentText,
      mode,
      selectedExamples
    );
    return {
      document_id: documentId,
      mode,
      inputVariant,
      provider: 'demo-heuristic',
      modelName: 'Local Heuristic Demonstrator (No LLM)',
      timestamp: new Date().toISOString(),
      metadata,
      evidence,
      rawResponseText: JSON.stringify(metadata, null, 2),
      promptTokenEstimate,
      isDemoMode: true,
    };
  }

  if (providerConfig.providerId === 'openai-compatible') {
    if (!providerConfig.apiKey.trim()) {
      throw new Error('API key is required for OpenAI-compatible provider.');
    }
    const baseUrl = (providerConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerConfig.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: providerConfig.modelName || 'gpt-4o-mini',
        temperature: 0,
        messages: [
          { role: 'system', content: builtPrompt.systemInstructions },
          { role: 'user', content: builtPrompt.fullPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Provider error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? '';
    const metadata = parseJsonResponse(content, documentId);

    return {
      document_id: documentId,
      mode,
      inputVariant,
      provider: 'openai-compatible',
      modelName: providerConfig.modelName || 'gpt-4o-mini',
      timestamp: new Date().toISOString(),
      metadata,
      evidence: {},
      rawResponseText: content,
      promptTokenEstimate,
      isDemoMode: false,
    };
  }

  if (providerConfig.providerId === 'gemini') {
    if (!providerConfig.apiKey.trim()) {
      throw new Error('API key is required for Gemini provider.');
    }
    const model = providerConfig.modelName || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(providerConfig.apiKey.trim())}`;

    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: builtPrompt.fullPrompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const metadata = parseJsonResponse(content, documentId);

    return {
      document_id: documentId,
      mode,
      inputVariant,
      provider: 'gemini',
      modelName: model,
      timestamp: new Date().toISOString(),
      metadata,
      evidence: {},
      rawResponseText: content,
      promptTokenEstimate,
      isDemoMode: false,
    };
  }

  throw new Error(`Unsupported provider: ${providerConfig.providerId}`);
}
