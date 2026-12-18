import { Router } from 'express';
import { getProfile, updateProfile } from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/authValidators.js';

const router = Router();

router.use(protect);

router.get('/profile', getProfile);
router.patch('/profile', validateRequest({ body: updateProfileSchema }), updateProfile);

export default router;
