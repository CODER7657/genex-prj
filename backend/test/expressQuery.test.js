/**
 * Express 5 made `req.query` read-only, and three sanitizers assign to it.
 *
 * On Express 5 express-mongo-sanitize threw "Cannot set property query" on every
 * request, so /health and every API route answered 500. writableQuery restores the
 * Express 4 behaviour. These tests run the same middleware order as server.js on a
 * real Express app, so they fail if writableQuery is dropped or mounted too late,
 * or if a sanitizer stops doing its job on the query string.
 */
const express = require('express');
const request = require('supertest');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const { writableQuery, sanitizeRequest } = require('../middlewares/security');

const echoApp = ({ withWritableQuery = true } = {}) => {
  const app = express();
  if (withWritableQuery) app.use(writableQuery);
  app.use(mongoSanitize());
  app.use(xss());
  app.use(hpp());
  app.use(sanitizeRequest);
  app.get('/echo', (req, res) => res.json(req.query));
  // Express 5 hands errors to this signature; keep the message for the assertion.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
  return app;
};

describe('writableQuery on Express 5', () => {
  test('is needed: without it the sanitizers cannot assign req.query', async () => {
    const res = await request(echoApp({ withWritableQuery: false })).get('/echo?name=asha');
    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/Cannot set property query/);
  });

  test('lets an ordinary query through unchanged', async () => {
    const res = await request(echoApp()).get('/echo?name=asha&page=2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'asha', page: '2' });
  });

  test('a request with no query string still works', async () => {
    const res = await request(echoApp()).get('/echo');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({});
  });

  test('still strips operator and dotted keys from the query', async () => {
    const res = await request(echoApp()).get('/echo?%24where=sleep(1)&role.admin=true&ok=1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: '1' });
  });

  test('bracket syntax cannot build an operator object (Express 5 parses queries flat)', async () => {
    const res = await request(echoApp()).get('/echo?email%5B%24ne%5D=x');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ 'email[$ne]': 'x' });
    expect(typeof res.body.email).toBe('undefined');
  });

  test('still escapes markup in query values', async () => {
    const res = await request(echoApp()).get('/echo?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E');
    expect(res.status).toBe(200);
    expect(res.body.q).not.toMatch(/<script>/i);
  });

  test('still collapses a repeated parameter to one value (hpp)', async () => {
    const res = await request(echoApp()).get('/echo?mood=calm&mood=angry');
    expect(res.status).toBe(200);
    expect(res.body.mood).toBe('angry');
  });
});

describe('defaultBody on Express 5', () => {
  const { defaultBody } = require('../middlewares/security');
  const bodyApp = (withDefault) => {
    const app = express();
    app.use(express.json());
    if (withDefault) app.use(defaultBody);
    app.post('/echo', (req, res) => res.json({ type: typeof req.body, body: req.body ?? null }));
    return app;
  };

  test('is needed: Express 5 leaves req.body undefined on an empty POST', async () => {
    const res = await request(bodyApp(false)).post('/echo');
    expect(res.body).toEqual({ type: 'undefined', body: null });
  });

  test('turns a missing body into an empty object', async () => {
    const res = await request(bodyApp(true)).post('/echo');
    expect(res.body).toEqual({ type: 'object', body: {} });
  });

  test('leaves a parsed JSON body alone', async () => {
    const res = await request(bodyApp(true)).post('/echo').send({ title: 'Exam week' });
    expect(res.body).toEqual({ type: 'object', body: { title: 'Exam week' } });
  });
});
