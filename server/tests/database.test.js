import { describe, expect, it } from 'vitest';
import User from '../models/User.js';
import Complaint from '../models/Complaint.js';
import Assignment from '../models/Assignment.js';
import WorkUpdate from '../models/WorkUpdate.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';
import { ROLES } from '../utils/constants.js';
import { createUserWithRole } from './helpers.js';

describe('MongoDB Models & Relationships', () => {
  it('creates, reads, updates, populates, and enforces schema constraints across all 6 collections', async () => {
    const citizen = await createUserWithRole({ email: 'db.cit@example.com', role: ROLES.CITIZEN });
    const admin = await createUserWithRole({ email: 'db.adm@example.com', role: ROLES.ADMIN });
    const team = await createUserWithRole({ email: 'db.team@example.com', role: ROLES.MAINTENANCE });

    const complaint = await Complaint.create({
      complaintId: 'CFX-2026-DB001',
      citizenId: citizen._id,
      title: 'Water supply disruption in Block B',
      description: 'Low water pressure across Block B since yesterday.',
      category: 'Water Supply Problems',
      beforeImage: { url: 'https://example.com/db.jpg', publicId: 'db' },
      area: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka'
    });

    const assignment = await Assignment.create({
      complaintId: complaint._id,
      teamId: team._id,
      assignedBy: admin._id,
      priority: 'HIGH'
    });

    const workUpdate = await WorkUpdate.create({
      complaintId: complaint._id,
      assignmentId: assignment._id,
      teamId: team._id,
      updateType: 'COMPLETION',
      completionNotes: 'Main supply valve replaced.',
      afterImage: { url: 'https://example.com/db-after.jpg', publicId: 'db-after' },
      verificationStatus: 'PENDING'
    });

    const notification = await Notification.create({
      recipientId: citizen._id,
      complaintId: complaint._id,
      message: 'Completion submitted.',
      type: 'COMPLETION_SUBMITTED'
    });

    const log = await ActivityLog.create({
      actorId: team._id,
      actorRole: ROLES.MAINTENANCE,
      action: 'COMPLETION_SUBMITTED',
      entityType: 'COMPLAINT',
      entityId: complaint._id
    });

    const populated = await WorkUpdate.findById(workUpdate._id)
      .populate('complaintId', 'complaintId')
      .populate('teamId', 'email');
    expect(populated.complaintId.complaintId).toBe('CFX-2026-DB001');
    expect(populated.teamId.email).toBe('db.team@example.com');

    notification.isRead = true;
    await notification.save();
    expect((await Notification.findById(notification._id)).isRead).toBe(true);
    expect(log.action).toBe('COMPLETION_SUBMITTED');

    // Schema validation error on invalid category
    await expect(
      Complaint.create({
        complaintId: 'CFX-2026-BAD01',
        citizenId: citizen._id,
        title: 'Invalid category check',
        description: 'Testing enum validation in mongoose schema.',
        category: 'NotARealCategory',
        beforeImage: { url: 'https://example.com/x.jpg', publicId: 'x' },
        area: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka'
      })
    ).rejects.toThrow();

    // Unique email constraint check
    await expect(
      User.create({
        name: 'Dup',
        email: 'db.cit@example.com',
        passwordHash: 'hash',
        role: ROLES.CITIZEN,
        area: 'A',
        city: 'B',
        state: 'C'
      })
    ).rejects.toThrow();
  });
});
