# QA Engineer Take-Home Assessment

## 1. Project Overview
This repository contains a QA automation demonstration for an offline-first Android data collection application and a dynamic Survey Builder.

The assessment focuses on:
- Offline survey creation and synchronization
- Duplicate record prevention
- Dynamic survey forms and skip logic
- High-Frequency Checks (HFC)
- Android database and background synchronization testing
- Performance, memory, and ANR investigation
- QA planning, AI-assisted testing, and user experience

**Primary automation tools:** Playwright, TypeScript, and Node.js.
## Test Documentation

The following test plans and test cases are included in this repository:

| Document | Description |
|---|---|
| [Offline Sync Test Cases](test-plans/offline-sync-test-cases.md) | Duplicate IDs, offline sync, retries and data integrity |
| [Dynamic Form Test Cases](test-plans/dynamic-form-test-cases.md) | Dynamic JSON forms and skip logic |
| [HFC Engine Test Cases](test-plans/hfc-engine-test-cases.md) | Cross-question validation and re-ask behaviour |
| [Android Offline Performance Test Plan](test-plans/android-offline-performance-test-plan.md) | Room DB, WorkManager, network and performance testing |
| [UX Training Hub Checklist](test-plans/ux-training-hub-checklist.md) | Usability and accessibility risks |


## 2. Technology Stack

| Technology | Purpose |
|---|---|
| Playwright | API and web automation |
| TypeScript | Automation programming language |
| Node.js HTTP server | Mock sync API |
| JSON | Survey schema and test data |
| VS Code | Development environment |
| Android Debug Bridge (ADB) | Android debugging |
| Android Studio Profiler | Memory and performance investigation |
| Charles Proxy / Proxyman | Network interception and failure simulation |
| SQLite / Room | Offline database investigation |

## 3. Project Structure

## 3. Project Structure

