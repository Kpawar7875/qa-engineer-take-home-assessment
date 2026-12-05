
import { test, expect } from '@playwright/test';
import {
    createServer,
    type Server,
    type IncomingMessage,
    type ServerResponse
} from 'node:http';
import type { AddressInfo } from 'node:net';

// --------------------------------------------------
// 1. Types
// --------------------------------------------------

interface SyncSurveyPayload {
    deviceId: string;
    localId: string;
    schoolName: string;
    studentCount: number;
}

interface SyncResponse {
    status: string;
    message: string;
    recordKey?: string;
}

// --------------------------------------------------
// 2. Global variables
// --------------------------------------------------

let server: Server;
let baseURL = '';

const schoolRecords = new Map<string, SyncSurveyPayload>();

// Simulated offline local storage
const localSurveyQueue = new Map<string, SyncSurveyPayload>();

// Tracks which records have already received HTTP 500
const failedOnceKeys = new Set<string>();

// --------------------------------------------------
// 3. Payload validation
// --------------------------------------------------

function isSyncSurveyPayload(
    value: unknown
): value is SyncSurveyPayload {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const payload = value as Record<string, unknown>;

    return (
        typeof payload.deviceId === 'string' &&
        payload.deviceId.trim().length > 0 &&
        typeof payload.localId === 'string' &&
        payload.localId.trim().length > 0 &&
        typeof payload.schoolName === 'string' &&
        payload.schoolName.trim().length > 0 &&
        typeof payload.studentCount === 'number' &&
        Number.isFinite(payload.studentCount)
    );
}

// --------------------------------------------------
// 4. Mock API request handler
// --------------------------------------------------

function handleRequest(
    req: IncomingMessage,
    res: ServerResponse
): void {

    if (req.method !== 'POST' || req.url !== '/sync-survey') {
        res.writeHead(404, {
            'Content-Type': 'application/json'
        });

        res.end(JSON.stringify({
            status: 'error',
            message: 'Endpoint not found'
        }));

        return;
    }

    let body = '';

    req.on('data', (chunk: Buffer) => {
        body += chunk.toString();
    });

    req.on('end', () => {

        let parsedPayload: unknown;

        // Parse JSON
        try {
            parsedPayload = JSON.parse(body);
        } catch {
            res.writeHead(400, {
                'Content-Type': 'application/json'
            });

            res.end(JSON.stringify({
                status: 'error',
                message: 'Invalid JSON payload'
            }));

            return;
        }

        // Validate mandatory fields
        if (!isSyncSurveyPayload(parsedPayload)) {
            res.writeHead(400, {
                'Content-Type': 'application/json'
            });

            res.end(JSON.stringify({
                status: 'error',
                message: 'Missing or invalid mandatory fields'
            }));

            return;
        }

        const payload = parsedPayload;

        // Composite key prevents different devices
        // from overwriting each other's local records.
        const recordKey = `${payload.deviceId}_${payload.localId}`;

        // Simulate HTTP 500 on the first request only
        if (
            req.headers['x-simulate-failure'] === 'once' &&
            !failedOnceKeys.has(recordKey)
        ) {
            failedOnceKeys.add(recordKey);

            res.writeHead(500, {
                'Content-Type': 'application/json'
            });

            res.end(JSON.stringify({
                status: 'error',
                message: 'Internal Server Error'
            }));

            return;
        }

        // Save record only if it does not already exist
        if (!schoolRecords.has(recordKey)) {
            schoolRecords.set(recordKey, payload);
        }

        const response: SyncResponse = {
            status: 'success',
            message: 'Survey synced successfully',
            recordKey
        };

        res.writeHead(200, {
            'Content-Type': 'application/json'
        });

        res.end(JSON.stringify(response));
    });
}

// --------------------------------------------------
// 5. Start mock API server
// --------------------------------------------------

