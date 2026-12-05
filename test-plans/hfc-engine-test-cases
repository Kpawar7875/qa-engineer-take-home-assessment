# High-Frequency Check (HFC) Test Plan

## Objective
Verify that configured HFC rules detect unusual answer combinations, re-ask or flag according to the configured action, and do not trap the respondent in an endless prompt loop.

## Rule evaluation concepts from the Survey Builder specification
- `match: all` means every configured condition must be true (AND).
- `match: any` means at least one configured condition must be true (OR).
- Documented actions include `flag_silently`, `reask_once`, `reask_and_flag`, and `block`.
- Severity values include Critical, Hard, Soft, and Observation.

## Assessment example A: Age and Education
Rule: `Age < 15 AND Education = College`; expected action: `reask_and_flag`.

| ID | Age | Education | Expected |
|---|---:|---|---|
| HFC_A_001 | 14 | College | Trigger re-ask and record flag |
| HFC_A_002 | 16 | College | Do not trigger |
| HFC_A_003 | 14 | School | Do not trigger |
| HFC_A_004 | 15 | College | Do not trigger for strict `< 15` |
| HFC_A_005 | Missing | College | Follow missing-value rule; do not coerce missing to zero |
| HFC_A_006 | 14 | Corrected to School | Re-evaluate and resolve/retain flag according to product rule |

## Assessment example B: Sleep validation
Rule: `Sleep Well = Yes AND Sleep Hours < 6`; expected action: re-ask and flag.

| ID | Sleep Well | Sleep Hours | Expected |
|---|---|---:|---|
| HFC_B_001 | Yes | 5 | Trigger |
| HFC_B_002 | Yes | 6 | Do not trigger for strict `< 6` |
| HFC_B_003 | No | 5 | Do not trigger |
| HFC_B_004 | No | 8 | Do not trigger |
| HFC_B_005 | Yes | Empty | Follow missing-value rule |
| HFC_B_006 | Yes | 5, then corrected to 7 | Re-evaluate and record final answer and audit trail |

## Loop prevention and state handling
1. Submit an answer that triggers the rule.
2. Verify the configured re-ask is shown.
3. Submit the corrected answer.
4. Verify the rule is re-evaluated.
5. Verify the user is not asked the same confirmation indefinitely.
6. Verify the flag/audit event is recorded exactly according to the action.
7. Verify repeated submission does not create duplicate flags or duplicate audit events unless explicitly required.

The exact retry cap and flag-clearing policy must be confirmed with the product owner. Do not invent a retry limit.

## Defect in the supplied sample schema
The supplied wellbeing schema makes the Sleep Hours question visible when `Sleep Well = No`, but its HFC rule checks `Sleep Well = Yes AND Sleep Hours < 6`. In the ordinary UI flow, the HFC condition cannot be reached because the hours question is hidden when Sleep Well is Yes.

The supplied JSON also has a syntax issue (a missing comma between HFC logic objects) and uses `questioID` in the HFC logic object. Report these as source-schema defects and request clarification; do not silently rewrite the requirement.

## Automation boundary
The current six Playwright HFC tests simulate the UI/rule interaction. They do not execute the production HFC engine. Production integration requires the actual application or rule-engine endpoint.