```text
QA_Engineer_Assessment/
│
├── api-tests/
│   └── sync-survey.spec.ts
│
├── web-tests/
│   ├── fixtures/
│   │   └── sample-survey.json
│   ├── dynamic-skip-logic.spec.ts
│   └── hfc-validation.spec.ts
│
├── test-data/
├── test-plans/
│   ├── offline-sync-test-cases.md
│   ├── dynamic-form-test-cases.md
│   ├── hfc-engine-test-cases.md
│   ├── android-offline-performance-test-plan.md
│   └── ux-training-hub-checklist.md
│
├── test-results/
├── playwright-report/
│
├── package.json
├── package-lock.json
├── playwright.config.ts
├── tsconfig.json
├── README.md
└── .gitignore

## 4. Environment Setup

### Prerequisites

- Node.js and npm
- Visual Studio Code
- Git
- Playwright
- TypeScript

### Installation

Clone the repository:

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

Navigate to the project:

```bash
cd QA_Engineer_Assessment
```

Install dependencies:

```bash
npm install
```

Install Playwright browser:

```bash
npx playwright install chromium
```

### TypeScript compilation

```bash
npx tsc --noEmit
```

### Execute all tests

```bash
npx playwright test
```

### Execute individual test files

API tests:

```bash
npx playwright test api-tests/sync-survey.spec.ts
```

Dynamic skip logic:

```bash
npx playwright test web-tests/dynamic-skip-logic.spec.ts
```

HFC validation:

```bash
npx playwright test web-tests/hfc-validation.spec.ts
```

### Generate and view HTML report

```bash
npx playwright show-report
```

## 5. Part 1 â Offline Synchronization and Dynamic Forms

### Scenario A: Offline-first survey synchronization

**Problem:** Ankit and Pooja independently create a school while offline. Both devices may generate the same local ID, such as `School_1`. When both devices synchronize, one record must not overwrite the other.

#### Proposed solution

The backend should identify records using a globally unique survey ID or a composite identity such as:

```text
deviceId  localId
```

For example:

```text
DEVICE_ANKIT_School_1
DEVICE_POOJA_School_1
```

This ensures that identical local IDs belonging to different devices are treated as separate records.

Additional recommendations:

- Generate a unique survey UUID for every locally created survey.
- Use an idempotency key to prevent duplicate processing during retries.
- Preserve the original local record until the server confirms successful synchronization.
- Use exponential backoff with jitter for retry attempts.
- Synchronize records in manageable batches.
- Log synchronization status, timestamps, and failure reasons.
- Ensure the server handles concurrent requests safely using database transactions and appropriate unique constraints.

#### Automated test coverage

| Test ID | Scenario | Expected result |
|---|---|---|
| TC_API_001 | Two devices sync the same local ID | Both records stored independently |
| TC_API_002 | Retry the same sync request | No duplicate record |
| TC_API_003 | Invalid JSON payload | Request rejected |
| TC_API_004 | Missing mandatory fields | HTTP 400 response |
| TC_API_005 | Concurrent sync requests | Both records preserved |
| TC_API_006 | Failed sync followed by retry | Local data retained and retry succeeds |

**Important:** These tests currently use a local mock HTTP API and an in-memory data store. They demonstrate the intended synchronization contract; they do not validate a production backend.

#### Handling a network drop during photo upload

If the internet disconnects when a photo is 99% uploaded:

1. Retain the original photo in local storage.
2. Maintain the upload status as pending.
3. Record the upload identifier and progress where supported.
4. Resume from the last confirmed chunk if the backend supports resumable uploads.
5. Otherwise, retry the upload safely using the same upload identity.
6. Verify the final uploaded file using its checksum or equivalent integrity validation.
7. Delete the local copy only after successful server confirmation and according to retention requirements.

#### Handling 50,000 simultaneous sync requests

Playwright is suitable for functional API checks, but not for a 50,000-user load test.

I would use k6, JMeter, or Gatling to test:

- Concurrent request handling
- API response times
- Error rates
- Database contention
- Queue capacity
- Rate limiting
- Retry behaviour
- Server resource utilization

The backend should be designed for controlled ingestion, batching, queue processing, and safe retry handling.

### Scenario B: Dynamic Survey Builder and Skip Logic

The Android application renders questions using a JSON survey schema.

Example:

```json
{
  "questionId": "q_4",
  "questionText": "What is your hobby?",
  "visibilityLogic": {
    "enabled": true,
    "targetQuestion": "q_3",
    "condition": "equals",
    "value": "Yes"
  }
}
```

Expected behaviour:

- If q_3 = Yes, display q_4.
- If q_3 = No, hide q_4.
- If the answer changes from Yes to No, hide q_4 again.
- Questions without enabled visibility logic remain visible.

#### Automated test coverage

| Test ID | Scenario | Expected result |
|---|---|---|
| TC_WEB_001 | Hobby question initial state | Hidden |
| TC_WEB_002 | Select Yes | Hobby question visible |
| TC_WEB_003 | Select No | Hobby question hidden |
| TC_WEB_004 | Change Yes to No | Hobby question disappears |
| TC_WEB_005 | Change No to Yes | Hobby question appears |
| TC_WEB_006 | Re-evaluate visibility | Correct visibility maintained |
| TC_WEB_007 | Change hobby visibility | Unrelated questions remain visible |

#### Regression testing strategy

I would maintain schema-driven regression coverage for:

- Required and optional questions
- Text, number, dropdown, radio, and checkbox inputs
- Visibility conditions
- Validation rules
- Matrix questions
- Repeating rosters
- Translated labels
- Schema version changes
- Offline form rendering

**Automate:** Repeated business rules, visibility conditions, validations, and important regression scenarios.

**Exploratory testing:** New question types, unusual combinations, visual layout, usability, localization, and accessibility.

## 6. Part 2 â Android Application Testing

### Scenario C: Room Database and WorkManager

#### Inspect Room database on an unrooted Android device

Recommended approach:

1. Connect the Android device using USB debugging.
2. Confirm the device connection:

```bash
adb devices
```

3. Use Android Studio Database Inspector when the app is debuggable.
4. Alternatively, use `run-as` for a debuggable application package.
5. Inspect the Room SQLite database and verify locally saved survey records.
6. Compare local records before and after synchronization.

For a release application that does not allow debugging, direct database extraction may not be available. I would request a debug build or an application-provided database export.

#### Testing WorkManager

I would verify:

- Sync work is scheduled when a survey is saved.
- Work runs when network constraints are satisfied.
- Work retries after temporary failures.
- Data remains available after process termination.
- Successful sync updates the local status.
- Failed sync does not delete unsynchronized records.

For reliable testing, I would use WorkManager's `TestDriver` in instrumented tests or a debug-only trigger provided by the development team.

ADB can help inspect device state and logs, but a normal shell command cannot universally force an arbitrary WorkManager job to execute immediately.

#### Simulating HTTP 500

Using Charles Proxy or Proxyman:

1. Configure the device to use the proxy.
2. Intercept the sync API request.
3. Return HTTP 500 for the first attempt.
4. Verify that the application retains the survey locally.
5. Restore a successful response.
6. Verify that the next retry succeeds.
7. Confirm that the server does not create duplicates.

Consider certificate pinning and encrypted traffic when configuring the proxy.

### Scenario D: Performance and memory issues

**Problem:** The application crashes or experiences ANRs on devices with 4 GB RAM after several offline training videos.

#### Investigation approach

1. Reproduce the issue on a comparable 4 GB device.
2. Record the app version, Android version, device model, and available storage.
3. Execute multiple training modules without network connectivity.
4. Monitor memory, CPU, storage, and application responsiveness.
5. Capture crash logs and ANR traces.
6. Compare performance before and after repeated training sessions.
7. Share evidence with developers and retest after fixes.

#### Useful ADB commands

Check connected devices:

```bash
adb devices
```

View application logs:

```bash
adb logcat
```

Inspect application memory:

```bash
adb shell dumpsys meminfo <PACKAGE_NAME>
```

Inspect storage:

```bash
adb shell df -h
```

Inspect crash logs:

```bash
adb logcat -b crash
```

Inspect the last ANR information where available:

```bash
adb shell dumpsys activity lastanr
```

#### Tools

- Android Studio Profiler
- ADB and Logcat
- Android Studio Memory Profiler
- CPU Profiler
- Device storage monitoring
- Charles Proxy or Proxyman

#### Potential root causes to investigate

- Memory leaks
- Large bitmap or image allocations
- Video buffers not released
- Multiple media resources retained in memory
- Background tasks consuming excessive resources
- Insufficient storage
- Unresponsive main-thread operations

I would not assume a root cause until profiler data and logs support it.

**Specification clarification:** The supplied Android specification describes mock training videos using thumbnails and a simulated completion button, not a real video player. I would validate the implemented behaviour and clarify whether actual video playback is also expected.

## 7. Scenario E â HFC Validation

High-Frequency Checks validate unusual or inconsistent answers during survey collection.

The Survey Builder documentation supports:

- `formChecks[]`
- `match: all` for AND
- `match: any` for OR
- Actions including `flag_silently`, `reask_once`, `reask_and_flag`, and `block`
- Severity levels such as Soft, Hard, Critical, and Observation

#### Example 1: Age and Education

Rule:

```text
Age < 15 AND Education = College
```

Expected action: `reask_and_flag`.

| Age | Education | Expected result |
|---:|---|---|
| 14 | College | Re-ask and flag |
| 16 | College | Accept |
| 14 | School | Accept |
| 15 | College | Accept |

#### Example 2: Sleep validation

Rule:

```text
Sleep Well = Yes AND Sleep Hours < 6
```

Expected action: Re-ask and flag, according to the assessment scenario.

Test cases should cover:

- Both conditions true
- Only the first condition true
- Only the second condition true
- Neither condition true
- Boundary values
- Missing values
- Corrected answers
- Repeated invalid answers

#### Infinite-loop prevention

The application should maintain a clear re-ask state, avoid repeatedly showing the same prompt indefinitely, and record the final response and flag.

The exact retry limit should be confirmed with the product requirement.

#### Current automation

The file `web-tests/hfc-validation.spec.ts` contains six simulated tests covering the Age/Education scenario.

These tests demonstrate the expected HFC workflow; they are not yet integration tests against the actual application HFC engine.

#### Sample schema issue

The supplied Sleep Hours example contains a visibility condition that shows the hours question only when Sleep Well = No, while its HFC rule checks Sleep Well = Yes.

This makes the HFC condition unreachable in the normal visible form flow. The supplied JSON also contains a missing comma and uses `questioID` in the HFC logic objects.

I would report these as schema defects and request clarification before changing the source data.

## 8. Part 3 â QA Process and AI Integration
### First 30-day QA plan

| Timeline | Activities | Deliverables |
|---|---|---|
| Days 1-7 | Understand application architecture, business requirements, user roles, survey workflows, JSON schema, offline storage, synchronization, and existing defects. | Application understanding document, risk list, initial test scenarios. |
| Days 8-14 | Prepare test strategy, test cases, test data, device coverage, entry/exit criteria, and test environment. Review API contracts and database design. | Test plan, test cases, test data, test environment checklist. |
| Days 15-21 | Execute functional, API, UI, offline-sync, dynamic-form, skip-logic, and HFC testing. Develop and execute Playwright automation. | Automation scripts, execution reports, defect reports. |
| Days 22-30 | Perform regression, negative, compatibility, performance, and exploratory testing. Integrate automation into CI/CD and prepare release quality reports. | Regression report, defect summary, automation execution report, release recommendation. |

### QA Entry Criteria

- Requirements and acceptance criteria are available.
- Test environment and application build are accessible.
- API endpoints and test accounts are available.
- Test data and expected results are prepared.
- Critical dependencies are identified.

### QA Exit Criteria

- All planned critical test cases are executed.
- No open blocker or critical defects remain.
- High-priority defects are resolved or formally accepted.
- Regression testing is completed successfully.
- Test execution and defect reports are shared.
- Release risks are communicated to stakeholders.

### AI-assisted testing

I would use AI as a supporting tool to improve test coverage, analyze complex survey schemas, identify edge cases, and investigate failures.

AI would assist test engineers, but final test scenarios, expected results, and defect decisions would be reviewed and validated by QA.

#### Example 1: AI-based test case generation

Input: Provide the Student Interests & Hobbies survey JSON schema to an AI tool.

Prompt:

"Analyze this survey JSON schema and generate positive, negative, boundary, and edge-case test scenarios.

Focus on:
1. Required field validation.
2. Dropdown and radio button options.
3. Conditional visibility and skip logic.
4. Invalid and missing responses.
5. Dynamic question rendering.
6. Form submission and data persistence.

For every test case, provide test case ID, scenario, test data, expected result, and priority."

Expected benefit:
- Faster test case preparation.
- Better negative and boundary coverage.
- Identification of missing test scenarios.

#### Example 2: AI-based schema validation

I would ask AI to review the survey JSON schema and identify:

- Missing or invalid question IDs.
- Incorrect visibility conditions.
- Invalid validation rules.
- Contradictory HFC conditions.
- Missing mandatory fields.
- Invalid dropdown options.

Example finding:

In the Student Wellbeing Short Survey:
- q_3 (Sleep hours) is visible when q_2 (Slept well) = No.
- However, the sample HFC rule checks q_2 = Yes AND q_3 < 6.

This creates a logical inconsistency because q_3 is hidden when q_2 = Yes.

I would report this as a schema issue and request clarification from the product or development team before changing the expected behavior.

#### Example 3: AI-assisted automation

AI can help:
- Generate Playwright test scenarios from requirements.
- Suggest reliable locators.
- Identify possible missing assertions.
- Explain TypeScript errors.
- Analyze failed test logs.
- Suggest additional regression scenarios.

All AI-generated code would be reviewed, executed, and validated before merging.

#### Responsible use of AI

- Never share production credentials or sensitive personal data.
- Use anonymized test data.
- Verify AI-generated test cases against approved requirements.
- Do not accept AI-generated expected results without validation.
- Keep human QA review as the final decision-making step.


## 9. Part 4 â UX Testing: Training Video Hub

The Training Video Hub must support users with limited reading skills and budget Android devices.

### UX risks and test approach

| Risk | Test approach |
|---|---|
| Small text | Verify readability and font scaling |
| Low contrast | Check visibility in bright outdoor conditions |
| Small buttons | Verify touch target size and ease of tapping |
| Text-heavy instructions | Test comprehension with simple language and visual guidance |
| Unclear video completion | Verify clear completion feedback |
| Slow loading | Test on low-bandwidth networks |
| Network interruption | Verify graceful offline behaviour |
| App crashes during training | Repeat modules on low-memory devices |
| Next button difficult to find | Verify its placement and visibility |
| Language problems | Test supported translations and text layout |

### Reporting UX defects

For each defect, I would record:

- Defect ID
- Device and Android version
- Preconditions
- Steps to reproduce
- Actual result
- Expected result
- Screenshot or screen recording
- Severity and user impact
- Recommended improvement

The aim is to ensure the application remains understandable, accessible, and reliable for its intended users.

## 10. Automation Execution Results

**Latest full-suite execution:** 05 December 2026

The full Playwright test suite was executed locally from the project root.

| Metric | Result |
|---|---:|
| Total tests executed | 19 |
| Passed | 19 |
| Failed | 0 |
| Skipped | 0 |
| Execution time | 6.9 seconds |
| Workers | 2 |
| Overall status | **PASS** |

The TypeScript validation command `npx tsc --noEmit` was also run. It completed without displaying compilation errors.

### Re-run the full test suite

```bash
npx playwright test
```

### Re-run TypeScript validation

```bash
npx tsc --noEmit
```

### Open the HTML report

```bash
npx playwright show-report
```

**Note:** These results are from the local mock/simulated test implementation in this repository. They do not represent execution against a production backend or a real Android application.

## 11. Scope and Limitations

This repository currently demonstrates:

- A mock API for synchronization scenarios
- A local in-memory data store
- A simulated dynamic HTML form
- Simulated HFC behaviour
- Playwright functional test scripts

The following require access to the actual application, backend, or Android build for full validation:

- Production API and database behaviour
- Actual Room database implementation
- Real WorkManager execution
- Actual Android network and photo-upload behaviour
- Real-device performance and ANR investigation
- Integration with the production HFC engine
- 50,000-request load testing

These are documented as additional validation activities rather than claimed as completed tests.

## 12. Conclusion

This assessment demonstrates a structured QA approach covering API automation, dynamic form testing, HFC validation, offline synchronization risks, Android debugging strategy, performance investigation, and UX quality.

The objective is to prevent data loss, ensure correct survey behaviour, protect data integrity during synchronization, and provide a reliable experience for field users working with limited connectivity and budget devices.

---

**Prepared as part of the QA Engineer Take-Home Assessment.**
