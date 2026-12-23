const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { passwordUtils, tokenUtils, logger } = require('../middlewares/auth');
const { errorHandler } = require('../middlewares/security');

afterEach(() => jest.restoreAllMocks());

test.each([
  [bcrypt, 'hash', () => passwordUtils.hash('password'), 'Password hashing failed'],
  [bcrypt, 'compare', () => passwordUtils.compare('password', 'hash'), 'Password verification failed'],
  [jwt, 'sign', () => tokenUtils.generate({ userId: 1 }), 'Token generation failed'],
  [jwt, 'sign', () => tokenUtils.generateRefresh({ userId: 1 }), 'Refresh token generation failed'],
])('%s %s preserves the cause and the wrapper message', async (dependency, method, invoke, message) => {
  const original = new Error('private dependency failure');
  jest.spyOn(dependency, method).mockImplementationOnce(() => { throw original; });
  jest.spyOn(logger, 'error').mockImplementation(() => {});

  const wrapped = await Promise.resolve().then(invoke).catch(error => error);

  expect(wrapped).toBeInstanceOf(Error);
  expect(wrapped.message).toBe(message);
  expect(wrapped.cause).toBe(original);
});

test.each(['production', 'development'])('the HTTP error handler omits the cause in %s', async (environment) => {
  jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: environment });
  const original = Object.assign(new Error('private dependency failure'), {
    name: 'UnauthorizedError',
    statusCode: 401,
  });
  jest.spyOn(bcrypt, 'hash').mockRejectedValueOnce(original);
  jest.spyOn(logger, 'error').mockImplementation(() => {});
  const wrapped = await passwordUtils.hash('password').catch(error => error);

  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  errorHandler(wrapped, { requestId: 'test-request', path: '/test' }, res);

  expect(res.status).toHaveBeenCalledWith(500);
  const [body] = res.json.mock.calls[0];
  expect(body).toEqual({
    error: 'Internal Server Error',
    code: 'INTERNAL_SERVER_ERROR',
    requestId: 'test-request',
    timestamp: expect.any(String),
    ...(environment === 'development' ? {
      details: 'Password hashing failed',
      stack: expect.any(String),
    } : {}),
  });
  expect(JSON.stringify(body)).not.toContain(original.message);
});
