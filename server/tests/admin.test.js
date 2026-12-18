import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import Complaint from '../models/Complaint.js';
import WorkUpdate from '../models/WorkUpdate.js';
import Assignment from '../models/Assignment.js';
import { COMPLAINT_STATUSES, ROLES } from '../utils/constants.js';
import { createUserWithRole } from './helpers.js';

async function loginAgent(email, password = 'Password123') {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password });
  return agent;
}

describe('Admin Review, Assignment, Jurisdiction & Verification API', () => {
  it('reviews, rejects with reason, assigns team, and verifies completion', async () => {
    const citizen = await createUserWithRole({
      email: 'cit.admin@example.com',
      role: ROLES.CITIZEN,
      city: 'Bengaluru'
    });
    const admin = await createUserWithRole({
      email: 'admin.blr@example.com',
      role: ROLES.ADMIN,
      city: 'Bengaluru'
    });
    const team = await createUserWithRole({
      email: 'team.blr@example.com',
      role: ROLES.MAINTENANCE,
      city: 'Bengaluru'
    });

    const c1 = await Complaint.create({
      complaintId: 'CFX-2026-ADM01',
      citizenId: citizen._id,
      title: 'Damaged footpath tiles',
      description: 'Broken concrete slabs creating tripping risk.',
      category: 'Damaged Public Infrastructure',
      beforeImage: { url: 'https://example.com/1.jpg', publicId: '1' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka'
    });

    const c2 = await Complaint.create({
      complaintId: 'CFX-2026-ADM02',
      citizenId: citizen._id,
      title: 'Unclear invalid report',
      description: 'Testing rejection workflow with mandatory reason.',
      category: 'Other Public Issues',
      beforeImage: { url: 'https://example.com/2.jpg', publicId: '2' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka'
    });

    const adminAgent = await loginAgent(admin.email);

    // Reject without reason -> 400
    const badReject = await adminAgent
      .patch(`/api/admin/complaints/${c2._id}/review`)
      .send({ decision: 'REJECT' });
    expect(badReject.status).toBe(400);

    // Reject with reason -> 200
    const rejectRes = await adminAgent
      .patch(`/api/admin/complaints/${c2._id}/review`)
      .send({ decision: 'REJECT', rejectionReason: 'Duplicate or unclear photo provided.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.complaint.status).toBe(COMPLAINT_STATUSES.REJECTED);

    // Approve c1
    const approveRes = await adminAgent
      .patch(`/api/admin/complaints/${c1._id}/review`)
      .send({ decision: 'APPROVE' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.complaint.status).toBe(COMPLAINT_STATUSES.APPROVED);

    // Assign c1
    const assignRes = await adminAgent
      .post(`/api/admin/complaints/${c1._id}/assign`)
      .send({ teamId: team._id.toString(), priority: 'HIGH', notes: 'Fix within 48h' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.complaint.status).toBe(COMPLAINT_STATUSES.ASSIGNED);
    expect(assignRes.body.complaint.priority).toBe('HIGH');

    // Cannot verify before AWAITING_VERIFICATION
    const prematureVerify = await adminAgent
      .patch(`/api/admin/complaints/${c1._id}/verify`)
      .send({ decision: 'APPROVE' });
    expect(prematureVerify.status).toBe(400);

    // Simulate completion submission state for verification test
    c1.status = COMPLAINT_STATUSES.AWAITING_VERIFICATION;
    await c1.save();
    await WorkUpdate.create({
      complaintId: c1._id,
      assignmentId: assignRes.body.assignment._id,
      teamId: team._id,
      updateType: 'COMPLETION',
      completionNotes: 'Replaced broken slabs and leveled surface.',
      afterImage: { url: 'https://example.com/after.jpg', publicId: 'after' },
      verificationStatus: 'PENDING'
    });

    const verifyRes = await adminAgent
      .patch(`/api/admin/complaints/${c1._id}/verify`)
      .send({ decision: 'APPROVE', remarks: 'Verified clearly.' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.complaint.status).toBe(COMPLAINT_STATUSES.RESOLVED);

    const updatedAssignment = await Assignment.findById(assignRes.body.assignment._id);
    expect(updatedAssignment.status).toBe('COMPLETED');

    // Real dashboard aggregation check
    const dashRes = await adminAgent.get('/api/admin/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.stats.totalComplaints).toBe(2);
    expect(dashRes.body.stats.resolvedCount).toBe(1);
  });

  it('prevents unauthorized admin actions across roles and jurisdictions', async () => {
    const citizen = await createUserWithRole({ email: 'cit.unauth@example.com', role: ROLES.CITIZEN });
    const mysuruAdmin = await createUserWithRole({
      email: 'admin.mys@example.com',
      role: ROLES.ADMIN,
      city: 'Mysuru'
    });

    const blrComplaint = await Complaint.create({
      complaintId: 'CFX-2026-JUR01',
      citizenId: citizen._id,
      title: 'Garbage pileup in Bengaluru',
      description: 'Trash uncollected near bus stop.',
      category: 'Garbage Accumulation',
      beforeImage: { url: 'https://example.com/g.jpg', publicId: 'g' },
      area: 'Koramangala',
      city: 'Bengaluru',
      state: 'Karnataka'
    });

    const citAgent = await loginAgent(citizen.email);
    const citAdminAttempt = await citAgent.get('/api/admin/dashboard');
    expect(citAdminAttempt.status).toBe(403);

    const mysAgent = await loginAgent(mysuruAdmin.email);
    const crossJurisdiction = await mysAgent
      .patch(`/api/admin/complaints/${blrComplaint._id}/review`)
      .send({ decision: 'APPROVE' });
    expect(crossJurisdiction.status).toBe(403);
  });
});
