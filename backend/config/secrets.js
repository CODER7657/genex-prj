/**
 * Signing secrets, read at the moment they are used.
 *
 * Both secrets used to fall back to a placeholder written in this repository
 * ('your-super-secret-jwt-key'). A deployment that forgot JWT_SECRET would then
 * verify tokens against a string anyone can read here, so anyone could mint a
 * token for any user. In production a missing or placeholder secret is now an
 * error; development and tests keep a fallback so a fresh clone still runs.
 */

const DEV_FALLBACKS = {
  JWT_SECRET: 'dev-only-jwt-secret-not-for-production',
  JWT_REFRESH_SECRET: 'dev-only-refresh-secret-not-for-production',
  SESSION_SECRET: 'dev-only-session-secret-not-for-production',
};

// Values that have shipped in this repository, in code or in .env examples.
const KNOWN_PLACEHOLDERS = new Set([
  'your-super-secret-jwt-key',
  'your-super-secret-session-key',
  ...Object.values(DEV_FALLBACKS),
]);

const secretFor = (name, env = process.env) => {
  if (!(name in DEV_FALLBACKS)) throw new Error(`Unknown secret: ${name}`);
  const value = (env[name] || '').trim();
  const usable = value !== '' && !KNOWN_PLACEHOLDERS.has(value);

  if (usable) return value;
  if (env.NODE_ENV === 'production') {
    throw new Error(`${name} is missing or a known placeholder; refusing to sign or verify with it in production`);
  }
  return DEV_FALLBACKS[name];
};

module.exports = { secretFor, KNOWN_PLACEHOLDERS };
