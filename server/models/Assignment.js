import mongoose from 'mongoose';
import { COMPLAINT_PRIORITIES } from '../utils/constants.js';

const assignmentSchema = new mongoose.Schema(
  {
    complaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: 'MEDIUM',
      required: true
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    assignedAt: {
      type: Date,
      default: Date.now,
      required: true
    },
    acceptedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'REVISION_REQUIRED', 'REASSIGNED'],
      default: 'ASSIGNED',
      required: true
    }
  },
  {
    timestamps: true
  }
);

assignmentSchema.index({ complaintId: 1, assignedAt: -1 });
assignmentSchema.index({ teamId: 1, status: 1, assignedAt: -1 });

const Assignment = mongoose.model('Assignment', assignmentSchema);
export default Assignment;
