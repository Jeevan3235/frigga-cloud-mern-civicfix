import Complaint from '../models/Complaint.js';
import Assignment from '../models/Assignment.js';
import WorkUpdate from '../models/WorkUpdate.js';
import ActivityLog from '../models/ActivityLog.js';
import {
  COMPLAINT_STATUSES,
  ROLES,
  WITHDRAWABLE_STATUSES
} from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';
import { generateComplaintId } from '../utils/generateComplaintId.js';
import {
  assertStatusTransition,
  escapeRegex,
  exactCaseInsensitiveRegex,
  isSameCity
} from '../utils/jurisdiction.js';
import { uploadImageBuffer } from '../services/cloudinaryService.js';
import {
  analyzeUploadedImage,
  isSameOrNearIdenticalImage
} from '../services/imageForensicsService.js';
import {
  createNotification,
  logActivity,
  notifyCityAdmins
} from '../services/auditService.js';

export async function createComplaint(req, res, next) {
  try {
    if (!req.file) {
      return next(new AppError('An original problem photograph (beforeImage) is required.', 400));
    }

    const { title, description, category, area, city, state, latitude, longitude } = req.body;

    // Inspect image for AI-generator metadata, EXIF authenticity, GPS mismatch & perceptual hash
    const authenticity = await analyzeUploadedImage(req.file.buffer, {
      mime: req.file.detectedMime || req.file.mimetype,
      reportedLat: latitude,
      reportedLng: longitude
    });

    // Block same citizen re-submitting an identical active photograph
    const ownExactMatch = await Complaint.findOne({
      citizenId: req.user._id,
      'beforeImage.authenticity.sha256': authenticity.sha256,
      status: {
        $nin: [
          COMPLAINT_STATUSES.REJECTED,
          COMPLAINT_STATUSES.WITHDRAWN,
          COMPLAINT_STATUSES.RESOLVED
        ]
      }
    }).select('complaintId');

    if (ownExactMatch) {
      return next(
        new AppError(
          `Duplicate photograph detected: you already have an active complaint (${ownExactMatch.complaintId}) using this exact image.`,
          400
        )
      );
    }

    // Flag visual matches against recent complaints in the same city for Admin review
    const recentCityComplaints = await Complaint.find({
      city: exactCaseInsensitiveRegex(city),
      'beforeImage.authenticity.sha256': { $exists: true }
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('complaintId beforeImage.authenticity');

    const visualMatch = recentCityComplaints.find((existing) =>
      isSameOrNearIdenticalImage(authenticity, existing.beforeImage?.authenticity, 4)
    );

    if (visualMatch) {
      authenticity.status = 'POSSIBLE_DUPLICATE';
      authenticity.matchedComplaintId = visualMatch.complaintId;
      authenticity.warnings.push(
        `Photo visually matches existing complaint ${visualMatch.complaintId} in ${city}.`
      );
    }

    const uploadedBefore = await uploadImageBuffer(req.file.buffer, {
      folder: 'civicfix/complaints',
      ext: req.file.detectedExt || 'jpg'
    });

    const complaint = await Complaint.create({
      complaintId: generateComplaintId(),
      citizenId: req.user._id,
      title,
      description,
      category,
      beforeImage: {
        ...uploadedBefore,
        authenticity
      },
      location: {
        latitude: latitude ?? null,
        longitude: longitude ?? null
      },
      area,
      city,
      state,
      status: COMPLAINT_STATUSES.SUBMITTED
    });

    await Promise.all([
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'COMPLAINT_SUBMITTED',
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: {
          complaintId: complaint.complaintId,
          category: complaint.category,
          city: complaint.city
        }
      }),
      createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        message: `Complaint ${complaint.complaintId} ("${complaint.title}") has been submitted for review.`,
        type: 'COMPLAINT_SUBMITTED'
      }),
      notifyCityAdmins({
        city: complaint.city,
        complaintId: complaint._id,
        message: `New ${complaint.category} complaint ${complaint.complaintId} submitted in ${complaint.area}, ${complaint.city}.`,
        type: 'COMPLAINT_SUBMITTED'
      })
    ]);

    return res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully.',
      complaint
    });
  } catch (err) {
    return next(err);
  }
}

