import { Router } from 'express';
import {
  acceptAssignment,
  getMyAssignments,
  submitWorkUpdate,
  updateAssignmentStatus
} from '../controllers/maintenanceController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';
import { upload, verifyImageBuffers } from '../middleware/upload.js';
import { validateObjectIdParam, validateRequest } from '../middleware/validate.js';
import {
  updateAssignmentStatusSchema,
  workUpdateSchema
} from '../validators/maintenanceValidators.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(protect, authorizeRoles(ROLES.MAINTENANCE));

router.get('/assignments', getMyAssignments);
router.post(
  '/assignments/:id/accept',
  validateObjectIdParam('id'),
  acceptAssignment
);
router.patch(
  '/assignments/:id/status',
  validateObjectIdParam('id'),
  validateRequest({ body: updateAssignmentStatusSchema }),
  updateAssignmentStatus
);

router.post(
  '/work-updates',
  upload.fields([
    { name: 'progressImages', maxCount: 4 },
    { name: 'afterImage', maxCount: 1 }
  ]),
  verifyImageBuffers,
  validateRequest({ body: workUpdateSchema }),
  submitWorkUpdate
);

export default router;
