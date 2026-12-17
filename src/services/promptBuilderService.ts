import type { FewShotExample, PromptMode } from '../types';

export const EXTRACTION_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'DocumentMetadataExtraction',
  type: 'object',
  required: ['document_id', 'title', 'authors', 'submission_date', 'academic_unit', 'keywords'],
  additionalProperties: false,
  properties: {
    document_id: {
      type: 'string',
      description: 'Identifier of the processed document.',
    },
    title: {
      type: ['string', 'null'],
      description: 'Document title, or null if absent.',
    },
    authors: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of document authors/contributors; empty array [] if absent.',
    },
    submission_date: {
      type: ['string', 'null'],
      description: 'Submission date normalized to YYYY-MM-DD if possible, or null if absent.',
    },
    academic_unit: {
      type: ['string', 'null'],
      description: 'Academic unit or department name, or null if absent.',
    },
    keywords: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of keywords/tags; empty array [] if absent.',
    },
  },
};

export interface BuiltPrompt {
  systemInstructions: string;
  fullPrompt: string;
  mode: PromptMode;
  selectedExampleCount: number;
}

export function buildExtractionPrompt(params: {
  documentId: string;
  documentText: string;
  mode: PromptMode;
  selectedExamples: FewShotExample[];
}): BuiltPrompt {
  const { documentId, documentText, mode, selectedExamples } = params;

  const systemInstructions = `You are a precise academic document metadata extraction system.
Extract ONLY metadata explicitly supported by the provided document text.
Never guess, extrapolate, or fabricate missing fields.`;

  const rulesSection = `EXTRACTION RULES:
1. Extract these 5 target fields: title, authors, submission_date, academic_unit, keywords.
2. If a scalar field (title, submission_date, academic_unit) is not present in the document, return null.
3. If a list field (authors, keywords) is not present in the document, return [].
4. Ignore distractor names, cited authors, and historical dates appearing in the body or references.
5. Normalize submission_date to YYYY-MM-DD when an exact day, month, and year are present.
6. Return valid JSON matching the required schema below and nothing else.`;

  const schemaSection = `REQUIRED JSON SCHEMA:
${JSON.stringify(EXTRACTION_JSON_SCHEMA, null, 2)}`;

  let examplesSection = '';
  if (mode === 'few-shot' && selectedExamples.length > 0) {
    const formatted = selectedExamples
      .map(
        (ex, idx) =>
          `--- EXAMPLE ${idx + 1} (${ex.category}) ---
INPUT:
${ex.input}

OUTPUT:
${JSON.stringify(ex.expectedOutput, null, 2)}`
      )
      .join('\n\n');

    examplesSection = `\n\nFEW-SHOT EXAMPLES (${selectedExamples.length} selected):\n${formatted}`;
  }

  const targetSection = `\n\nTARGET DOCUMENT (document_id: "${documentId}"):
"""
${documentText.trim()}
"""

JSON OUTPUT:`;

  const fullPrompt = `${systemInstructions}\n\n${rulesSection}\n\n${schemaSection}${examplesSection}${targetSection}`;

  return {
    systemInstructions,
    fullPrompt,
    mode,
    selectedExampleCount: mode === 'few-shot' ? selectedExamples.length : 0,
  };
}
