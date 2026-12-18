import bcrypt from 'bcryptjs';
import Complaint from '../models/Complaint.js';
import Assignment from '../models/Assignment.js';
import WorkUpdate from '../models/WorkUpdate.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import { COMPLAINT_STATUSES, ROLES } from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';
import {
  assertAdminJurisdiction,
  assertStatusTransition,
  exactCaseInsensitiveRegex
} from '../utils/jurisdiction.js';
import { createNotification, logActivity } from '../services/auditService.js';

export async function reviewComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    assertAdminJurisdiction(req.user, complaint.city);

    const { decision, category, rejectionReason, duplicateOf, duplicateReason } = req.body;

    if (category) {
      complaint.category = category;
    }

    if (decision === 'APPROVE_REOPEN' || decision === 'REJECT_REOPEN') {
      if (complaint.status !== COMPLAINT_STATUSES.REOPEN_REQUESTED) {
        return next(new AppError('Complaint does not have a pending reopen request.', 400));
      }

      if (decision === 'APPROVE_REOPEN') {
        assertStatusTransition(complaint.status, COMPLAINT_STATUSES.APPROVED);
        complaint.status = COMPLAINT_STATUSES.APPROVED;
        complaint.resolvedAt = null;
        await complaint.save();

        await Promise.all([
          logActivity({
            actorId: req.user._id,
            actorRole: req.user.role,
            action: 'REOPEN_APPROVED',
            entityType: 'COMPLAINT',
            entityId: complaint._id
          }),
          createNotification({
            recipientId: complaint.citizenId,
            complaintId: complaint._id,
            message: `Your reopen request for ${complaint.complaintId} was approved and is ready for reassignment.`,
            type: 'REOPEN_DECISION'
          })
        ]);
      } else {
        assertStatusTransition(complaint.status, COMPLAINT_STATUSES.RESOLVED);
        complaint.status = COMPLAINT_STATUSES.RESOLVED;
        await complaint.save();

        await Promise.all([
          logActivity({
            actorId: req.user._id,
            actorRole: req.user.role,
            action: 'REOPEN_REJECTED',
            entityType: 'COMPLAINT',
            entityId: complaint._id,
            metadata: { reason: rejectionReason }
          }),
          createNotification({
            recipientId: complaint.citizenId,
            complaintId: complaint._id,
            message: `Your reopen request for ${complaint.complaintId} was declined: ${rejectionReason}`,
            type: 'REOPEN_DECISION'
          })
        ]);
      }

      return res.status(200).json({
        success: true,
        message: 'Reopen request processed.',
        complaint
      });
    }

    // Standard review for SUBMITTED or DUPLICATE_REVIEW
    if (
      ![COMPLAINT_STATUSES.SUBMITTED, COMPLAINT_STATUSES.DUPLICATE_REVIEW].includes(
        complaint.status
      )
    ) {
      return next(
        new AppError(`Cannot review complaint while status is ${complaint.status}.`, 400)
      );
    }

    let notifMessage = '';
    let notifType = 'COMPLAINT_APPROVED';
    let logAction = 'COMPLAINT_APPROVED';

    if (decision === 'APPROVE') {
      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.APPROVED);
      complaint.status = COMPLAINT_STATUSES.APPROVED;
      complaint.rejectionReason = '';
      notifMessage = `Good news! Complaint ${complaint.complaintId} has been approved for maintenance assignment.`;
      notifType = 'COMPLAINT_APPROVED';
      logAction = 'COMPLAINT_APPROVED';
    } else if (decision === 'REJECT') {
      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.REJECTED);
      complaint.status = COMPLAINT_STATUSES.REJECTED;
      complaint.rejectionReason = rejectionReason;
      notifMessage = `Complaint ${complaint.complaintId} was rejected: ${rejectionReason}`;
      notifType = 'COMPLAINT_REJECTED';
      logAction = 'COMPLAINT_REJECTED';
    } else if (decision === 'DUPLICATE') {
      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.DUPLICATE_REVIEW);
      if (duplicateOf) {
        const original = await Complaint.findById(duplicateOf);
        if (!original) {
          return next(new AppError('Referenced original complaint was not found.', 404));
        }
        assertAdminJurisdiction(req.user, original.city);
        complaint.duplicateOf = duplicateOf;
      }
      complaint.status = COMPLAINT_STATUSES.DUPLICATE_REVIEW;
      complaint.duplicateReason = duplicateReason;
      notifMessage = `Complaint ${complaint.complaintId} has been flagged for duplicate review: ${duplicateReason}`;
      notifType = 'DUPLICATE_FLAGGED';
      logAction = 'COMPLAINT_FLAGGED_DUPLICATE';
    }

    await complaint.save();

    await Promise.all([
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: logAction,
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: { decision, rejectionReason, duplicateReason, category: complaint.category }
      }),
      createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        message: notifMessage,
        type: notifType
      })
    ]);

    return res.status(200).json({
      success: true,
      message: `Complaint ${decision.toLowerCase()} processed successfully.`,
      complaint
    });
  } catch (err) {
    return next(err);
  }
}

