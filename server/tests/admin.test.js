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

  it('enforces strict cross-city admin isolation across view, duplicateOf, assign, verify, teams, dashboard, reports, and logs', async () => {
    const blrCitizen = await createUserWithRole({
      email: 'cit.blr.iso@example.com',
      role: ROLES.CITIZEN,
      city: 'Bengaluru'
    });
    const mysAdmin = await createUserWithRole({
      email: 'adm.mys.iso@example.com',
      role: ROLES.ADMIN,
      city: 'Mysuru'
    });
    const blrTeam = await createUserWithRole({
      email: 'team.blr.iso@example.com',
      role: ROLES.MAINTENANCE,
      city: 'Bengaluru'
    });

    const blrSubmitted = await Complaint.create({
      complaintId: 'CFX-2026-ISO01',
      citizenId: blrCitizen._id,
      title: 'Bengaluru street water leak',
      description: 'Water main leaking continuously.',
      category: 'Water Leakage',
      beforeImage: { url: 'https://example.com/iso1.jpg', publicId: 'iso1' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.SUBMITTED
    });

    const blrApproved = await Complaint.create({
      complaintId: 'CFX-2026-ISO02',
      citizenId: blrCitizen._id,
      title: 'Bengaluru broken streetlight',
      description: 'Lamp dark for three nights.',
      category: 'Broken Streetlights',
      beforeImage: { url: 'https://example.com/iso2.jpg', publicId: 'iso2' },
      area: 'Koramangala',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.APPROVED
    });

    const blrVerify = await Complaint.create({
      complaintId: 'CFX-2026-ISO03',
      citizenId: blrCitizen._id,
      title: 'Bengaluru pothole awaiting verification',
      description: 'Awaiting admin completion check.',
      category: 'Road Damage and Potholes',
      beforeImage: { url: 'https://example.com/iso3.jpg', publicId: 'iso3' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.AWAITING_VERIFICATION,
      assignedTeamId: blrTeam._id
    });

    const mysComplaint = await Complaint.create({
      complaintId: 'CFX-2026-MYS01',
      citizenId: blrCitizen._id,
      title: 'Mysuru drainage blockage',
      description: 'Drain blocked near palace road.',
      category: 'Drainage Blockage',
      beforeImage: { url: 'https://example.com/mys1.jpg', publicId: 'mys1' },
      area: 'Vijayanagar',
      city: 'Mysuru',
      state: 'Karnataka',
      status: COMPLAINT_STATUSES.APPROVED
    });

    const mysAgent = await loginAgent(mysAdmin.email);

    // Cross-city single complaint view
    const viewRes = await mysAgent.get(`/api/complaints/${blrSubmitted._id}`);
    expect(viewRes.status).toBe(403);

    // Cross-city duplicateOf reference inside Mysuru review
    const dupCrossCity = await mysAgent
      .patch(`/api/admin/complaints/${mysComplaint._id}/review`)
      .send({
        decision: 'DUPLICATE',
        duplicateOf: blrSubmitted._id.toString(),
        duplicateReason: 'Attempting cross-city duplicate link.'
      });
    // Note: mysComplaint is APPROVED so test on SUBMITTED Mysuru complaint
    mysComplaint.status = COMPLAINT_STATUSES.SUBMITTED;
    await mysComplaint.save();
    const dupCrossCitySubmitted = await mysAgent
      .patch(`/api/admin/complaints/${mysComplaint._id}/review`)
      .send({
        decision: 'DUPLICATE',
        duplicateOf: blrSubmitted._id.toString(),
        duplicateReason: 'Attempting cross-city duplicate link.'
      });
    expect(dupCrossCitySubmitted.status).toBe(403);
    expect(dupCrossCity.status).toBe(400);

    // Cross-city complaint assignment & assigning out-of-city team to Mysuru complaint
    const assignCrossComplaint = await mysAgent
      .post(`/api/admin/complaints/${blrApproved._id}/assign`)
      .send({ teamId: blrTeam._id.toString(), priority: 'HIGH' });
    expect(assignCrossComplaint.status).toBe(403);

    mysComplaint.status = COMPLAINT_STATUSES.APPROVED;
    await mysComplaint.save();
    const assignCrossTeam = await mysAgent
      .post(`/api/admin/complaints/${mysComplaint._id}/assign`)
      .send({ teamId: blrTeam._id.toString(), priority: 'HIGH' });
    expect(assignCrossTeam.status).toBe(403);

    // Cross-city completion verification
    const verifyCross = await mysAgent
      .patch(`/api/admin/complaints/${blrVerify._id}/verify`)
      .send({ decision: 'APPROVE' });
    expect(verifyCross.status).toBe(403);

    // Cross-city staff provisioning & toggling
    const createCrossStaff = await mysAgent.post('/api/admin/teams').send({
      name: 'Cross City Staff',
      email: 'cross.staff@example.com',
      password: 'Password123',
      role: 'MAINTENANCE',
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka'
    });
    expect(createCrossStaff.status).toBe(403);

    const toggleCrossStaff = await mysAgent.patch(
      `/api/admin/teams/${blrTeam._id}/toggle-active`
    );
    expect(toggleCrossStaff.status).toBe(403);

    // Isolation on list, dashboard, reports, and teams
    const [listRes, dashRes, repRes, teamsRes] = await Promise.all([
      mysAgent.get('/api/complaints'),
      mysAgent.get('/api/admin/dashboard'),
      mysAgent.get('/api/admin/reports'),
      mysAgent.get('/api/admin/teams')
    ]);
    expect(listRes.body.complaints.map((c) => c.city)).toEqual(['Mysuru']);
    expect(dashRes.body.stats.totalComplaints).toBe(1);
    expect(repRes.body.records).toHaveLength(1);
    expect(teamsRes.body.teams).toHaveLength(0);
  });
});
