/**
 * config/secrets.js: a missing or placeholder signing secret must never be used
 * in production, and development must still run on a fresh clone.
 */
const jwt = require('jsonwebtoken');
const { secretFor, KNOWN_PLACEHOLDERS } = require('../config/secrets');

const NAMES = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'SESSION_SECRET'];
const REAL = 'a-real-secret-from-the-environment-0123456789';

describe('secretFor', () => {
  test.each(NAMES)('%s: a real value is returned as is, in any environment', (name) => {
    expect(secretFor(name, { [name]: REAL, NODE_ENV: 'production' })).toBe(REAL);
    expect(secretFor(name, { [name]: REAL, NODE_ENV: 'development' })).toBe(REAL);
  });

  test.each(NAMES)('%s: production refuses a missing value', (name) => {
    expect(() => secretFor(name, { NODE_ENV: 'production' })).toThrow(name);
    expect(() => secretFor(name, { [name]: '   ', NODE_ENV: 'production' })).toThrow(name);
  });

  test.each([...KNOWN_PLACEHOLDERS])('production refuses the placeholder %s', (placeholder) => {
    expect(() => secretFor('JWT_SECRET', { JWT_SECRET: placeholder, NODE_ENV: 'production' })).toThrow();
  });

  test.each(NAMES)('%s: development falls back to a dev-only value', (name) => {
    const value = secretFor(name, { NODE_ENV: 'development' });
    expect(value).toMatch(/^dev-only-/);
    expect(secretFor(name, {})).toBe(value);
  });

  test('the three dev fallbacks differ, so an access token is not a refresh token', () => {
    const values = NAMES.map((name) => secretFor(name, {}));
    expect(new Set(values).size).toBe(3);
  });

  test('an unknown name is a programming error', () => {
    expect(() => secretFor('NOT_A_SECRET', {})).toThrow('Unknown secret');
  });
});

describe('tokenUtils in production without JWT_SECRET', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  test('a token forged with the old placeholder is refused, not accepted', () => {
    const { tokenUtils } = require('../middlewares/auth');
    const forged = jwt.sign({ userId: 1 }, 'your-super-secret-jwt-key', {
      issuer: 'mental-wellness-ai',
      audience: 'mental-wellness-users',
      algorithm: 'HS256',
    });
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    expect(tokenUtils.verify(forged).valid).toBe(false);
    expect(() => tokenUtils.generate({ userId: 1 })).toThrow();
  });

  test('with a real secret, tokens round trip', () => {
    const { tokenUtils } = require('../middlewares/auth');
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = REAL;
    const result = tokenUtils.verify(tokenUtils.generate({ userId: 7 }));
    expect(result.valid).toBe(true);
    expect(result.payload.userId).toBe(7);
  });
});
