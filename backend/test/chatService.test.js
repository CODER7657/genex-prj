jest.mock('openai', () => jest.fn());
jest.mock('../models', () => ({ db: null }));
jest.mock('winston', () => ({
  createLogger: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }),
  format: { combine: jest.fn(), timestamp: jest.fn(), errors: jest.fn(), json: jest.fn(), simple: jest.fn() },
  transports: { Console: jest.fn(), File: jest.fn() },
}));

const OpenAI = require('openai');

const create = jest.fn();
const message = 'I have a headache today.';
let chatService;

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    GEMINI_API_KEY: '',
    OPENAI_API_KEY: 'mock-openai-key',
  });
  create.mockReset();
  OpenAI.mockImplementation(() => ({ chat: { completions: { create } } }));
  jest.isolateModules(() => {
    chatService = require('../ai/chatService');
  });
});

afterEach(() => jest.restoreAllMocks());

function generateResponse() {
  return chatService.generateResponse(message, [], { detected: false }, chatService.analyzeSentiment(message));
}

test('uses the OpenAI completion when Gemini is unavailable', async () => {
  const content = 'That sounds uncomfortable. What would help you feel more at ease?';
  create.mockResolvedValueOnce({ choices: [{ message: { content } }] });

  await expect(generateResponse()).resolves.toEqual({ content, source: 'openai' });
  expect(create).toHaveBeenCalledWith({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: expect.any(String) },
      { role: 'user', content: expect.stringContaining(message) },
    ],
    max_tokens: 500,
    temperature: 0.7,
  });
});

test('uses the local fallback when the OpenAI API rejects the request', async () => {
  create.mockRejectedValueOnce(new Error('API unavailable'));

  await expect(generateResponse()).resolves.toEqual({
    content: expect.stringContaining('dealing with a headache'),
    source: 'fallback_error',
    confidence: 0.5,
  });
  expect(create).toHaveBeenCalledTimes(1);
});
