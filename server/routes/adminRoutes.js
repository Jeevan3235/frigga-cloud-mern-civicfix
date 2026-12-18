import { Router } from 'express';
import {
  assignComplaint,
  createTeamMember,
  getActivityLogs,
  getAdminDashboard,
  getAdminReports,
  getTeams,
  reviewComplaint,
  toggleTeamMemberStatus,
  verifyCompletion
} from '../controllers/adminController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';
import { validateObjectIdParam, validateRequest } from '../middleware/validate.js';
import {
  assignComplaintSchema,
  reviewComplaintSchema,
  verifyCompletionSchema
} from '../validators/adminValidators.js';
import { createTeamMemberSchema } from '../validators/authValidators.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(protect, authorizeRoles(ROLES.ADMIN));

router.get('/dashboard', getAdminDashboard);
router.get('/reports', getAdminReports);
router.get('/activity-logs', getActivityLogs);

router.get('/teams', getTeams);
router.post('/teams', validateRequest({ body: createTeamMemberSchema }), createTeamMember);
router.patch(
  '/teams/:id/toggle-active',
  validateObjectIdParam('id'),
  toggleTeamMemberStatus
);

router.patch(
  '/complaints/:id/review',
  validateObjectIdParam('id'),
  validateRequest({ body: reviewComplaintSchema }),
  reviewComplaint
);

router.post(
  '/complaints/:id/assign',
  validateObjectIdParam('id'),
  validateRequest({ body: assignComplaintSchema }),
  assignComplaint
);

router.patch(
  '/complaints/:id/verify',
  validateObjectIdParam('id'),
  validateRequest({ body: verifyCompletionSchema }),
  verifyCompletion
);

export default router;
