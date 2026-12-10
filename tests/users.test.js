const request = require('supertest');
const app = require('../src/app');
const { pool, initDb } = require('../src/db');

const testUser = {
  name: 'Test User',
  email: 'integration.test@example.com',
  password: 'Secret123!',
};

beforeAll(async () => {
  await initDb(); // make sure the users table exists
});

afterEach(async () => {
  // Clean up test data after every test
  await pool.query('DELETE FROM users WHERE email = $1', [testUser.email]);
});

afterAll(async () => {
  await pool.end(); // close DB connection
});

describe('POST /users', () => {
  it('creates a user and stores it in the database', async () => {
    const res = await request(app).post('/users').send(testUser);

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.email).toBe(testUser.email);
    expect(res.body).not.toHaveProperty('password');

    // Verify directly in PostgreSQL
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [
      testUser.email,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe(testUser.name);
    expect(rows[0].email).toBe(testUser.email);
    expect(rows[0].password).not.toBe(testUser.password); // stored hashed
  });

  it('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/users').send({ email: testUser.email });
    expect(res.statusCode).toBe(400);
  });

  it('returns 409 for a duplicate email', async () => {
    await request(app).post('/users').send(testUser);
    const res = await request(app).post('/users').send(testUser);
    expect(res.statusCode).toBe(409);
  });
}); 