test.beforeAll(async () => {

    server = createServer(handleRequest);

    await new Promise<void>((resolve, reject) => {

        server.once('error', reject);

        server.listen(0, '127.0.0.1', () => {
            server.removeListener('error', reject);
            resolve();
        });
    });

    const address = server.address();

    if (!address || typeof address === 'string') {
        throw new Error('Unable to start mock API server');
    }

    const serverAddress = address as AddressInfo;

    baseURL = `http://127.0.0.1:${serverAddress.port}`;
});

// --------------------------------------------------
// 6. Stop mock API server
// --------------------------------------------------

test.afterAll(async () => {

    if (!server) {
        return;
    }

    await new Promise<void>((resolve, reject) => {

        server.close((error) => {
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        });
    });
});

// --------------------------------------------------
// 7. Reset test data before every test
// --------------------------------------------------

test.beforeEach(() => {
    schoolRecords.clear();
    localSurveyQueue.clear();
    failedOnceKeys.clear();
});

// --------------------------------------------------
// TC_API_001
// Different devices use the same local ID
// Both school records must be stored separately.
// --------------------------------------------------

test(
    'TC_API_001 - Ankit and Pooja should sync separate schools with the same local ID',
    async ({ request }) => {

        const ankitPayload: SyncSurveyPayload = {
            deviceId: 'DEVICE_ANKIT',
            localId: 'School_1',
            schoolName: 'ABC School',
            studentCount: 100
        };

        const poojaPayload: SyncSurveyPayload = {
            deviceId: 'DEVICE_POOJA',
            localId: 'School_1',
            schoolName: 'XYZ School',
            studentCount: 200
        };

        const ankitResponse = await request.post(
            `${baseURL}/sync-survey`,
            { data: ankitPayload }
        );

        const poojaResponse = await request.post(
            `${baseURL}/sync-survey`,
            { data: poojaPayload }
        );

        expect(ankitResponse.status()).toBe(200);
        expect(poojaResponse.status()).toBe(200);

        expect(schoolRecords.size).toBe(2);

        expect(
            schoolRecords.get('DEVICE_ANKIT_School_1')?.schoolName
        ).toBe('ABC School');

        expect(
            schoolRecords.get('DEVICE_POOJA_School_1')?.schoolName
        ).toBe('XYZ School');
    }
);

// --------------------------------------------------
// TC_API_002
// Retrying the same sync must not create duplicates.
// --------------------------------------------------

test(
    'TC_API_002 - Retrying the same sync should not create duplicate records',
    async ({ request }) => {

        const payload: SyncSurveyPayload = {
            deviceId: 'DEVICE_ANKIT',
            localId: 'School_1',
            schoolName: 'ABC School',
            studentCount: 100
        };

        const firstResponse = await request.post(
            `${baseURL}/sync-survey`,
            { data: payload }
        );

        const secondResponse = await request.post(
            `${baseURL}/sync-survey`,
            { data: payload }
        );

        expect(firstResponse.status()).toBe(200);
        expect(secondResponse.status()).toBe(200);

        expect(schoolRecords.size).toBe(1);
    }
);

// --------------------------------------------------
// TC_API_003
// Invalid JSON should return HTTP 400.
// --------------------------------------------------


test(
    'TC_API_003 - API should reject invalid JSON payload',
    async ({ request }) => {

        const invalidJson = '{invalid-json';

        const response = await request.post(
            `${baseURL}/sync-survey`,
            {
                data: Buffer.from(invalidJson, 'utf8'),
                headers: {
                    'Content-Type': 'application/json'
                }
            }
        );

        // Verify HTTP 400 response
        expect(response.status()).toBe(400);

        const responseBody = await response.json();

        // Verify error response
        expect(responseBody.status).toBe('error');

        expect(responseBody.message).toBe(
            'Invalid JSON payload'
        );
    }
);

// --------------------------------------------------
// TC_API_004
// Missing mandatory fields should return HTTP 400.
// --------------------------------------------------

