import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import app from '../src/app';
import {
  resetStore,
  SEEDED_CALLER_PHONE,
  SEEDED_LISTENER,
} from '../src/models/store';
import { CallResult, OtpRequestResult, OtpVerifyResult, WalletResult } from '../src/types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const startTestServer = async (): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to resolve test server port');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
};

async function jsonRequest<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const body = (await response.json()) as ApiEnvelope<T>;
  return { status: response.status, body };
}

async function authenticateAndTopUp(
  baseUrl: string,
  topUpAmount: number,
): Promise<string> {
  const otpReq = await jsonRequest<OtpRequestResult>(
    baseUrl,
    '/auth/otp/request',
    {
      method: 'POST',
      body: JSON.stringify({ phone: SEEDED_CALLER_PHONE }),
    },
  );
  assert.equal(otpReq.status, 200);
  assert.ok(otpReq.body.data.devCode);

  const otpVerify = await jsonRequest<OtpVerifyResult>(
    baseUrl,
    '/auth/otp/verify',
    {
      method: 'POST',
      body: JSON.stringify({
        phone: SEEDED_CALLER_PHONE,
        code: otpReq.body.data.devCode,
      }),
    },
  );
  assert.equal(otpVerify.status, 200);
  const token = otpVerify.body.data.token;

  if (topUpAmount > 0) {
    const topUp = await jsonRequest<WalletResult>(baseUrl, '/wallet/topups', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount: topUpAmount }),
    });
    assert.equal(topUp.status, 200);
    assert.equal(topUp.body.data.balance, topUpAmount);
  }

  return token;
}

test('double heartbeat in the same minute results in only one charge', async (t) => {
  resetStore();
  t.mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });
  const server = await startTestServer();

  try {
    const token = await authenticateAndTopUp(server.baseUrl, 5);
    const authHeaders = { Authorization: `Bearer ${token}` };

    // Start call at t = 0s -> minute 1 charged (balance: 5 -> 4)
    const startRes = await jsonRequest<CallResult>(server.baseUrl, '/calls', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ listener_id: SEEDED_LISTENER.id }),
    });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.data.billedMinutes, 1);
    assert.equal(startRes.body.data.totalCharged, 1);
    assert.equal(startRes.body.data.balanceRemaining, 4);

    const callId = startRes.body.data.callId;

    // Two heartbeats inside minute 1 (t = 15s and t = 30s) -> still ₹1 total
    t.mock.timers.tick(15_000);
    const hb1 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hb1.body.data.totalCharged, 1);
    assert.equal(hb1.body.data.balanceRemaining, 4);

    t.mock.timers.tick(15_000);
    const hb2 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hb2.body.data.totalCharged, 1);
    assert.equal(hb2.body.data.balanceRemaining, 4);

    // Advance to t = 61s (minute 2 starts) -> bills ₹2 total, balance = 3
    t.mock.timers.tick(31_000);
    const hb3 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hb3.body.data.elapsedSeconds, 61);
    assert.equal(hb3.body.data.billedMinutes, 2);
    assert.equal(hb3.body.data.totalCharged, 2);
    assert.equal(hb3.body.data.balanceRemaining, 3);

    // Second heartbeat inside minute 2 (t = 75s) -> MUST NOT charge again
    t.mock.timers.tick(14_000);
    const hb4 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hb4.body.data.elapsedSeconds, 75);
    assert.equal(hb4.body.data.billedMinutes, 2);
    assert.equal(hb4.body.data.totalCharged, 2);
    assert.equal(hb4.body.data.balanceRemaining, 3);
  } finally {
    await server.close();
  }
});

test('call auto-ends at zero balance with no extra debit', async (t) => {
  resetStore();
  t.mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });
  const server = await startTestServer();

  try {
    // Seed wallet with ₹2
    const token = await authenticateAndTopUp(server.baseUrl, 2);
    const authHeaders = { Authorization: `Bearer ${token}` };

    // t = 0s: connect debits ₹1 (balance: 1)
    const startRes = await jsonRequest<CallResult>(server.baseUrl, '/calls', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ listener_id: SEEDED_LISTENER.id }),
    });
    assert.equal(startRes.body.data.status, 'active');
    assert.equal(startRes.body.data.balanceRemaining, 1);

    const callId = startRes.body.data.callId;

    // t = 61s: minute 2 starts -> debits ₹1 (balance reaches 0, minute 2 paid)
    t.mock.timers.tick(61_000);
    const hbMin2 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hbMin2.body.data.status, 'active');
    assert.equal(hbMin2.body.data.totalCharged, 2);
    assert.equal(hbMin2.body.data.balanceRemaining, 0);

    // t = 121s: minute 3 starts, balance is 0 -> auto-ends with NO extra debit
    t.mock.timers.tick(60_000);
    const hbMin3 = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${callId}/heartbeat`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(hbMin3.body.data.status, 'ended');
    assert.equal(hbMin3.body.data.endReason, 'zero_balance');
    assert.equal(hbMin3.body.data.billedMinutes, 2);
    assert.equal(hbMin3.body.data.totalCharged, 2);
    assert.equal(hbMin3.body.data.balanceRemaining, 0);

    // Wallet endpoint also confirms balance is strictly 0 (never negative)
    const walletRes = await jsonRequest<WalletResult>(
      server.baseUrl,
      '/wallet',
      { method: 'GET', headers: authHeaders },
    );
    assert.equal(walletRes.body.data.balance, 0);
  } finally {
    await server.close();
  }
});

test('double-tap start call returns same active call without double charging', async (t) => {
  resetStore();
  t.mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });
  const server = await startTestServer();

  try {
    const token = await authenticateAndTopUp(server.baseUrl, 5);
    const authHeaders = { Authorization: `Bearer ${token}` };

    const first = await jsonRequest<CallResult>(server.baseUrl, '/calls', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ listener_id: SEEDED_LISTENER.id }),
    });
    const second = await jsonRequest<CallResult>(server.baseUrl, '/calls', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ listener_id: SEEDED_LISTENER.id }),
    });

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(second.body.data.callId, first.body.data.callId);
    assert.equal(second.body.data.totalCharged, 1);
    assert.equal(second.body.data.balanceRemaining, 4);

    // Clean hang-up via /end
    t.mock.timers.tick(10_000);
    const ended = await jsonRequest<CallResult>(
      server.baseUrl,
      `/calls/${first.body.data.callId}/end`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(ended.status, 200);
    assert.equal(ended.body.data.status, 'ended');
    assert.equal(ended.body.data.endReason, 'user_hangup');
    assert.equal(ended.body.data.balanceRemaining, 4);
  } finally {
    await server.close();
  }
});
