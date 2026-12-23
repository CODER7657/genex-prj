import { afterEach, expect, it, vi } from 'vitest';
import { apiService } from '../apiService';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  [{ message: 'Service offline' }, 'Service offline'],
  ['Service offline', undefined],
  [null, undefined],
])('reports an unhealthy status when fetch rejects with %j', async (reason, message) => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(reason));
  vi.spyOn(console, 'error').mockImplementation(() => {});

  await expect(apiService.healthCheck()).resolves.toStrictEqual({
    status: 'unhealthy',
    error: message,
  });
});
