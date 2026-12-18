import mongoose from 'mongoose';
import {
  ALL_COMPLAINT_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES
} from '../utils/constants.js';

const authenticitySchema = new mongoose.Schema(
  {
    sha256: { type: String, default: '' },
    dhash: { type: String, default: null },
    status: {
      type: String,
      enum: ['CAMERA_VERIFIED', 'UNVERIFIED_SOURCE', 'POSSIBLE_DUPLICATE'],
      default: 'UNVERIFIED_SOURCE'
    },
    hasCameraExif: { type: Boolean, default: false },
    cameraMake: { type: String, default: '' },
    cameraModel: { type: String, default: '' },
    capturedAt: { type: Date, default: null },
    exifLatitude: { type: Number, default: null },
    exifLongitude: { type: Number, default: null },
    aiScanResult: { type: String, default: 'NO_AI_TAGS_FOUND' },
    aiProbability: { type: Number, default: null },
    matchedComplaintId: { type: String, default: '' },
    warnings: { type: [String], default: [] }
  },
  { _id: false }
);

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    authenticity: { type: authenticitySchema, default: undefined }
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: [true, 'Category is required']
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: 'MEDIUM'
    },
    beforeImage: {
      type: imageSchema,
      required: [true, 'Original complaint photograph is required']
    },
    latestAfterImage: {
      type: imageSchema,
      default: null
    },
    location: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null }
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
      maxlength: 120
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: 120
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: 120
    },
    status: {
      type: String,
      enum: ALL_COMPLAINT_STATUSES,
      default: COMPLAINT_STATUSES.SUBMITTED
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: ''
    },
    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null
    },
    duplicateReason: {
      type: String,
      trim: true,
      default: ''
    },
    reopenReason: {
      type: String,
      trim: true,
      default: ''
    },
    withdrawalReason: {
      type: String,
      trim: true,
      default: ''
    },
    currentAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null
    },
    assignedTeamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    resolvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

complaintSchema.index({ citizenId: 1, createdAt: -1 });
complaintSchema.index({ city: 1, status: 1, createdAt: -1 });
complaintSchema.index({ assignedTeamId: 1, status: 1 });
complaintSchema.index({ category: 1, priority: 1 });
complaintSchema.index({ 'beforeImage.authenticity.sha256': 1 });

const Complaint = mongoose.model('Complaint', complaintSchema);
export default Complaint;
