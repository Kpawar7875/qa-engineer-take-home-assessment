# Offline Synchronization Test Plan

## Objective
Verify that locally captured surveys are retained safely while offline, synchronized when connectivity returns, and not overwritten or duplicated during retries or concurrent submissions.

## Scope and test boundary
The current Playwright API tests use a local mock HTTP server and an in-memory `Map`. They validate the proposed sync contract only. They do not prove production database transaction behaviour, Android Room persistence, WorkManager scheduling, or actual 50,000-user capacity.

## Identity and idempotency expectations
- A local ID is not globally unique across devices.
- Identify a record with a server-generated survey UUID or a documented composite identity such as `(deviceId, localId)`.
- Repeated delivery of the same logical submission must be idempotent.
- Preserve the local record until the server confirms durable acceptance.
- The backend should enforce uniqueness transactionally, not only in application code.

## Functional test cases

| ID | Priority | Scenario / steps | Expected result | Execution status |
|---|---|---|---|---|
| TC_API_001 | P0 | Sync Ankit and Pooja records with the same `localId` but different `deviceId` values | Both records exist independently | Automated mock test passed |
| TC_API_002 | P0 | Submit the same device/local record twice | One logical record remains; retry is idempotent | Automated mock test passed |
| TC_API_003 | P1 | Submit malformed JSON | API returns a client error and does not persist a record | Automated mock test passed |
| TC_API_004 | P1 | Omit a mandatory field | API returns HTTP 400 and does not persist a record | Automated mock test passed |
| TC_API_005 | P0 | Submit two different device records concurrently using `Promise.all` | Both responses succeed and both records remain | Automated mock test passed |
| TC_API_006 | P0 | Simulate first sync failure, retain local queued data, then retry successfully | Local data remains after failure; retry succeeds without duplicate | Automated mock/simulation test passed |
| TC_API_007 | P1 | Send an unknown device ID or invalid identifier format | API rejects or safely handles it according to contract | Proposed; not yet automated |

## Network interruption during photo upload
1. Start an upload on a test device.
2. Use Charles Proxy or Proxyman to interrupt connectivity near completion.
3. Verify the original image remains in app storage.
4. Verify the upload state remains pending or retryable.
5. Restore connectivity and trigger retry.
6. Verify the server receives a complete image, not a truncated file.
7. Compare checksum or another agreed integrity value.
8. Verify the survey is not duplicated and local cleanup happens only after confirmed success.

**Design dependency:** Resume-from-offset testing is applicable only if the upload API supports resumable/chunked uploads. Otherwise, verify a safe whole-file retry using a stable upload identifier.

## 50,000 simultaneous sync requests
Do not use Playwright functional tests as a load generator. Use k6, JMeter, or Gatling in a controlled performance environment.

Measure:
- Throughput and latency percentiles (p50, p95, p99)
- HTTP 4xx/5xx rates and timeouts
- Queue depth and processing lag
- Database lock/contention and connection-pool saturation
- CPU, memory, network, and autoscaling behaviour
- Duplicate/lost records after the load test

Ramp up traffic in stages; do not jump directly to 50,000 requests. Confirm the intended meaning of “50,000 simultaneous” (virtual users, in-flight requests, or devices) with the system owner.

## Evidence to attach
- Playwright HTML report
- Request/response samples with test data only
- Proxy session or network profile
- App logs and sync status screenshots
- Load-test report when executed against a suitable environment

