import mongoose from 'mongoose';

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

const workUpdateSchema = new mongoose.Schema(
  {
    complaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true
    },
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: true
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    updateType: {
      type: String,
      enum: ['PROGRESS', 'COMPLETION'],
      required: true
    },
    progressDescription: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: ''
    },
    progressImages: {
      type: [imageSchema],
      default: []
    },
    afterImage: {
      type: imageSchema,
      default: null
    },
    completionNotes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: ''
    },
    submittedAt: {
      type: Date,
      default: Date.now,
      required: true
    },
    verificationStatus: {
      type: String,
      enum: ['NOT_APPLICABLE', 'PENDING', 'APPROVED', 'REJECTED'],
      default: 'NOT_APPLICABLE'
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    verificationRemarks: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

workUpdateSchema.index({ complaintId: 1, submittedAt: -1 });
workUpdateSchema.index({ teamId: 1, updateType: 1, verificationStatus: 1 });

const WorkUpdate = mongoose.model('WorkUpdate', workUpdateSchema);
export default WorkUpdate;
