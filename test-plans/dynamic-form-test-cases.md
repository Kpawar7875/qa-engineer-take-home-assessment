# Dynamic Survey Form Test Plan

## Objective
Validate that the mobile/web form renderer follows the supplied JSON schema for question types, required fields, validation, and visibility logic.

## Current automated coverage
The Playwright suite currently contains seven simulated UI tests for the hobby skip-logic flow. The test harness renders a local HTML form from a fixture; it is not the production Survey Builder or Android renderer.

| ID | Scenario | Expected result | Execution status |
|---|---|---|---|
| TC_WEB_001 | Open hobby survey | Dependent hobby question starts hidden | Automated simulated test passed |
| TC_WEB_002 | Answer Yes to “Do you have a hobby?” | Hobby detail question appears | Automated simulated test passed |
| TC_WEB_003 | Answer No | Hobby detail question remains hidden | Automated simulated test passed |
| TC_WEB_004 | Change Yes to No | Previously visible dependent question hides | Automated simulated test passed |
| TC_WEB_005 | Change No to Yes | Dependent question appears | Automated simulated test passed |
| TC_WEB_006 | Re-evaluate visibility after answer change | Visibility reflects the latest controlling answer | Automated simulated test passed |
| TC_WEB_007 | Change hobby answer | Unrelated question remains visible | Automated simulated test passed |

## Additional regression scenarios to cover
| ID | Area | Test idea | Expected result |
|---|---|---|---|
| TC_FORM_008 | Required field | Submit with a required answer empty | Submission is blocked with clear validation |
| TC_FORM_009 | Number range | Enter values below, at, within, and above configured bounds | Correct boundary validation |
| TC_FORM_010 | Dropdown | Select every configured option | Selected value is stored correctly |
| TC_FORM_011 | Radio / checkbox | Select one and multiple values as appropriate | Values match schema semantics |
| TC_FORM_012 | Roster | Change roster count from zero to multiple entries | Correct number of repeated groups is rendered |
| TC_FORM_013 | Roster boundary | Enter negative, decimal, and excessive counts | Invalid counts are rejected safely |
| TC_FORM_014 | Matrix | Complete each supported matrix mode | Row/column values are stored correctly |
| TC_FORM_015 | Hidden answer | Make a question visible, answer it, then hide it | Hidden answer handling follows the agreed data-retention rule |
| TC_FORM_016 | Schema version | Load a newer schema version | Compatible migration or clear rejection occurs |
| TC_FORM_017 | Localization | Load translated labels and long text | No clipping, overlap, or loss of answer mapping |
| TC_FORM_018 | Offline | Open and complete a cached schema offline | Form remains usable and answers persist locally |

## Test design guidance
- Use schema-driven data sets so each supported condition/operator is tested.
- Include positive, negative, boundary, empty, and invalid data.
- Verify both visible UI state and serialized answer payload.
- Add exploratory testing for unfamiliar question types, layout, accessibility, and translation.
- Confirm how answers to questions that become hidden should be retained or cleared; do not assume this behaviour.

## Fixture note
The assessment fixture contains multiple survey definitions. Select the intended survey explicitly in the test setup; avoid relying on an arbitrary first entry if the fixture changes.

