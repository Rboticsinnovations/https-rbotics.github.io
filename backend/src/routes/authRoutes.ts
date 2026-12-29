import { Router } from 'express';
import { register, login, refreshToken, logout, requireDb } from '../controllers/authController';

const router = Router();

router.post('/register', requireDb, register);
router.post('/login', requireDb, login);
router.get('/refresh', requireDb, refreshToken);
// /reset-password is disabled: resetPassword does not verify that the caller owns the account.
// Add an email/SMS code check before routing it again.
router.post('/logout', logout);

export default router;
