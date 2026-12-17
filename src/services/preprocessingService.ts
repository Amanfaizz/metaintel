import type { PreprocessingComparison, PreprocessingStepResult } from '../types';

const CONTROL_OR_FORMAT_REGEX = /[\p{Cc}\p{Cf}]/gu;
const BRACKET_REGEX = /[()[\]{}]/g;
const PUNCTUATION_REGEX = /[.,;:!?'"`~\-—–/\\@#$%^&*_+=<>|]/g;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countBrackets(text: string): number {
  const matches = text.match(BRACKET_REGEX);
  return matches ? matches.length : 0;
}

export function countPunctuation(text: string): number {
  const matches = text.match(PUNCTUATION_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Exact TypeScript implementation of dataset's preprocess.py:
 * 1. Unicode NFC normalisation
 * 2. Newline normalisation (\r\n, \r -> \n)
 * 3. Invisible control/format character removal (Cc, Cf except \n and \t)
 * 4. Horizontal whitespace normalisation ([ \t]+ -> ' ', strip each line)
 * 5. Repeated blank-line collapse
 * 6. Outer whitespace trimming + trailing newline
 *
 * Preserves names, dates, punctuation, brackets and meaningful content.
 */
export function cleanText(raw: string): string {
  const step1 = raw.normalize('NFC');
  const step2 = step1.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  let step3 = '';
  for (const ch of step2) {
    if (ch === '\n' || ch === '\t') {
      step3 += ch;
    } else if (!CONTROL_OR_FORMAT_REGEX.test(ch)) {
      step3 += ch;
    }
    CONTROL_OR_FORMAT_REGEX.lastIndex = 0;
  }

  const lines = step3.split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim());

  const out: string[] = [];
  let blank = false;
  for (const line of lines) {
    if (!line) {
      if (!blank) out.push('');
      blank = true;
    } else {
      out.push(line);
      blank = false;
    }
  }

  return out.join('\n').trim() + '\n';
}

export function analyzePreprocessing(rawText: string, providedCleanedText?: string): PreprocessingComparison {
  const s1 = rawText.normalize('NFC');
  const s2 = s1.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  let s3 = '';
  for (const ch of s2) {
    if (ch === '\n' || ch === '\t') {
      s3 += ch;
    } else if (!CONTROL_OR_FORMAT_REGEX.test(ch)) {
      s3 += ch;
    }
    CONTROL_OR_FORMAT_REGEX.lastIndex = 0;
  }

  const s4 = s3
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n');

  const out: string[] = [];
  let blank = false;
  for (const line of s4.split('\n')) {
    if (!line) {
      if (!blank) out.push('');
      blank = true;
    } else {
      out.push(line);
      blank = false;
    }
  }
  const s5 = out.join('\n');
  const s6 = s5.trim() + '\n';

  const cleanedText = providedCleanedText ?? s6;

  const steps: PreprocessingStepResult[] = [
    {
      name: '1. Unicode NFC normalisation',
      description: 'Canonical decomposition followed by canonical composition (NFC).',
      changed: s1 !== rawText,
      charsDelta: s1.length - rawText.length,
    },
    {
      name: '2. Newline normalisation',
      description: 'Converts CRLF (\\r\\n) and CR (\\r) line endings to LF (\\n).',
      changed: s2 !== s1,
      charsDelta: s2.length - s1.length,
    },
    {
      name: '3. Invisible control/format removal',
      description: 'Removes Unicode Cc/Cf characters while preserving \\n and \\t.',
      changed: s3 !== s2,
      charsDelta: s3.length - s2.length,
    },
    {
      name: '4. Horizontal whitespace normalisation',
      description: 'Collapses repeated spaces/tabs per line and trims line edges.',
      changed: s4 !== s3,
      charsDelta: s4.length - s3.length,
    },
    {
      name: '5. Repeated blank-line collapse',
      description: 'Collapses consecutive empty lines into a single blank line.',
      changed: s5 !== s4,
      charsDelta: s5.length - s4.length,
    },
    {
      name: '6. Outer whitespace trimming',
      description: 'Trims leading/trailing whitespace and ensures single trailing newline.',
      changed: s6 !== s5,
      charsDelta: s6.length - s5.length,
    },
  ];

  return {
    rawText,
    cleanedText,
    rawChars: rawText.length,
    cleanedChars: cleanedText.length,
    rawWords: countWords(rawText),
    cleanedWords: countWords(cleanedText),
    rawBrackets: countBrackets(rawText),
    cleanedBrackets: countBrackets(cleanedText),
    rawPunctuation: countPunctuation(rawText),
    cleanedPunctuation: countPunctuation(cleanedText),
    steps,
  };
}
