# Android Offline, Background Sync, and Performance Test Plan

## Test environment
- Android device representative of the supported low-end device profile (include a 4 GB RAM device for the stated scenario).
- Debuggable application build where possible.
- USB debugging and ADB.
- Android Studio Profiler and Logcat.
- Charles Proxy or Proxyman for network simulation.
- Test account and non-sensitive test survey data.

Record device model, Android version, app build, available RAM/storage, network profile, and test date for every run.

## Room database inspection
1. Connect the device and run `adb devices`.
2. Use Android Studio Database Inspector for a debuggable app.
3. Alternatively, use `run-as <applicationId>` only when the package is debuggable and permits it.
4. Inspect the Room database tables and survey status fields.
5. Compare local records before sync, after a failed sync, and after a successful sync.

A normal unrooted production/release app may not permit direct database extraction. Request a debug build or app-provided export rather than assuming the database can be pulled.

## WorkManager validation
- Verify work is enqueued when a survey is saved.
- Verify network constraints prevent execution while offline.
- Restore network and verify eligible work runs.
- Simulate a temporary server error and verify retry/backoff.
- Kill/restart the app process and verify persisted work/data behaves as designed.
- Verify successful sync updates local status and failed sync retains the record.

Prefer WorkManager `TestDriver` in instrumented tests. ADB does not provide a universal command to force any arbitrary WorkManager job to run immediately; use a debug-only app trigger or test instrumentation if the app provides one.

## HTTP 500 / network interruption
1. Configure the device proxy.
2. Intercept the sync endpoint and return HTTP 500 for a controlled attempt.
3. Verify the record remains in Room and is marked pending/retryable.
4. Restore a successful response.
5. Verify retry completes and no duplicate server record is created.
6. Repeat with connection loss and delayed response.
7. Consider certificate pinning, HTTPS inspection setup, and proxy limitations.

## Training performance and ANR investigation
1. Reproduce on the target low-memory device.
2. Capture a baseline memory/CPU profile.
3. Complete repeated training modules offline according to the actual implementation.
4. Capture memory after each module and after navigating away/back.
5. Review heap allocations, retained objects, bitmap/media buffers, CPU spikes, and main-thread work.
6. Capture crash/ANR evidence.
7. Repeat after a fix and compare measurements.

The supplied Android specification describes simulated video completion using a thumbnail and button rather than a real video player. If the delivered app includes real playback, confirm that requirement and test actual media lifecycle/resource release.

## Useful ADB commands

```bash
adb devices
adb logcat
adb logcat -b crash
adb shell dumpsys meminfo <PACKAGE_NAME>
adb shell df -h
adb shell dumpsys activity lastanr
```

Commands may vary by Android version/device. `dumpsys activity lastanr` may not be available or may not expose the full trace; collect a bug report or Android Studio diagnostics when needed.

## Evidence and exit criteria
- No survey loss after network failure/retry.
- No duplicate records after repeated sync.
- Work executes when constraints are met.
- No reproducible crash/ANR in the agreed test cycle.
- Memory returns to an acceptable level after media/module navigation.
- Attach logs, profiler captures, proxy session, and reproducible steps.

