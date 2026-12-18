import Assignment from '../models/Assignment.js';
import Complaint from '../models/Complaint.js';
import WorkUpdate from '../models/WorkUpdate.js';
import { COMPLAINT_STATUSES } from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';
import { assertStatusTransition } from '../utils/jurisdiction.js';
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

export async function getMyAssignments(req, res, next) {
  try {
    const filter = { teamId: req.user._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const assignments = await Assignment.find(filter)
      .sort({ assignedAt: -1 })
      .populate({
        path: 'complaintId',
        select:
          'complaintId title description category priority beforeImage latestAfterImage location area city state status createdAt updatedAt citizenId',
        populate: {
          path: 'citizenId',
          select: 'name area city'
        }
      })
      .populate('assignedBy', 'name');

    return res.status(200).json({
      success: true,
      assignments
    });
  } catch (err) {
    return next(err);
  }
}

export async function acceptAssignment(req, res, next) {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return next(new AppError('Assignment not found.', 404));
    }

    if (!assignment.teamId.equals(req.user._id)) {
      return next(new AppError('You are not authorized to accept this assignment.', 403));
    }

    if (assignment.status !== 'ASSIGNED') {
      return next(
        new AppError(`Assignment cannot be accepted from ${assignment.status} status.`, 400)
      );
    }

    const complaint = await Complaint.findById(assignment.complaintId);
    if (!complaint) {
      return next(new AppError('Associated complaint not found.', 404));
    }

    assertStatusTransition(complaint.status, COMPLAINT_STATUSES.IN_PROGRESS);

    assignment.status = 'IN_PROGRESS';
    assignment.acceptedAt = new Date();
    await assignment.save();

    complaint.status = COMPLAINT_STATUSES.IN_PROGRESS;
    await complaint.save();

    await Promise.all([
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'WORK_STARTED',
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: { assignmentId: assignment._id }
      }),
      createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        message: `Maintenance team (${req.user.name}) accepted and started work on ${complaint.complaintId}.`,
        type: 'WORK_STARTED'
      }),
      notifyCityAdmins({
        city: complaint.city,
        complaintId: complaint._id,
        message: `${req.user.name} started work on complaint ${complaint.complaintId}.`,
        type: 'WORK_STARTED'
      }),
      createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        message: `You accepted work order ${complaint.complaintId} ("${complaint.title}"). Status is now IN_PROGRESS.`,
        type: 'WORK_STARTED'
      })
    ]);

    return res.status(200).json({
      success: true,
      message: 'Assignment accepted. Status updated to IN_PROGRESS.',
      assignment,
      complaint
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAssignmentStatus(req, res, next) {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return next(new AppError('Assignment not found.', 404));
    }

    if (!assignment.teamId.equals(req.user._id)) {
      return next(new AppError('You are not authorized to update this assignment.', 403));
    }

    const complaint = await Complaint.findById(assignment.complaintId);
    if (!complaint) {
      return next(new AppError('Associated complaint not found.', 404));
    }

    if (complaint.status === COMPLAINT_STATUSES.REVISION_REQUIRED) {
      assertStatusTransition(complaint.status, COMPLAINT_STATUSES.IN_PROGRESS);
      complaint.status = COMPLAINT_STATUSES.IN_PROGRESS;
      await complaint.save();
    } else if (complaint.status !== COMPLAINT_STATUSES.IN_PROGRESS) {
      return next(
        new AppError(
          `Cannot update work status while complaint is ${complaint.status}.`,
          400
        )
      );
    }

    assignment.status = 'IN_PROGRESS';
    await assignment.save();

    if (req.body.progressDescription) {
      await WorkUpdate.create({
        complaintId: complaint._id,
        assignmentId: assignment._id,
        teamId: req.user._id,
        updateType: 'PROGRESS',
        progressDescription: req.body.progressDescription,
        verificationStatus: 'NOT_APPLICABLE'
      });

      await Promise.all([
        createNotification({
          recipientId: complaint.citizenId,
          complaintId: complaint._id,
          message: `Work update on ${complaint.complaintId}: ${req.body.progressDescription}`,
          type: 'WORK_PROGRESS'
        }),
        notifyCityAdmins({
          city: complaint.city,
          complaintId: complaint._id,
          message: `${req.user.name} posted a work progress update on ${complaint.complaintId}: ${req.body.progressDescription}`,
          type: 'WORK_PROGRESS'
        }),
        createNotification({
          recipientId: req.user._id,
          complaintId: complaint._id,
          message: `Progress update recorded for ${complaint.complaintId} and shared with the citizen and administrator.`,
          type: 'WORK_PROGRESS'
        })
      ]);
    }

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'WORK_STATUS_UPDATED',
      entityType: 'COMPLAINT',
      entityId: complaint._id,
      metadata: { status: complaint.status }
    });

    return res.status(200).json({
      success: true,
      message: 'Work status updated to IN_PROGRESS.',
      assignment,
      complaint
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitWorkUpdate(req, res, next) {
  try {
    const { assignmentId, updateType, progressDescription, completionNotes } = req.body;

    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return next(new AppError('Assignment not found.', 404));
    }

    if (!assignment.teamId.equals(req.user._id)) {
      return next(
        new AppError('You are not authorized to submit updates for this assignment.', 403)
      );
    }

    const complaint = await Complaint.findById(assignment.complaintId);
    if (!complaint) {
      return next(new AppError('Associated complaint not found.', 404));
    }

    if (
      ![COMPLAINT_STATUSES.IN_PROGRESS, COMPLAINT_STATUSES.REVISION_REQUIRED].includes(
        complaint.status
      )
    ) {
      return next(
        new AppError(
          `Cannot submit work updates while complaint status is ${complaint.status}.`,
          400
        )
      );
    }

    const uploadedProgressImages = [];
    const progressFiles = req.files?.progressImages || [];
    for (const file of progressFiles) {
      const progressAuth = await analyzeUploadedImage(file.buffer, {
        mime: file.detectedMime || file.mimetype,
        reportedLat: complaint.location?.latitude,
        reportedLng: complaint.location?.longitude
      });
      const uploaded = await uploadImageBuffer(file.buffer, {
        folder: 'civicfix/progress',
        ext: file.detectedExt || 'jpg'
      });
      uploadedProgressImages.push({ ...uploaded, authenticity: progressAuth });
    }

    if (updateType === 'PROGRESS') {
      const workUpdate = await WorkUpdate.create({
        complaintId: complaint._id,
        assignmentId: assignment._id,
        teamId: req.user._id,
        updateType: 'PROGRESS',
        progressDescription,
        progressImages: uploadedProgressImages,
        verificationStatus: 'NOT_APPLICABLE'
      });

      if (complaint.status === COMPLAINT_STATUSES.REVISION_REQUIRED) {
        complaint.status = COMPLAINT_STATUSES.IN_PROGRESS;
        assignment.status = 'IN_PROGRESS';
        await Promise.all([complaint.save(), assignment.save()]);
      }

      await Promise.all([
        logActivity({
          actorId: req.user._id,
          actorRole: req.user.role,
          action: 'WORK_PROGRESS_ADDED',
          entityType: 'COMPLAINT',
          entityId: complaint._id,
          metadata: { workUpdateId: workUpdate._id }
        }),
        createNotification({
          recipientId: complaint.citizenId,
          complaintId: complaint._id,
          message: `Progress update for ${complaint.complaintId}: ${progressDescription}`,
          type: 'WORK_PROGRESS'
        }),
        notifyCityAdmins({
          city: complaint.city,
          complaintId: complaint._id,
          message: `${req.user.name} updated work progress on ${complaint.complaintId}: ${progressDescription}`,
          type: 'WORK_PROGRESS'
        }),
        createNotification({
          recipientId: req.user._id,
          complaintId: complaint._id,
          message: `Updated work progress for ${complaint.complaintId} was sent to the citizen and administrator.`,
          type: 'WORK_PROGRESS'
        })
      ]);

      return res.status(201).json({
        success: true,
        message: 'Progress update added successfully.',
        workUpdate,
        complaint
      });
    }

    // COMPLETION submission requires afterImage
    const afterFile = req.files?.afterImage?.[0];
    if (!afterFile) {
      return next(
        new AppError('A final completion photograph (afterImage) is required for completion.', 400)
      );
    }

    assertStatusTransition(complaint.status, COMPLAINT_STATUSES.AWAITING_VERIFICATION);

    const afterAuth = await analyzeUploadedImage(afterFile.buffer, {
      mime: afterFile.detectedMime || afterFile.mimetype,
      reportedLat: complaint.location?.latitude,
      reportedLng: complaint.location?.longitude
    });

    if (isSameOrNearIdenticalImage(afterAuth, complaint.beforeImage?.authenticity, 5)) {
      return next(
        new AppError(
          'Completion photo appears identical or visually identical to the original problem photo. Please upload a genuine after-work site photograph.',
          400
        )
      );
    }

    const uploadedAfter = await uploadImageBuffer(afterFile.buffer, {
      folder: 'civicfix/completions',
      ext: afterFile.detectedExt || 'jpg'
    });

    const afterImagePayload = { ...uploadedAfter, authenticity: afterAuth };

    const workUpdate = await WorkUpdate.create({
      complaintId: complaint._id,
      assignmentId: assignment._id,
      teamId: req.user._id,
      updateType: 'COMPLETION',
      progressDescription: progressDescription || completionNotes,
      progressImages: uploadedProgressImages,
      afterImage: afterImagePayload,
      completionNotes,
      verificationStatus: 'PENDING'
    });

    complaint.status = COMPLAINT_STATUSES.AWAITING_VERIFICATION;
    complaint.latestAfterImage = afterImagePayload;
    await complaint.save();

    await Promise.all([
      logActivity({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'COMPLETION_SUBMITTED',
        entityType: 'COMPLAINT',
        entityId: complaint._id,
        metadata: { workUpdateId: workUpdate._id }
      }),
      createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        message: `Work on ${complaint.complaintId} is complete and sent to the administrator for final verification.`,
        type: 'COMPLETION_SUBMITTED'
      }),
      notifyCityAdmins({
        city: complaint.city,
        complaintId: complaint._id,
        message: `Completion evidence submitted for ${complaint.complaintId} by ${req.user.name}. Please check and verify.`,
        type: 'COMPLETION_SUBMITTED'
      }),
      createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        message: `Completion work for ${complaint.complaintId} was sent to the administrator for verification.`,
        type: 'COMPLETION_SUBMITTED'
      })
    ]);

    return res.status(201).json({
      success: true,
      message: 'Completion evidence submitted for administrator verification.',
      workUpdate,
      complaint
    });
  } catch (err) {
    return next(err);
  }
}
