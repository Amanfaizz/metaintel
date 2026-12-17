METADATA EXTRACTION DATASET v4 — 1,000 SYNTHETIC DOCUMENTS

Target fields: title, authors/contributors, submission date, academic unit/department, keywords/tags.

Corpus design:
- 1,000 TXT documents across 10 subject areas and 10 document genres.
- 10 metadata presentation styles: inconsistent labels, prose, scattered sections, buried title mentions, administrative notes and mixed layouts.
- Multiple date formats and varied contributor counts.
- Distractor names, dates and department references in body text.
- Some fields are intentionally absent. Return Not found; never guess.
- A subset contains formatting irregularities for preprocessing experiments.

Files:
- raw_documents/: original TXT inputs.
- cleaned_documents/: conservatively preprocessed copies.
- dataset_master_raw.csv: raw text, gold labels and statistics.
- gold_labels_for_evaluation_only.csv: ground truth; never give this to the extraction model.
- token_analysis_starter.csv: counts; tokenizer columns intentionally blank.
- cleaning_audit.csv: per-document before/after statistics.
- preprocess.py: reproducible cleaning script.
- README.txt: this guide.

Splits: 700 train, 150 validation, 150 test.

Protocol:
1. Develop extraction prompts/schema on train.
2. Tune on validation.
3. Evaluate on test.
4. Give only raw_documents OR cleaned_documents to the extractor.
5. Compare predictions against gold_labels_for_evaluation_only.csv after extraction.
6. Run identical extraction settings on raw and cleaned inputs for a fair comparison.
7. Calculate token counts using the exact tokenizer for the model being tested.
8. Report field-wise precision, recall, F1, exact match and missing-field detection.

Cleaning:
Unicode NFC normalisation, newline normalisation, invisible control/format character removal, horizontal whitespace normalisation, repeated blank-line collapse and trimming. Preserves wording, names, dates, punctuation, brackets and sections. No stemming, lemmatisation, stop-word removal, semantic rewriting or OCR correction.

Limitations:
All records are synthetic, not a real-world benchmark. They support controlled prototyping, not claims of real-world generalisation. Token columns remain blank until calculated using the chosen tokenizer.
