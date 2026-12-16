import { Router } from 'express';
import {
  clearAdminCookie,
  clearLoginFailures,
  createAdminSession,
  destroySessionByToken,
  loginRetryAfterSeconds,
  recordLoginFailure,
  setAdminCookie,
  verifyAdminCredentials,
} from './auth';
import { requestIpHash } from './request';
import { loginSchema } from './schemas';

export const adminAuthRouter = Router();

const UNIFORM_ERROR = 'E-mail ou mot de passe incorrect.';

adminAuthRouter.post('/login', (req, res) => {
  const ipKey = requestIpHash(req);
  const retryAfter = loginRetryAfterSeconds(ipKey);
  if (retryAfter > 0) {
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: `Trop de tentatives de connexion. Réessayez dans ${Math.max(1, Math.ceil(retryAfter / 60))} minute(s).`,
    });
    return;
  }

  const parsed = loginSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    recordLoginFailure(ipKey);
    res.status(401).json({ error: UNIFORM_ERROR });
    return;
  }

  const admin = verifyAdminCredentials(parsed.data.email, parsed.data.password);
  if (!admin) {
    recordLoginFailure(ipKey);
    res.status(401).json({ error: UNIFORM_ERROR });
    return;
  }

  clearLoginFailures(ipKey);
  const token = createAdminSession(admin.id, req);
  setAdminCookie(req, res, token);
  res.json({ user: admin });
});

adminAuthRouter.post('/logout', (req, res) => {
  destroySessionByToken(req);
  clearAdminCookie(req, res);
  res.status(204).end();
});