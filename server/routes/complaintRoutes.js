import { Router } from 'express';
import {
  createComplaint,
  getAllComplaints,
  getComplaintById,
  getMyComplaints,
  updateComplaint,
  withdrawComplaint
} from '../controllers/complaintController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';
import { upload, verifyImageBuffers } from '../middleware/upload.js';
import { validateObjectIdParam, validateRequest } from '../middleware/validate.js';
import {
  createComplaintSchema,
  updateComplaintSchema
} from '../validators/complaintValidators.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(protect);

router.post(
  '/',
  authorizeRoles(ROLES.CITIZEN),
  upload.single('beforeImage'),
  verifyImageBuffers,
  validateRequest({ body: createComplaintSchema }),
  createComplaint
);

router.get('/my', authorizeRoles(ROLES.CITIZEN), getMyComplaints);
router.get('/', authorizeRoles(ROLES.ADMIN), getAllComplaints);
router.get('/:id', validateObjectIdParam('id'), getComplaintById);

router.patch(
  '/:id',
  authorizeRoles(ROLES.CITIZEN),
  validateObjectIdParam('id'),
  validateRequest({ body: updateComplaintSchema }),
  updateComplaint
);

router.delete(
  '/:id',
  authorizeRoles(ROLES.CITIZEN),
  validateObjectIdParam('id'),
  withdrawComplaint
);

export default router;
