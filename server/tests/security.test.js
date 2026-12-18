import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import Complaint from '../models/Complaint.js';
import { AUTH_COOKIE_NAME, getJwtSecret } from '../middleware/auth.js';
import { resolveSeedPassword } from '../utils/seed.js';
import { COMPLAINT_STATUSES, ROLES } from '../utils/constants.js';
import {
  createUserWithRole,
  createValidPngBuffer,
  INVALID_SVG_XSS_BUFFER,
  VALID_JPEG_BUFFER,
  VALID_WEBP_BUFFER
} from './helpers.js';

async function loginAgent(email, password = 'Password123') {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password });
  return agent;
}

describe('Security Hardening, JWT, CSRF, Role Escalation, Seed & Upload Guards', () => {
  const origNodeEnv = process.env.NODE_ENV;
  const origJwtSecret = process.env.JWT_SECRET;
  const origEnforceCsrf = process.env.ENFORCE_CSRF_ORIGIN;

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
    process.env.JWT_SECRET = origJwtSecret;
    if (origEnforceCsrf === undefined) {
      delete process.env.ENFORCE_CSRF_ORIGIN;
    } else {
      process.env.ENFORCE_CSRF_ORIGIN = origEnforceCsrf;
    }
  });

  describe('JWT Secret & Token Validation', () => {
    it('rejects missing, short, or placeholder JWT secrets outside test mode', () => {
      process.env.NODE_ENV = 'production';

      process.env.JWT_SECRET = '';
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'short_secret';
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'replace_with_64_byte_random_hex_secret';
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'civicfix_test_only_jwt_secret_key_at_least_32_chars';
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'a'.repeat(64);
      expect(getJwtSecret()).toBe('a'.repeat(64));
    });

    it('rejects expired, tampered, unsigned (alg=none), malformed JWTs, and deactivated accounts', async () => {
      const user = await createUserWithRole({ email: 'jwt.user@example.com', role: ROLES.CITIZEN });
      const secret = getJwtSecret();

      const expiredToken = jwt.sign({ sub: user._id.toString(), role: user.role }, secret, {
        algorithm: 'HS256',
        expiresIn: '-10s'
      });
      const wrongSecretToken = jwt.sign(
        { sub: user._id.toString(), role: user.role },
        'wrong_secret_key_completely_different_from_real_secret',
        { algorithm: 'HS256', expiresIn: '1h' }
      );
      const algNoneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
        'base64url'
      )}.${Buffer.from(JSON.stringify({ sub: user._id.toString(), role: 'ADMIN' })).toString(
        'base64url'
      )}.`;

      for (const badToken of [expiredToken, wrongSecretToken, algNoneToken, 'not.a.jwt']) {
        const bearerRes = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${badToken}`);
        expect(bearerRes.status).toBe(401);

        const cookieRes = await request(app)
          .get('/api/auth/me')
          .set('Cookie', `${AUTH_COOKIE_NAME}=${badToken}`);
        expect(cookieRes.status).toBe(401);
      }

      // Valid token for deactivated user must be rejected
      const deactivated = await createUserWithRole({
        email: 'deactivated@example.com',
        role: ROLES.CITIZEN,
        isActive: false
      });
      const activeTokenForInactiveUser = jwt.sign(
        { sub: deactivated._id.toString(), role: deactivated.role },
        secret,
        { algorithm: 'HS256', expiresIn: '1h' }
      );
      const inactiveRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${activeTokenForInactiveUser}`);
      expect(inactiveRes.status).toBe(401);
    });
  });

  describe('Production Seed Credential Guard', () => {
    it('blocks production seeding by default or with default/weak password and allows explicit strong password', () => {
      expect(() => resolveSeedPassword({ NODE_ENV: 'production' })).toThrow(
        /Refusing to seed demo accounts in production/i
      );

      expect(() =>
        resolveSeedPassword({
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'true',
          SEED_DEMO_PASSWORD: 'CivicFix@2026'
        })
      ).toThrow(/non-default SEED_DEMO_PASSWORD/i);

      expect(() =>
        resolveSeedPassword({
          NODE_ENV: 'production',
          ALLOW_PRODUCTION_SEED: 'true',
          SEED_DEMO_PASSWORD: 'weak'
        })
      ).toThrow(/non-default SEED_DEMO_PASSWORD/i);

      const strongProd = resolveSeedPassword({
        NODE_ENV: 'production',
        ALLOW_PRODUCTION_SEED: 'true',
        SEED_DEMO_PASSWORD: 'StrongProd#Seed99!'
      });
      expect(strongProd).toBe('StrongProd#Seed99!');
    });
  });

  describe('Role & Jurisdiction Escalation Prevention', () => {
    it('prevents privilege escalation on registration, profile updates, and admin/maintenance endpoints', async () => {
      // Cannot register as MAINTENANCE
      const regMaint = await request(app).post('/api/auth/register').send({
        name: 'Rogue Tech',
        email: 'rogue@example.com',
        password: 'Password123',
        area: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        role: 'MAINTENANCE'
      });
      expect(regMaint.status).toBe(400);

      const citizen = await createUserWithRole({ email: 'esc.cit@example.com', role: ROLES.CITIZEN });
      const adminMys = await createUserWithRole({
        email: 'esc.adm@example.com',
        role: ROLES.ADMIN,
        city: 'Mysuru',
        state: 'Karnataka'
      });
      const team = await createUserWithRole({
        email: 'esc.team@example.com',
        role: ROLES.MAINTENANCE,
        city: 'Bengaluru'
      });

      const citAgent = await loginAgent(citizen.email);
      const admAgent = await loginAgent(adminMys.email);
      const teamAgent = await loginAgent(team.email);

      // Mass assignment of role or isActive on profile rejected by Zod .strict()
      const profileRoleEsc = await citAgent
        .patch('/api/users/profile')
        .send({ name: 'Hacker', role: 'ADMIN' });
      expect(profileRoleEsc.status).toBe(400);

      const profileActiveEsc = await citAgent
        .patch('/api/users/profile')
        .send({ isActive: false });
      expect(profileActiveEsc.status).toBe(400);

      // Citizen & Maintenance cannot create staff accounts or verify completions
      const citCreateStaff = await citAgent.post('/api/admin/teams').send({
        name: 'Fake Admin',
        email: 'fake.adm@example.com',
        password: 'Password123',
        role: 'ADMIN',
        area: 'A',
        city: 'Bengaluru',
        state: 'Karnataka'
      });
      expect(citCreateStaff.status).toBe(403);

      const teamCreateStaff = await teamAgent.post('/api/admin/teams').send({
        name: 'Fake Admin 2',
        email: 'fake.adm2@example.com',
        password: 'Password123',
        role: 'ADMIN',
        area: 'A',
        city: 'Bengaluru',
        state: 'Karnataka'
      });
      expect(teamCreateStaff.status).toBe(403);

      // Admin cannot switch their own jurisdiction city via profile update
      const admCitySwitch = await admAgent
        .patch('/api/users/profile')
        .send({ city: 'Bengaluru' });
      expect(admCitySwitch.status).toBe(403);

      // Admin CAN still update allowed profile fields (e.g., phone) even if unchanged city/state are included
      const admNormalProfile = await admAgent
        .patch('/api/users/profile')
        .send({ phone: '+91-9999999999', city: 'Mysuru', state: 'Karnataka' });
      expect(admNormalProfile.status).toBe(200);
      expect(admNormalProfile.body.user.city).toBe('Mysuru');

      // Citizen & Maintenance cannot directly verify/resolve a complaint
      const c = await Complaint.create({
        complaintId: 'CFX-2026-ESC01',
        citizenId: citizen._id,
        title: 'Test complaint for escalation',
        description: 'Ensuring only admin verifies completion.',
        category: 'Broken Streetlights',
        beforeImage: { url: 'https://example.com/esc.jpg', publicId: 'esc' },
        area: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        status: COMPLAINT_STATUSES.AWAITING_VERIFICATION,
        assignedTeamId: team._id
      });
      expect((await citAgent.patch(`/api/admin/complaints/${c._id}/verify`).send({ decision: 'APPROVE' })).status).toBe(403);
      expect((await teamAgent.patch(`/api/admin/complaints/${c._id}/verify`).send({ decision: 'APPROVE' })).status).toBe(403);
    });
  });

  describe('CSRF / Origin Validation & Bearer Exemption', () => {
    it('blocks untrusted Origin/Referer and missing Origin/Referer on cookie auth, while allowing trusted Origin and Bearer API calls', async () => {
      const citizen = await createUserWithRole({ email: 'csrf.cit@example.com', role: ROLES.CITIZEN });
      const agent = await loginAgent(citizen.email);

      // Untrusted Origin blocked with 403
      const badOrigin = await agent
        .patch('/api/users/profile')
        .set('Origin', 'https://evil-attacker.example')
        .send({ phone: '+91-9000000000' });
      expect(badOrigin.status).toBe(403);
      expect(badOrigin.body.message).toMatch(/CORS|cross-origin/i);

      // Untrusted Referer blocked with 403
      const badReferer = await agent
        .patch('/api/users/profile')
        .set('Referer', 'https://evil-attacker.example/phish.html')
        .send({ phone: '+91-9000000000' });
      expect(badReferer.status).toBe(403);
      expect(badReferer.body.message).toMatch(/untrusted referer/i);

      // Malformed Referer blocked with 403
      const malformedReferer = await agent
        .patch('/api/users/profile')
        .set('Referer', 'not a valid url')
        .send({ phone: '+91-9000000000' });
      expect(malformedReferer.status).toBe(403);

      // Strict mode: missing both Origin and Referer on cookie-authenticated state-changing request -> 403
      process.env.ENFORCE_CSRF_ORIGIN = 'true';
      const missingHeadersCookie = await agent
        .patch('/api/users/profile')
        .send({ phone: '+91-9000000000' });
      expect(missingHeadersCookie.status).toBe(403);
      expect(missingHeadersCookie.body.message).toMatch(/Missing Origin or Referer/i);

      // Trusted Origin allowed under strict mode -> 200
      const trustedOrigin = await agent
        .patch('/api/users/profile')
        .set('Origin', 'http://localhost:5173')
        .send({ phone: '+91-9000000000' });
      expect(trustedOrigin.status).toBe(200);

      // Safe GET request with cookie and no Origin/Referer allowed under strict mode -> 200
      const safeGet = await agent.get('/api/auth/me');
      expect(safeGet.status).toBe(200);

      // Legitimate Bearer-token API request WITHOUT Origin or Referer allowed under strict mode -> 200
      const token = jwt.sign({ sub: citizen._id.toString(), role: citizen.role }, getJwtSecret(), {
        algorithm: 'HS256',
        expiresIn: '1h'
      });
      const bearerNoOrigin = await request(app)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ phone: '+91-9111111111' });
      expect(bearerNoOrigin.status).toBe(200);
    });
  });

  describe('Upload Security Validation', () => {
    it('accepts valid PNG/WebP and rejects missing file, empty file, SVG XSS payload, oversized file, and excessive file count', async () => {
      const citizen = await createUserWithRole({ email: 'upl.cit@example.com', role: ROLES.CITIZEN });
      const team = await createUserWithRole({ email: 'upl.team@example.com', role: ROLES.MAINTENANCE });
      const citAgent = await loginAgent(citizen.email);

      // Missing beforeImage -> 400
      const missingFile = await citAgent
        .post('/api/complaints')
        .field('title', 'Missing photo complaint')
        .field('category', 'Road Damage and Potholes')
        .field('description', 'Submitting without attaching a photograph.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka');
      expect(missingFile.status).toBe(400);

      // 0-byte empty file -> 400
      const emptyFile = await citAgent
        .post('/api/complaints')
        .field('title', 'Empty buffer complaint')
        .field('category', 'Road Damage and Potholes')
        .field('description', 'Submitting an empty 0-byte buffer.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka')
        .attach('beforeImage', Buffer.alloc(0), {
          filename: 'empty.jpg',
          contentType: 'image/jpeg'
        });
      expect(emptyFile.status).toBe(400);

      // SVG XSS disguised with image/png header -> 400
      const svgSpoof = await citAgent
        .post('/api/complaints')
        .field('title', 'SVG XSS spoof test')
        .field('category', 'Road Damage and Potholes')
        .field('description', 'Submitting an SVG script payload disguised as PNG.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka')
        .attach('beforeImage', INVALID_SVG_XSS_BUFFER, {
          filename: 'xss.png',
          contentType: 'image/png'
        });
      expect(svgSpoof.status).toBe(400);

      // Oversized > 5 MB file -> 400 LIMIT_FILE_SIZE
      const oversized = Buffer.concat([VALID_JPEG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 64)]);
      const bigRes = await citAgent
        .post('/api/complaints')
        .field('title', 'Oversized photo test')
        .field('category', 'Road Damage and Potholes')
        .field('description', 'Testing 5MB Multer file size enforcement.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka')
        .attach('beforeImage', oversized, {
          filename: 'huge.jpg',
          contentType: 'image/jpeg'
        });
      expect(bigRes.status).toBe(400);
      expect(bigRes.body.message).toMatch(/5 MB/i);

      // Valid PNG succeeds -> 201
      const pngRes = await citAgent
        .post('/api/complaints')
        .field('title', 'Valid PNG upload test')
        .field('category', 'Garbage Accumulation')
        .field('description', 'Testing genuine PNG buffer upload.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka')
        .attach('beforeImage', createValidPngBuffer(1), {
          filename: 'valid.png',
          contentType: 'image/png'
        });
      expect(pngRes.status).toBe(201);

      // Valid WebP succeeds -> 201
      const webpRes = await citAgent
        .post('/api/complaints')
        .field('title', 'Valid WebP upload test')
        .field('category', 'Broken Streetlights')
        .field('description', 'Testing genuine WebP buffer upload.')
        .field('area', 'Indiranagar')
        .field('city', 'Bengaluru')
        .field('state', 'Karnataka')
        .attach('beforeImage', VALID_WEBP_BUFFER, {
          filename: 'valid.webp',
          contentType: 'image/webp'
        });
      expect(webpRes.status).toBe(201);

      // Excessive file count (> 4 progressImages) on maintenance work update -> 400
      const teamAgent = await loginAgent(team.email);
      let reqBuilder = teamAgent
        .post('/api/maintenance/work-updates')
        .field('assignmentId', '507f1f77bcf86cd799439011')
        .field('updateType', 'PROGRESS')
        .field('progressDescription', 'Too many files attached.');
      for (let i = 0; i < 5; i++) {
        reqBuilder = reqBuilder.attach('progressImages', VALID_JPEG_BUFFER, {
          filename: `p${i}.jpg`,
          contentType: 'image/jpeg'
        });
      }
      const tooManyRes = await reqBuilder;
      expect(tooManyRes.status).toBe(400);
    });
  });
});
