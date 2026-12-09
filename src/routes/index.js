import { Router } from 'express';
import { authenticate, allow } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import * as s from './schemas.js';
import * as auth from '../controllers/authController.js';
import * as tenants from '../controllers/tenantController.js';
import * as users from '../controllers/userController.js';
import * as tickets from '../controllers/ticketController.js';
import * as audit from '../controllers/auditController.js';

const router = Router();
const admin = allow('admin');
const staff = allow('admin', 'agent');

// public
router.post('/tenants', validate(s.register), auth.register);
router.post('/auth/login', validate(s.login), loginLimiter, auth.login);
router.post('/auth/refresh', validate(s.refresh), auth.refresh);
router.post('/auth/logout', validate(s.refresh), auth.logout);

// everything below needs a token
router.use(authenticate);

router.get('/tenants/:id', tenants.get);
router.patch('/tenants/:id', admin, validate(s.tenant), tenants.update);

router.post('/users', admin, validate(s.createUser), users.create);
router.get('/users', admin, validate(s.userQuery, 'query'), users.list);
router.get('/users/:id', admin, users.get);
router.patch('/users/:id', admin, validate(s.updateUser), users.update);
router.delete('/users/:id', admin, users.remove);

router.post('/tickets', validate(s.createTicket), tickets.create);
router.get('/tickets', validate(s.ticketQuery, 'query'), tickets.list);
router.get('/tickets/:id', tickets.get);
router.patch('/tickets/:id', staff, validate(s.updateTicket), tickets.update);
router.patch('/tickets/:id/status', staff, validate(s.status), tickets.status);
router.delete('/tickets/:id', admin, tickets.remove);

router.get('/tickets/:id/comments', validate(s.pageQuery, 'query'), tickets.listComments);
router.post('/tickets/:id/comments', validate(s.comment), tickets.addComment);
router.delete('/comments/:id', admin, tickets.removeComment);

router.get('/stats', tickets.stats);
router.get('/audit', admin, validate(s.pageQuery, 'query'), audit.list);

export default router;
