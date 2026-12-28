import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isConfirmedAuthFailure,
  restoreSession,
} from '../src/utils/authSession.js';

const user = { _id: 'user-1', role: 'guest' };

test('transient /auth/me failures preserve the saved session', async () => {
  const transientErrors = [
    new Error('Network Error'),
    { code: 'ECONNABORTED' },
    { response: { status: 500 } },
    { response: { status: 502 } },
    { response: { status: 503 } },
    { response: { status: 429 } },
  ];

  for (const error of transientErrors) {
    const result = await restoreSession({
      getMe: async () => {
        throw error;
      },
    });
    assert.equal(result.status, 'preserve');
    assert.equal(isConfirmedAuthFailure(error), false);
  }
});

test('confirmed 401 and 403 /auth/me responses clear the session', async () => {
  for (const status of [401, 403]) {
    const error = { response: { status } };
    const result = await restoreSession({
      getMe: async () => {
        throw error;
      },
    });
    assert.equal(result.status, 'clear');
    assert.equal(isConfirmedAuthFailure(error), true);
  }
});

test('/auth/me success restores the user', async () => {
  const result = await restoreSession({ getMe: async () => user });
  assert.deepEqual(result, { status: 'authenticated', user });
});

test('cancelled session restoration does not update or clear auth state', async () => {
  const resolved = await restoreSession({
    getMe: async () => user,
    isCancelled: () => true,
  });
  assert.deepEqual(resolved, { status: 'cancelled' });

  const rejected = await restoreSession({
    getMe: async () => {
      throw { response: { status: 401 } };
    },
    isCancelled: () => true,
  });
  assert.deepEqual(rejected, { status: 'cancelled' });
});
