import type { FewShotExample } from '../types';

/**
 * Manually curated few-shot examples (synthesised for training/demonstration).
 * Never derived from validation or test gold labels.
 */
export const FEW_SHOT_EXAMPLES: FewShotExample[] = [
  {
    id: 'ex-a',
    label: 'Example A: Explicitly labelled metadata',
    category: 'Explicit Header',
    challenge:
      'Standard key-value header lines with clean labels; tests accurate mapping of semicolon-separated authors and ISO date parsing.',
    input: `Title: Federated Learning for Edge Medical Imaging
Authors: Priya Nair; Arjun Kulkarni
Submission Date: 2024-03-18
Department: Computer Science and Engineering
Keywords: federated learning, medical imaging, edge AI, privacy

Abstract:
This technical note evaluates communication-efficient weight aggregation across hospital edge nodes without centralising patient scans.`,
    expectedOutput: {
      document_id: 'EX-A',
      title: 'Federated Learning for Edge Medical Imaging',
      authors: ['Priya Nair', 'Arjun Kulkarni'],
      submission_date: '2024-03-18',
      academic_unit: 'Computer Science and Engineering',
      keywords: ['federated learning', 'medical imaging', 'edge AI', 'privacy'],
    },
  },
  {
    id: 'ex-b',
    label: 'Example B: Metadata embedded naturally in paragraphs',
    category: 'Prose Embedded',
    challenge:
      'No key-value labels exist; title, authors, department, and date must be inferred strictly from narrative sentences.',
    input: `On 11 November 2024, researchers Meera Krishnan and Siddharth Rao from the Department of Data Science submitted their study titled "Adaptive Noise Filtering in Low-Cost Acoustic Sensors" for internal departmental review. The report examines spectral subtraction, embedded DSP, and urban noise monitoring.`,
    expectedOutput: {
      document_id: 'EX-B',
      title: 'Adaptive Noise Filtering in Low-Cost Acoustic Sensors',
      authors: ['Meera Krishnan', 'Siddharth Rao'],
      submission_date: '2024-11-11',
      academic_unit: 'Department of Data Science',
      keywords: ['spectral subtraction', 'embedded DSP', 'urban noise monitoring'],
    },
  },
  {
    id: 'ex-c',
    label: 'Example C: Metadata scattered across multiple sections',
    category: 'Scattered Sections',
    challenge:
      'Title appears at the top, authors are in a contributor block, date is in an administrative footer, and keywords appear after the body.',
    input: `SOLAR MICROGRID LOAD BALANCING UNDER CLOUD TRANSIENTS

Section 1: Overview
Microgrid inverters experience rapid ramp-rate fluctuations during passing cloud cover.

Contributors:
- Kavita Deshmukh
- Nikhil Verma

Topics Covered: microgrids, solar forecasting, battery dispatch

---
Administrative Record: Filed with Electrical Engineering on 2023-09-04.`,
    expectedOutput: {
      document_id: 'EX-C',
      title: 'Solar Microgrid Load Balancing Under Cloud Transients',
      authors: ['Kavita Deshmukh', 'Nikhil Verma'],
      submission_date: '2023-09-04',
      academic_unit: 'Electrical Engineering',
      keywords: ['microgrids', 'solar forecasting', 'battery dispatch'],
    },
  },
  {
    id: 'ex-d',
    label: 'Example D: Missing author or submission date',
    category: 'Missing Fields',
    challenge:
      'Author and submission date are intentionally absent; the model must return null/empty rather than guessing or fabricating values.',
    input: `AUTONOMOUS WAREHOUSE PATH PLANNING BENCHMARK

Academic Unit: Robotics and Automation

Summary:
This benchmark compares A* and RRT* planners across 40 synthetic warehouse aisle topologies. Key focus areas include path planning, collision avoidance, and warehouse robotics.`,
    expectedOutput: {
      document_id: 'EX-D',
      title: 'Autonomous Warehouse Path Planning Benchmark',
      authors: [],
      submission_date: null,
      academic_unit: 'Robotics and Automation',
      keywords: ['path planning', 'collision avoidance', 'warehouse robotics'],
    },
  },
  {
    id: 'ex-e',
    label: 'Example E: Distractor names and dates in body text',
    category: 'Distractor Resistance',
    challenge:
      'Body text cites historical researchers (e.g., Turing, Vaswani) and past dates (2017, 1998) that must NOT be confused with document authors or submission date.',
    input: `Document Title: Lightweight Transformer Quantisation for Mobile CPUs
Prepared by: Anjali Menon
Submitted: 2025-01-22
Unit: AIML

Introduction:
Following the 2017 attention architecture introduced by Vaswani et al. and earlier compression work by LeCun in 1998, this study benchmarks 4-bit integer quantisation on ARM Cortex cores. Keywords: model quantisation, mobile inference, transformers.`,
    expectedOutput: {
      document_id: 'EX-E',
      title: 'Lightweight Transformer Quantisation for Mobile CPUs',
      authors: ['Anjali Menon'],
      submission_date: '2025-01-22',
      academic_unit: 'AIML',
      keywords: ['model quantisation', 'mobile inference', 'transformers'],
    },
  },
];