export async function assignComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    assertAdminJurisdiction(req.user, complaint.city);

    if (![COMPLAINT_STATUSES.APPROVED, COMPLAINT_STATUSES.ASSIGNED].includes(complaint.status)) {
      return next(
        new AppError(
          `Only APPROVED or ASSIGNED complaints can be assigned (current status: ${complaint.status}).`,
          400
        )
      );
    }

    const { teamId, priority, notes } = req.body;
    const teamMember = await User.findById(teamId);
    if (!teamMember || teamMember.role !== ROLES.MAINTENANCE || !teamMember.isActive) {
      return next(new AppError('Selected maintenance team member is invalid or inactive.', 400));
    }

    assertAdminJurisdiction(req.user, teamMember.city);
    assertStatusTransition(complaint.status, COMPLAINT_STATUSES.ASSIGNED);

    if (complaint.currentAssignmentId) {
      await Assignment.findByIdAndUpdate(complaint.currentAssignmentId, {
        $set: { status: 'REASSIGNED' }
      });
    }

    const assignment = await Assignment.create({
      complaintId: complaint._id,
      teamId: teamMember._id,
      assignedBy: req.user._id,
      priority,
      notes,
      status: 'ASSIGNED'
    });

    complaint.status = COMPLAINT_STATUSES.ASSIGNED;
    complaint.priority = priority;
    complaint.assignedTeamId = teamMember._id;
    complaint.currentAssignmentId = assignment._id;
    await complaint.save();

    await Promise.all([
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'TEAM_ASSIGNED',
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: {
          assignmentId: assignment._id,
          teamId: teamMember._id,
          teamName: teamMember.name,
          priority
        }
      }),
      createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        message: `Complaint ${complaint.complaintId} has been assigned to ${teamMember.name} (${priority} priority).`,
        type: 'TEAM_ASSIGNED'
      }),
      createNotification({
        recipientId: teamMember._id,
        complaintId: complaint._id,
        message: `New ${priority} assignment: ${complaint.complaintId} ("${complaint.title}") in ${complaint.area}.`,
        type: 'TEAM_ASSIGNED'
      }),
      createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        message: `You sent ${complaint.complaintId} to ${teamMember.name} (${priority} priority).`,
        type: 'TEAM_ASSIGNED'
      })
    ]);

    return res.status(200).json({
      success: true,
      message: 'Maintenance team assigned successfully.',
      complaint,
      assignment
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyCompletion(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    assertAdminJurisdiction(req.user, complaint.city);

    if (complaint.status !== COMPLAINT_STATUSES.AWAITING_VERIFICATION) {
      return next(
        new AppError(
          `Complaint is not awaiting verification (current status: ${complaint.status}).`,
          400
        )
      );
    }

    const { decision, remarks } = req.body;

    const completionUpdate = await WorkUpdate.findOne({
      complaintId: complaint._id,
      updateType: 'COMPLETION',
      verificationStatus: 'PENDING'
    }).sort({ submittedAt: -1 });

    if (!completionUpdate) {
      return next(new AppError('No pending completion evidence found for verification.', 400));
    }

    const nextStatus =
      decision === 'APPROVE'
        ? COMPLAINT_STATUSES.RESOLVED
        : COMPLAINT_STATUSES.REVISION_REQUIRED;

    assertStatusTransition(complaint.status, nextStatus);

    completionUpdate.verificationStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    completionUpdate.verifiedBy = req.user._id;
    completionUpdate.verifiedAt = new Date();
    completionUpdate.verificationRemarks = remarks || '';
    await completionUpdate.save();

    complaint.status = nextStatus;
    if (decision === 'APPROVE') {
      complaint.resolvedAt = new Date();
    }
    await complaint.save();

    if (complaint.currentAssignmentId) {
      await Assignment.findByIdAndUpdate(complaint.currentAssignmentId, {
        $set: { status: decision === 'APPROVE' ? 'COMPLETED' : 'REVISION_REQUIRED' }
      });
    }

    const notifications = [
      createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        message:
          decision === 'APPROVE'
            ? `Your complaint ${complaint.complaintId} has been verified and marked RESOLVED!`
            : `Additional revision was requested for complaint ${complaint.complaintId}. Maintenance team will follow up.`,
        type: decision === 'APPROVE' ? 'COMPLAINT_RESOLVED' : 'REVISION_REQUIRED'
      })
    ];

    if (complaint.assignedTeamId) {
      notifications.push(
        createNotification({
          recipientId: complaint.assignedTeamId,
          complaintId: complaint._id,
          message:
            decision === 'APPROVE'
              ? `Completion verified for ${complaint.complaintId}. Marked RESOLVED.`
              : `Revision required for ${complaint.complaintId}: ${remarks}`,
          type: decision === 'APPROVE' ? 'COMPLAINT_RESOLVED' : 'REVISION_REQUIRED'
        })
      );
    }

    notifications.push(
      createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        message:
          decision === 'APPROVE'
            ? `You verified ${complaint.complaintId} and marked it RESOLVED.`
            : `You requested updated work on ${complaint.complaintId}: ${remarks}`,
        type: decision === 'APPROVE' ? 'COMPLAINT_RESOLVED' : 'REVISION_REQUIRED'
      })
    );

    await Promise.all([
      ...notifications,
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: decision === 'APPROVE' ? 'COMPLETION_VERIFIED' : 'REVISION_REQUESTED',
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: { workUpdateId: completionUpdate._id, remarks }
      })
    ]);

    return res.status(200).json({
      success: true,
      message:
        decision === 'APPROVE'
          ? 'Completion verified and complaint resolved.'
          : 'Revision requested from maintenance team.',
      complaint,
      workUpdate: completionUpdate
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminDashboard(req, res, next) {
  try {
    const cityFilter = { city: exactCaseInsensitiveRegex(req.user.city) };

    const [
      totalComplaints,
      statusGroups,
      categoryGroups,
      priorityGroups,
      resolvedDurations,
      recentComplaints,
      activeTeamsCount
    ] = await Promise.all([
      Complaint.countDocuments(cityFilter),
      Complaint.aggregate([
        { $match: cityFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Complaint.aggregate([
        { $match: cityFilter },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Complaint.aggregate([
        { $match: cityFilter },
        { $group: { _id: '$priority', count: { $sum: 1 } } }
      ]),
      Complaint.aggregate([
        {
          $match: {
            ...cityFilter,
            status: COMPLAINT_STATUSES.RESOLVED,
            resolvedAt: { $ne: null }
          }
        },
        {
          $project: {
            hours: {
              $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60]
            }
          }
        },
        { $group: { _id: null, avgHours: { $avg: '$hours' } } }
      ]),
      Complaint.find(cityFilter)
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('citizenId', 'name area')
        .populate('assignedTeamId', 'name'),
      User.countDocuments({
        role: ROLES.MAINTENANCE,
        isActive: true,
        ...cityFilter
      })
    ]);

    const statusCounts = {};
    for (const item of statusGroups) {
      statusCounts[item._id] = item.count;
    }

    const resolvedCount = statusCounts[COMPLAINT_STATUSES.RESOLVED] || 0;
    const resolutionRate =
      totalComplaints > 0 ? Math.round((resolvedCount / totalComplaints) * 100) : 0;

    return res.status(200).json({
      success: true,
      jurisdiction: req.user.city,
      stats: {
        totalComplaints,
        resolvedCount,
        pendingReviewCount:
          (statusCounts[COMPLAINT_STATUSES.SUBMITTED] || 0) +
          (statusCounts[COMPLAINT_STATUSES.DUPLICATE_REVIEW] || 0),
        awaitingVerificationCount: statusCounts[COMPLAINT_STATUSES.AWAITING_VERIFICATION] || 0,
        inProgressCount:
          (statusCounts[COMPLAINT_STATUSES.ASSIGNED] || 0) +
          (statusCounts[COMPLAINT_STATUSES.IN_PROGRESS] || 0) +
          (statusCounts[COMPLAINT_STATUSES.REVISION_REQUIRED] || 0),
        resolutionRate,
        avgResolutionHours: resolvedDurations[0]?.avgHours
          ? Number(resolvedDurations[0].avgHours.toFixed(1))
          : 0,
        activeTeamsCount,
        statusCounts,
        categoryBreakdown: categoryGroups.map((g) => ({ category: g._id, count: g.count })),
        priorityBreakdown: priorityGroups.map((g) => ({ priority: g._id, count: g.count }))
      },
      recentComplaints
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminReports(req, res, next) {
  try {
    const filter = { city: exactCaseInsensitiveRegex(req.user.city) };
    const { startDate, endDate, status, category, priority } = req.query;

    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const records = await Complaint.find(filter)
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('citizenId', 'name area')
      .populate('assignedTeamId', 'name specialization');

    const byStatus = {};
    const byCategory = {};
    for (const c of records) {
      byStatus[c.status] = (byStatus[c.status] || 0) + 1;
      byCategory[c.category] = (byCategory[c.category] || 0) + 1;
    }

    return res.status(200).json({
      success: true,
      jurisdiction: req.user.city,
      generatedAt: new Date().toISOString(),
      summary: {
        totalMatched: records.length,
        byStatus,
        byCategory
      },
      records
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTeams(req, res, next) {
  try {
    const cityFilter = exactCaseInsensitiveRegex(req.user.city);
    const members = await User.find({
      role: ROLES.MAINTENANCE,
      city: cityFilter
    })
      .sort({ createdAt: -1 })
      .select('-passwordHash');

    const activeCounts = await Assignment.aggregate([
      {
        $match: {
          status: { $in: ['ASSIGNED', 'IN_PROGRESS', 'REVISION_REQUIRED'] }
        }
      },
      { $group: { _id: '$teamId', activeCount: { $sum: 1 } } }
    ]);

    const countMap = new Map(activeCounts.map((c) => [c._id.toString(), c.activeCount]));

    const teams = members.map((m) => ({
      ...m.toSafeObject(),
      activeAssignments: countMap.get(m._id.toString()) || 0
    }));

    return res.status(200).json({
      success: true,
      teams
    });
  } catch (err) {
    return next(err);
  }
}

export async function createTeamMember(req, res, next) {
  try {
    const { name, email, password, phone, role, area, city, state, specialization } = req.body;

    assertAdminJurisdiction(req.user, city);

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const member = await User.create({
      name,
      email,
      passwordHash,
      phone: phone || '',
      role,
      area,
      city,
      state,
      specialization: specialization || '',
      isActive: true
    });

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'STAFF_ACCOUNT_CREATED',
      entityType: 'USER',
      entityId: member._id,
      metadata: { role: member.role, city: member.city }
    });

    return res.status(201).json({
      success: true,
      message: `${role} account created successfully.`,
      member: member.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleTeamMemberStatus(req, res, next) {
  try {
    const member = await User.findById(req.params.id);
    if (!member || member.role !== ROLES.MAINTENANCE) {
      return next(new AppError('Maintenance team member not found.', 404));
    }

    assertAdminJurisdiction(req.user, member.city);

    member.isActive = !member.isActive;
    await member.save();

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: member.isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
      entityType: 'USER',
      entityId: member._id
    });

    return res.status(200).json({
      success: true,
      message: `Team member ${member.isActive ? 'activated' : 'deactivated'}.`,
      member: member.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

export async function getActivityLogs(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);

    // Filter logs to complaints in the admin's jurisdiction or actors in the same city
    const cityUsers = await User.find({
      city: exactCaseInsensitiveRegex(req.user.city)
    }).select('_id');
    const cityComplaints = await Complaint.find({
      city: exactCaseInsensitiveRegex(req.user.city)
    }).select('_id');

    const filter = {
      $or: [
        { entityType: 'COMPLAINT', entityId: { $in: cityComplaints.map((c) => c._id) } },
        { actorId: { $in: cityUsers.map((u) => u._id) } }
      ]
    };

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('actorId', 'name email role'),
      ActivityLog.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    });
  } catch (err) {
    return next(err);
  }
}
