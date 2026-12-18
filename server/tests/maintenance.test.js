import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import Assignment from '../models/Assignment.js';
import Complaint from '../models/Complaint.js';
import { COMPLAINT_STATUSES, ROLES } from '../utils/constants.js';
import { createUserWithRole, VALID_JPEG_BUFFER } from './helpers.js';

async function loginAgent(email, password = 'Password123') {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password });
  return agent;
}

describe('Maintenance Team Workflow API', () => {
  it('views assignments, accepts work, logs progress, uploads completion photo, and enforces isolation', async () => {
    const citizen = await createUserWithRole({
      email: 'cit.m@example.com',
      role: ROLES.CITIZEN
    });
    const admin = await createUserWithRole({
      email: 'adm.m@example.com',
      role: ROLES.ADMIN
    });
    const team1 = await createUserWithRole({
      email: 'team1@example.com',
      role: ROLES.MAINTENANCE
    });
    const team2 = await createUserWithRole({
      email: 'team2@example.com',
      role: ROLES.MAINTENANCE
    });

    const complaint = await Complaint.create({
      complaintId: 'CFX-2026-MNT01',
      citizenId: citizen._id,
      title: 'Overflowing public sanitation unit',
      description: 'Public sanitation block needs immediate cleaning and pipe repair.',
      category: 'Public Sanitation',
      beforeImage: { url: 'https://example.com/s.jpg', publicId: 's' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.ASSIGNED,
      assignedTeamId: team1._id
    });

    const assignment = await Assignment.create({
      complaintId: complaint._id,
      teamId: team1._id,
      assignedBy: admin._id,
      priority: 'URGENT',
      status: 'ASSIGNED'
    });
    complaint.currentAssignmentId = assignment._id;
    await complaint.save();

    const team2Agent = await loginAgent(team2.email);
    const unauthorizedAccept = await team2Agent.post(
      `/api/maintenance/assignments/${assignment._id}/accept`
    );
    expect(unauthorizedAccept.status).toBe(403);

    const team1Agent = await loginAgent(team1.email);

    // View assignments & confirm citizen email is masked
    const listRes = await team1Agent.get('/api/maintenance/assignments');
    expect(listRes.status).toBe(200);
    expect(listRes.body.assignments).toHaveLength(1);
    expect(listRes.body.assignments[0].complaintId.citizenId.email).toBeUndefined();

    // Accept assignment -> IN_PROGRESS
    const acceptRes = await team1Agent.post(
      `/api/maintenance/assignments/${assignment._id}/accept`
    );
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.complaint.status).toBe(COMPLAINT_STATUSES.IN_PROGRESS);

    // Maintenance cannot directly set RESOLVED
    const illegalStatusRes = await team1Agent
      .patch(`/api/maintenance/assignments/${assignment._id}/status`)
      .send({ status: 'RESOLVED' });
    expect(illegalStatusRes.status).toBe(400);

    // Upload progress update
    const progressRes = await team1Agent
      .post('/api/maintenance/work-updates')
      .field('assignmentId', assignment._id.toString())
      .field('updateType', 'PROGRESS')
      .field('progressDescription', 'Cleared blockage and flushed main valve.')
      .attach('progressImages', VALID_JPEG_BUFFER, {
        filename: 'progress.jpg',
        contentType: 'image/jpeg'
      });
    expect(progressRes.status).toBe(201);

    // Upload completion evidence -> AWAITING_VERIFICATION (not RESOLVED)
    const completeRes = await team1Agent
      .post('/api/maintenance/work-updates')
      .field('assignmentId', assignment._id.toString())
      .field('updateType', 'COMPLETION')
      .field('completionNotes', 'Sanitation unit repaired, sanitized, and tested.')
      .attach('afterImage', VALID_JPEG_BUFFER, {
        filename: 'after.jpg',
        contentType: 'image/jpeg'
      });
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.complaint.status).toBe(COMPLAINT_STATUSES.AWAITING_VERIFICATION);
    expect(completeRes.body.workUpdate.verificationStatus).toBe('PENDING');

    // Verify all 3 roles (Citizen, Admin, Maintenance) received work progress & completion notifications
    const Notification = (await import('../models/Notification.js')).default;
    const [citNotifs, admNotifs, teamNotifs] = await Promise.all([
      Notification.find({ recipientId: citizen._id }),
      Notification.find({ recipientId: admin._id }),
      Notification.find({ recipientId: team1._id })
    ]);
    expect(citNotifs.map((n) => n.type)).toEqual(
      expect.arrayContaining(['WORK_STARTED', 'WORK_PROGRESS', 'COMPLETION_SUBMITTED'])
    );
    expect(admNotifs.map((n) => n.type)).toEqual(
      expect.arrayContaining(['WORK_STARTED', 'WORK_PROGRESS', 'COMPLETION_SUBMITTED'])
    );
    expect(teamNotifs.map((n) => n.type)).toEqual(
      expect.arrayContaining(['WORK_STARTED', 'WORK_PROGRESS', 'COMPLETION_SUBMITTED'])
    );
  });

  it('rejects completion upload if maintenance reuses the original citizen beforeImage', async () => {
    const crypto = await import('crypto');
    const sha256 = crypto.createHash('sha256').update(VALID_JPEG_BUFFER).digest('hex');

    const citizen = await createUserWithRole({ email: 'cit.reuse@example.com', role: ROLES.CITIZEN });
    const admin = await createUserWithRole({ email: 'adm.reuse@example.com', role: ROLES.ADMIN });
    const team = await createUserWithRole({ email: 'team.reuse@example.com', role: ROLES.MAINTENANCE });

    const complaint = await Complaint.create({
      complaintId: 'CFX-2026-REUSE1',
      citizenId: citizen._id,
      title: 'Broken curb near park',
      description: 'Damaged concrete curb stone.',
      category: 'Road Damage and Potholes',
      beforeImage: {
        url: 'https://example.com/before.jpg',
        publicId: 'before',
        authenticity: { sha256, status: 'UNVERIFIED_SOURCE', hasCameraExif: false }
      },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.IN_PROGRESS,
      assignedTeamId: team._id
    });

    const assignment = await Assignment.create({
      complaintId: complaint._id,
      teamId: team._id,
      assignedBy: admin._id,
      priority: 'MEDIUM',
      status: 'IN_PROGRESS'
    });

    const teamAgent = await loginAgent(team.email);
    const reuseRes = await teamAgent
      .post('/api/maintenance/work-updates')
      .field('assignmentId', assignment._id.toString())
      .field('updateType', 'COMPLETION')
      .field('completionNotes', 'Attempting to re-upload original photo as completion.')
      .attach('afterImage', VALID_JPEG_BUFFER, {
        filename: 'fake-after.jpg',
        contentType: 'image/jpeg'
      });

    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.message).toMatch(/identical or visually identical/i);
  });

  it('blocks maintenance IDOR across view, status update, progress update, completion upload, and assignment listing', async () => {
    const citizen = await createUserWithRole({ email: 'cit.idor@example.com', role: ROLES.CITIZEN });
    const admin = await createUserWithRole({ email: 'adm.idor@example.com', role: ROLES.ADMIN });
    const teamOwner = await createUserWithRole({ email: 'team.owner@example.com', role: ROLES.MAINTENANCE });
    const teamOther = await createUserWithRole({ email: 'team.other@example.com', role: ROLES.MAINTENANCE });

    const complaint = await Complaint.create({
      complaintId: 'CFX-2026-IDOR1',
      citizenId: citizen._id,
      title: 'Damaged median railing',
      description: 'Steel railing bent onto carriageway.',
      category: 'Damaged Public Infrastructure',
      beforeImage: { url: 'https://example.com/idor.jpg', publicId: 'idor' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.IN_PROGRESS,
      assignedTeamId: teamOwner._id
    });

    const assignment = await Assignment.create({
      complaintId: complaint._id,
      teamId: teamOwner._id,
      assignedBy: admin._id,
      priority: 'HIGH',
      status: 'IN_PROGRESS'
    });
    complaint.currentAssignmentId = assignment._id;
    await complaint.save();

    const otherAgent = await loginAgent(teamOther.email);

    // Other team cannot see owner's assignment in list
    const listRes = await otherAgent.get('/api/maintenance/assignments');
    expect(listRes.status).toBe(200);
    expect(listRes.body.assignments).toHaveLength(0);

    // Other team cannot view assigned complaint details (IDOR)
    const detailRes = await otherAgent.get(`/api/complaints/${complaint._id}`);
    expect(detailRes.status).toBe(403);

    // Other team cannot update assignment status (IDOR)
    const statusRes = await otherAgent
      .patch(`/api/maintenance/assignments/${assignment._id}/status`)
      .send({ status: 'IN_PROGRESS', progressDescription: 'Unauthorized hijack' });
    expect(statusRes.status).toBe(403);

    // Other team cannot submit progress work update (IDOR)
    const progressRes = await otherAgent
      .post('/api/maintenance/work-updates')
      .field('assignmentId', assignment._id.toString())
      .field('updateType', 'PROGRESS')
      .field('progressDescription', 'Unauthorized progress update attempt.');
    expect(progressRes.status).toBe(403);

    // Other team cannot submit completion work update (IDOR)
    const completionRes = await otherAgent
      .post('/api/maintenance/work-updates')
      .field('assignmentId', assignment._id.toString())
      .field('updateType', 'COMPLETION')
      .field('completionNotes', 'Unauthorized completion attempt.')
      .attach('afterImage', VALID_JPEG_BUFFER, {
        filename: 'after.jpg',
        contentType: 'image/jpeg'
      });
    expect(completionRes.status).toBe(403);
  });
});