test(
    'TC_API_004 - API should reject missing mandatory fields',
    async ({ request }) => {

        const invalidPayload = {
            deviceId: 'DEVICE_ANKIT',
            localId: '',
            schoolName: 'ABC School',
            studentCount: 100
        };

        const response = await request.post(
            `${baseURL}/sync-survey`,
            {
                data: invalidPayload
            }
        );

        expect(response.status()).toBe(400);

        const responseBody = await response.json();

        expect(responseBody.status).toBe('error');

        expect(responseBody.message).toBe(
            'Missing or invalid mandatory fields'
        );

        expect(schoolRecords.size).toBe(0);
    }
);

// --------------------------------------------------
// TC_API_005
// Concurrent requests must preserve both records.
// --------------------------------------------------

test(
    'TC_API_005 - Concurrent sync should preserve both school records',
    async ({ request }) => {

        const ankitPayload: SyncSurveyPayload = {
            deviceId: 'DEVICE_ANKIT',
            localId: 'School_1',
            schoolName: 'ABC School',
            studentCount: 100
        };

        const poojaPayload: SyncSurveyPayload = {
            deviceId: 'DEVICE_POOJA',
            localId: 'School_1',
            schoolName: 'XYZ School',
            studentCount: 200
        };

        // Send both requests simultaneously
        const [ankitResponse, poojaResponse] = await Promise.all([
            request.post(`${baseURL}/sync-survey`, {
                data: ankitPayload
            }),
            request.post(`${baseURL}/sync-survey`, {
                data: poojaPayload
            })
        ]);

        expect(ankitResponse.status()).toBe(200);
        expect(poojaResponse.status()).toBe(200);

        expect(schoolRecords.size).toBe(2);

        const ankitRecord = schoolRecords.get(
            'DEVICE_ANKIT_School_1'
        );

        expect(ankitRecord).toBeDefined();

        expect(ankitRecord).toMatchObject({
            schoolName: 'ABC School',
            studentCount: 100
        });

        const poojaRecord = schoolRecords.get(
            'DEVICE_POOJA_School_1'
        );

        expect(poojaRecord).toBeDefined();

        expect(poojaRecord).toMatchObject({
            schoolName: 'XYZ School',
            studentCount: 200
        });
    }
);

// --------------------------------------------------
// TC_API_006
// HTTP 500 should not delete local data.
// Retry should successfully sync the record.
// --------------------------------------------------

test(
    'TC_API_006 - Failed sync should retain local data and succeed after retry',
    async ({ request }) => {

        const payload: SyncSurveyPayload = {
            deviceId: 'DEVICE_ANKIT',
            localId: 'School_2',
            schoolName: 'ABC Public School',
            studentCount: 150
        };

        const recordKey = `${payload.deviceId}_${payload.localId}`;

        // Step 1: Save data in simulated local queue
        localSurveyQueue.set(recordKey, payload);

        expect(localSurveyQueue.has(recordKey)).toBe(true);

        // Step 2: First sync attempt returns HTTP 500
        const firstResponse = await request.post(
            `${baseURL}/sync-survey`,
            {
                data: payload,
                headers: {
                    'x-simulate-failure': 'once'
                }
            }
        );

        expect(firstResponse.status()).toBe(500);

        // Step 3: Server should not have saved the record
        expect(schoolRecords.has(recordKey)).toBe(false);

        // Step 4: Local data must remain available
        expect(localSurveyQueue.has(recordKey)).toBe(true);

        // Step 5: Retry the same survey
        const retryResponse = await request.post(
            `${baseURL}/sync-survey`,
            {
                data: payload,
                headers: {
                    'x-simulate-failure': 'once'
                }
            }
        );

        expect(retryResponse.status()).toBe(200);

        const responseBody = await retryResponse.json();

        expect(responseBody.status).toBe('success');

        // Step 6: Verify server saved the record
        expect(schoolRecords.has(recordKey)).toBe(true);

        expect(schoolRecords.get(recordKey)).toMatchObject({
            schoolName: 'ABC Public School',
            studentCount: 150
        });

        // Step 7: Remove local data only after successful sync
        localSurveyQueue.delete(recordKey);

        expect(localSurveyQueue.has(recordKey)).toBe(false);
    }
);
