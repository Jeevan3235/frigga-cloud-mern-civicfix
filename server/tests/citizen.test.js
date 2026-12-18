import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import Complaint from '../models/Complaint.js';
import { COMPLAINT_STATUSES, ROLES } from '../utils/constants.js';
import {
  createUserWithRole,
  INVALID_TEXT_BUFFER,
  VALID_JPEG_BUFFER
} from './helpers.js';

async function loginAgent(email, password = 'Password123') {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password });
  return agent;
}

describe('Citizen Complaint API', () => {
  it('submits a valid complaint with JPEG photo and views own complaints', async () => {
    await createUserWithRole({ email: 'cit1@example.com', role: ROLES.CITIZEN });
    const agent = await loginAgent('cit1@example.com');

    const createRes = await agent
      .post('/api/complaints')
      .field('title', 'Deep pothole near metro station')
      .field('category', 'Road Damage and Potholes')
      .field('description', 'Large pothole causing traffic hazards for two-wheelers.')
      .field('area', 'Indiranagar')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('latitude', '12.9784')
      .field('longitude', '77.6408')
      .attach('beforeImage', VALID_JPEG_BUFFER, {
        filename: 'pothole.jpg',
        contentType: 'image/jpeg'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.complaint.status).toBe(COMPLAINT_STATUSES.SUBMITTED);
    expect(createRes.body.complaint.complaintId).toMatch(/^CFX-\d{4}-/);

    const listRes = await agent.get('/api/complaints/my');
    expect(listRes.status).toBe(200);
    expect(listRes.body.complaints).toHaveLength(1);
  });

  it('rejects missing fields and invalid spoofed image buffers', async () => {
    await createUserWithRole({ email: 'cit2@example.com', role: ROLES.CITIZEN });
    const agent = await loginAgent('cit2@example.com');

    // Missing required fields
    const missingRes = await agent
      .post('/api/complaints')
      .field('title', 'Short')
      .attach('beforeImage', VALID_JPEG_BUFFER, {
        filename: 'photo.jpg',
        contentType: 'image/jpeg'
      });
    expect(missingRes.status).toBe(400);

    // Spoofed text file with .jpg filename and image/jpeg header
    const badImgRes = await agent
      .post('/api/complaints')
      .field('title', 'Valid complaint title here')
      .field('category', 'Garbage Accumulation')
      .field('description', 'Overflowing garbage bin near the main park gate.')
      .field('area', 'Indiranagar')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .attach('beforeImage', INVALID_TEXT_BUFFER, {
        filename: 'fake.jpg',
        contentType: 'image/jpeg'
      });
    expect(badImgRes.status).toBe(400);
    expect(badImgRes.body.message).toMatch(/Invalid image file content/i);
  });

  it('prevents a citizen from viewing another citizen private complaint', async () => {
    const citA = await createUserWithRole({ email: 'citA@example.com', role: ROLES.CITIZEN });
    await createUserWithRole({ email: 'citB@example.com', role: ROLES.CITIZEN });

    const complaint = await Complaint.create({
      complaintId: 'CFX-2026-PRIV01',
      citizenId: citA._id,
      title: 'Broken streetlight on 12th Main',
      description: 'Streetlight has been non-functional for four nights.',
      category: 'Broken Streetlights',
      beforeImage: { url: 'https://example.com/a.jpg', publicId: 'a' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka'
    });

    const agentB = await loginAgent('citB@example.com');
    const res = await agentB.get(`/api/complaints/${complaint._id}`);
    expect(res.status).toBe(403);
  });

  it('allows withdrawal only when status permits and allows reopen request on RESOLVED', async () => {
    const cit = await createUserWithRole({ email: 'cit3@example.com', role: ROLES.CITIZEN });
    const agent = await loginAgent('cit3@example.com');

    const submitted = await Complaint.create({
      complaintId: 'CFX-2026-WTH01',
      citizenId: cit._id,
      title: 'Water leakage near cross road',
      description: 'Pipe leaking clean water continuously onto road.',
      category: 'Water Leakage',
      beforeImage: { url: 'https://example.com/w.jpg', publicId: 'w' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.SUBMITTED
    });

    const withdrawRes = await agent.delete(`/api/complaints/${submitted._id}`);
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.complaint.status).toBe(COMPLAINT_STATUSES.WITHDRAWN);

    const resolved = await Complaint.create({
      complaintId: 'CFX-2026-RPN01',
      citizenId: cit._id,
      title: 'Drainage blockage near school',
      description: 'Stormwater drain clogged with debris.',
      category: 'Drainage Blockage',
      beforeImage: { url: 'https://example.com/d.jpg', publicId: 'd' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.RESOLVED
    });

    const reopenRes = await agent.patch(`/api/complaints/${resolved._id}`).send({
      action: 'REOPEN',
      reopenReason: 'Drain overflowed again after light rain this morning.'
    });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.complaint.status).toBe(COMPLAINT_STATUSES.REOPEN_REQUESTED);
  });

  it('rejects AI-generated image signatures and blocks duplicate active image reuse by same citizen', async () => {
    await createUserWithRole({ email: 'cit.ai@example.com', role: ROLES.CITIZEN });
    const agent = await loginAgent('cit.ai@example.com');

    // Construct a valid JPEG buffer containing AI generator metadata
    const aiTaggedJpeg = Buffer.concat([
      VALID_JPEG_BUFFER.subarray(0, VALID_JPEG_BUFFER.length - 2),
      Buffer.from('XMP DigitalSourceType trainedAlgorithmicMedia Midjourney'),
      Buffer.from([0xff, 0xd9])
    ]);

    const aiRes = await agent
      .post('/api/complaints')
      .field('title', 'AI generated pothole test')
      .field('category', 'Road Damage and Potholes')
      .field('description', 'Testing AI metadata rejection guardrail on upload.')
      .field('area', 'Indiranagar')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .attach('beforeImage', aiTaggedJpeg, {
        filename: 'ai-pothole.jpg',
        contentType: 'image/jpeg'
      });

    expect(aiRes.status).toBe(400);
    expect(aiRes.body.message).toMatch(/AI-generated image signature detected/i);

    // First valid submission succeeds and stores authenticity hash
    const firstRes = await agent
      .post('/api/complaints')
      .field('title', 'Genuine first complaint photo')
      .field('category', 'Road Damage and Potholes')
      .field('description', 'Real pothole near 12th Main Indiranagar.')
      .field('area', 'Indiranagar')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .attach('beforeImage', VALID_JPEG_BUFFER, {
        filename: 'real1.jpg',
        contentType: 'image/jpeg'
      });
    expect(firstRes.status).toBe(201);
    expect(firstRes.body.complaint.beforeImage.authenticity.sha256).toHaveLength(64);
    expect(firstRes.body.complaint.beforeImage.authenticity.status).toBe('UNVERIFIED_SOURCE');

    // Second submission by same citizen reusing exact same photo is blocked
    const dupRes = await agent
      .post('/api/complaints')
      .field('title', 'Reused duplicate complaint photo')
      .field('category', 'Road Damage and Potholes')
      .field('description', 'Trying to submit the exact same active image again.')
      .field('area', 'Indiranagar')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .attach('beforeImage', VALID_JPEG_BUFFER, {
        filename: 'real2.jpg',
        contentType: 'image/jpeg'
      });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.message).toMatch(/Duplicate photograph detected/i);
  });
});
