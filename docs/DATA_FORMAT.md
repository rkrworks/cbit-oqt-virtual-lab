# Data Format (`data/experiments.json`)

`data/experiments.json` is the single structured representation of the CBIT 26PYC02 (R26) Handbook. It is validated at boot by `src/core/data/loadExperiments.ts` and in CI by `scripts/check-data.ts` using the Zod schemas in `src/core/data/schemas.ts`.

## Top-Level Structure

| Field | Type | Description |
| :--- | :--- | :--- |
| `schemaVersion` | `1` (literal) | Data schema version. |
| `meta` | `object` | Institution, department, course code (`26PYC02`), regulation (`R26`), academic year, handbook PDF filename, total experiment & viva counts. |
| `experiments` | `ExperimentRecord[15]` | Exactly 15 records in strict manual order (`exp-01`..`exp-15`). |

## `ExperimentRecord` Fields

| Field | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `string` | Regex `/^exp-\d{2}$/` (`exp-01` through `exp-15`), unique. |
| `number` | `number` | Integer `1..15` matching array index + 1. |
| `title` | `string` | Verbatim experiment title from handbook. |
| `subtitle` | `string` | Handbook subtitle. |
| `category` | `string` | Topic grouping (e.g., `Error Analysis & Mechanics`). |
| `manualPage` | `number` | Positive integer page number in the CBIT manual. |
| `status` | `'planned' \| 'alpha' \| 'beta' \| 'stable'` | `exp-01` is `'beta'`; `exp-02`..`exp-15` are `'planned'`. |
| `aim` | `string` | Verbatim Aim from handbook Section 1. |
| `apparatus` | `ApparatusItem[]` | `{ id, name, purpose }[]` from handbook Section 2/3. |
| `parameters` | `ParameterSpec[]` | `{ key, label, unit, min, max, step, defaultValue }[]`. Empty for `'planned'` stubs. |
| `checks` | `CheckSpec[]` | `{ parameterKey, min, max, message }[]` for Error Radar validation. |
| `formulas` | `FormulaRef[]` | `{ label, expression, unit, handbookSection }[]`. `handbookSection` must match `/Experiment \d+.*Section \d+|Appendix [A-D]/i`. |
| `precautions` | `string[]` | Precautions from handbook Section 11. |
| `viva` | `VivaItem[]` | `{ id, part: 'A'\|'B', number, question, answer }[]` from handbook Section 12. |
| `theorySections` | `{ heading, body }[]` | Structured theory paragraphs from handbook Section 3. |
| `manualDiscrepancy` | `{ title, body } \| null` | Verbatim handbook discrepancy box when present. |
| `samplePeriods` | `number[]` | Worked-example periods for `exp-01` (`ILLUSTRATIVE SAMPLE DATA`). |
| `sampleResult` | `string` | Verbatim illustrative sample result text from handbook Section 10. |

## Minimal Example Record

```json
{
  "id": "exp-01",
  "number": 1,
  "title": "Error Analysis – Torsional Pendulum",
  "subtitle": "Gaussian Error Distribution & Rigidity Modulus",
  "category": "Error Analysis & Mechanics",
  "manualPage": 1,
  "status": "beta",
  "aim": "To determine the rigidity modulus of a wire using a torsional pendulum...",
  "apparatus": [
    { "id": "exp-01-app-1", "name": "Circular Metallic Disc with Central Chuck Nut", "purpose": "Oscillating rigid body..." }
  ],
  "parameters": [
    { "key": "lengthCm", "label": "Suspension Wire Length (l)", "unit": "cm", "min": 40, "max": 100, "step": 1, "defaultValue": 80 }
  ],
  "checks": [
    { "parameterKey": "lengthCm", "min": 40, "max": 100, "message": "Suspension wire length must be between 40 cm and 100 cm." }
  ],
  "formulas": [
    { "label": "Rigidity Modulus (η)", "expression": "η = (8πI / a⁴)(l / T²)", "unit": "Dynes/cm²", "handbookSection": "Experiment 1, Section 7 (Formulas) & Appendix A" }
  ],
  "precautions": ["Pure Horizontal Twist (No Wobbling): Rotate the disc strictly in the horizontal plane..."],
  "viva": [
    { "id": "exp-01-vA1", "part": "A", "number": 1, "question": "What is rigidity modulus?", "answer": "Ratio of tangential shearing stress to shearing strain..." }
  ],
  "theorySections": [],
  "manualDiscrepancy": { "title": "Manual Discrepancy", "body": "..." },
  "samplePeriods": [2.452, 2.432],
  "sampleResult": "..."
}
```
