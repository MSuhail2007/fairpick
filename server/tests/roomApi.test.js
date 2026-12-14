import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('GET /api/health', () => {
  it('returns 200 OK with status ok', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toHaveProperty('status', 'ok');
  });
});

describe('POST /api/rooms validation', () => {
  it('rejects less than 2 options', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .send({ title: 'test', options: ['onlyone'] });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'Validation failed');
  });

  it('rejects duplicate option names', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .send({ title: 'test', options: ['valid', 'valid'] });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'Validation failed');
  });
});

describe('POST /api/rooms/:code/lock', () => {
  it('returns 403 when x-host-token is missing', async () => {
    const res = await request(app)
      .post('/api/rooms/ABC123/lock')
      .expect(403);
    expect(res.body).toHaveProperty('error', 'Host authorization token is required.');
  });
});