function buildComplaintFilter(queryParams, baseFilter = {}) {
  const filter = { ...baseFilter };
  const { status, category, priority, city, q } = queryParams;

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (priority) filter.priority = priority;
  if (city && !baseFilter.city) {
    filter.city = exactCaseInsensitiveRegex(city);
  }

  if (q && q.trim()) {
    const safePattern = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [
      { complaintId: safePattern },
      { title: safePattern },
      { area: safePattern },
      { description: safePattern }
    ];
  }

  return filter;
}

export async function getMyComplaints(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const filter = buildComplaintFilter(req.query, { citizenId: req.user._id });

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('assignedTeamId', 'name specialization'),
      Complaint.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      complaints,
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

export async function getAllComplaints(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);

    // Strictly enforce administrator jurisdiction on city
    const filter = buildComplaintFilter(req.query, {
      city: exactCaseInsensitiveRegex(req.user.city)
    });

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('citizenId', 'name area city')
        .populate('assignedTeamId', 'name specialization'),
      Complaint.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      complaints,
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

export async function getComplaintById(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('citizenId', 'name email phone area city state')
      .populate('assignedTeamId', 'name specialization area city')
      .populate('duplicateOf', 'complaintId title status');

    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    const userRole = req.user.role;
    if (userRole === ROLES.CITIZEN && !complaint.citizenId._id.equals(req.user._id)) {
      return next(new AppError('You are not authorized to view this complaint.', 403));
    }
    if (userRole === ROLES.ADMIN && !isSameCity(complaint.city, req.user.city)) {
      return next(
        new AppError('Access denied: Complaint is outside your authorized jurisdiction.', 403)
      );
    }
    if (
      userRole === ROLES.MAINTENANCE &&
      (!complaint.assignedTeamId || !complaint.assignedTeamId._id.equals(req.user._id))
    ) {
      return next(new AppError('You are only permitted to view complaints assigned to you.', 403));
    }

    const [assignments, workUpdates, timeline] = await Promise.all([
      Assignment.find({ complaintId: complaint._id })
        .sort({ assignedAt: -1 })
        .populate('teamId', 'name specialization')
        .populate('assignedBy', 'name'),
      WorkUpdate.find({ complaintId: complaint._id })
        .sort({ submittedAt: -1 })
        .populate('teamId', 'name specialization')
        .populate('verifiedBy', 'name'),
      ActivityLog.find({ entityType: 'COMPLAINT', entityId: complaint._id })
        .sort({ timestamp: 1 })
        .populate('actorId', 'name role')
    ]);

    // Mask private citizen contact fields when viewed by maintenance team
    const complaintObj = complaint.toObject();
    if (userRole === ROLES.MAINTENANCE && complaintObj.citizenId) {
      delete complaintObj.citizenId.email;
      delete complaintObj.citizenId.phone;
    }

    return res.status(200).json({
      success: true,
      complaint: complaintObj,
      assignments,
      workUpdates,
      timeline
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    if (!complaint.citizenId.equals(req.user._id)) {
      return next(new AppError('Only the complaint owner can modify this complaint.', 403));
    }

    const { action } = req.body;

    if (action === 'WITHDRAW') {
      if (!WITHDRAWABLE_STATUSES.includes(complaint.status)) {
        return next(
          new AppError(
            `Cannot withdraw complaint in ${complaint.status} status. Withdrawal is only permitted before assignment.`,
            400
          )
        );
      }

      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.WITHDRAWN);
      complaint.status = COMPLAINT_STATUSES.WITHDRAWN;
      complaint.withdrawalReason = req.body.withdrawalReason || 'Withdrawn by citizen.';
      await complaint.save();

      await Promise.all([
        logActivity({
          actorId: req.user._id,
          actorRole: req.user.role,
          action: 'COMPLAINT_WITHDRAWN',
          entityType: 'COMPLAINT',
          entityId: complaint._id,
          metadata: { reason: complaint.withdrawalReason }
        }),
        createNotification({
          recipientId: req.user._id,
          complaintId: complaint._id,
          message: `You withdrew complaint ${complaint.complaintId}.`,
          type: 'COMPLAINT_REJECTED'
        })
      ]);

      return res.status(200).json({
        success: true,
        message: 'Complaint withdrawn successfully.',
        complaint
      });
    }

    if (action === 'REOPEN') {
      if (complaint.status !== COMPLAINT_STATUSES.RESOLVED) {
        return next(new AppError('Only RESOLVED complaints can be requested for reopening.', 400));
      }
      if (!req.body.reopenReason) {
        return next(new AppError('Please provide a reason for requesting reopening.', 400));
      }

      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.REOPEN_REQUESTED);
      complaint.status = COMPLAINT_STATUSES.REOPEN_REQUESTED;
      complaint.reopenReason = req.body.reopenReason;
      await complaint.save();

      await Promise.all([
        logActivity({
          actorId: req.user._id,
          actorRole: req.user.role,
          action: 'REOPEN_REQUESTED',
          entityType: 'COMPLAINT',
          entityId: complaint._id,
          metadata: { reopenReason: complaint.reopenReason }
        }),
        createNotification({
          recipientId: req.user._id,
          complaintId: complaint._id,
          message: `Reopening request submitted for ${complaint.complaintId}.`,
          type: 'REOPEN_REQUESTED'
        }),
        notifyCityAdmins({
          city: complaint.city,
          complaintId: complaint._id,
          message: `Citizen requested reopening of ${complaint.complaintId}: "${complaint.reopenReason}"`,
          type: 'REOPEN_REQUESTED'
        })
      ]);

      return res.status(200).json({
        success: true,
        message: 'Reopen request submitted to administrators.',
        complaint
      });
    }

    // Default: EDIT complaint details (only permitted while SUBMITTED)
    if (complaint.status !== COMPLAINT_STATUSES.SUBMITTED) {
      return next(
        new AppError('Complaint details can only be edited while status is SUBMITTED.', 400)
      );
    }

    const editableFields = ['title', 'description', 'category', 'area', 'city', 'state'];
    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        complaint[field] = req.body[field];
      }
    }
    if (req.body.latitude !== undefined || req.body.longitude !== undefined) {
      complaint.location = {
        latitude: req.body.latitude ?? complaint.location?.latitude ?? null,
        longitude: req.body.longitude ?? complaint.location?.longitude ?? null
      };
    }

    await complaint.save();

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPLAINT_UPDATED',
      entityType: 'COMPLAINT',
      entityId: complaint._id
    });

    return res.status(200).json({
      success: true,
      message: 'Complaint updated successfully.',
      complaint
    });
  } catch (err) {
    return next(err);
  }
}

export async function withdrawComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return next(new AppError('Complaint not found.', 404));
    }

    if (!complaint.citizenId.equals(req.user._id)) {
      return next(new AppError('Only the complaint owner can withdraw this complaint.', 403));
    }

    if (!WITHDRAWABLE_STATUSES.includes(complaint.status)) {
      return next(
        new AppError(
          `Cannot withdraw complaint in ${complaint.status} status. Withdrawal is only permitted before assignment.`,
          400
        )
      );
    }

    // Preserve audit history via soft-withdrawal instead of permanent deletion
    assertStatusTransition(complaint.status, COMPLAINT_STATUSES.WITHDRAWN);
    complaint.status = COMPLAINT_STATUSES.WITHDRAWN;
    complaint.withdrawalReason = 'Withdrawn by citizen.';
    await complaint.save();

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'COMPLAINT_WITHDRAWN',
      entityType: 'COMPLAINT',
      entityId: complaint._id
    });

    return res.status(200).json({
      success: true,
      message: 'Complaint withdrawn successfully (audit history preserved).',
      complaint
    });
  } catch (err) {
    return next(err);
  }
}
