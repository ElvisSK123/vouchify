import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/http.js';
import { cid, requireRole } from '../middleware/auth.js';
import { checkPassword, notRemoved, removeUser } from '../services/accountRemoval.js';
import { audit } from '../lib/platform.js';

const router = Router();
router.use(requireRole('ADMIN'));
const select = { id: true, name: true, email: true, role: true, active: true, createdAt: true } as const;
const role = z.enum(['ADMIN', 'ACCOUNTANT', 'APPROVER', 'VIEWER']);

router.get('/', async (req, res) => {
  res.json(await prisma.user.findMany({ where: { companyId: cid(req), ...notRemoved }, select, orderBy: { createdAt: 'asc' } }));
});

router.post('/', async (req, res) => {
  const body = z.object({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), password: z.string().min(8), role }).parse(req.body);
  if (await prisma.user.findUnique({ where: { email: body.email } })) throw new HttpError(409, 'An account with this email already exists');
  const user = await prisma.user.create({
    data: { companyId: cid(req), name: body.name, email: body.email, role: body.role, passwordHash: await bcrypt.hash(body.password, 12) },
    select,
  });
  res.status(201).json(user);
});

router.patch('/:id', async (req, res) => {
  const body = z.object({ name: z.string().trim().min(2).optional(), role: role.optional(), active: z.boolean().optional(), password: z.string().min(8).optional() }).parse(req.body);
  const id = String(req.params.id);
  if (id === req.user!.id && (body.active === false || (body.role && body.role !== 'ADMIN'))) {
    throw new HttpError(400, 'You cannot disable or demote your own account');
  }
  if (!(await prisma.user.findFirst({ where: { id, companyId: cid(req) }, select: { id: true } }))) throw notFound('User');
  const { password, ...rest } = body;
  const user = await prisma.user.update({
    where: { id },
    data: { ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) },
    select,
  });
  res.json(user);
});

/** Removes a team member. Their name stays on vouchers they prepared; their sign-in is removed. */
router.delete('/:id', async (req, res) => {
  const { password } = z.object({ password: z.string().min(1) }).parse(req.body ?? {});
  const id = String(req.params.id);
  if (id === req.user!.id) throw new HttpError(400, 'To remove your own account, use Settings → Delete my account');
  await checkPassword(req.user!.id, password);
  const target = await prisma.user.findFirst({ where: { id, companyId: cid(req) }, select: { id: true, name: true } });
  const removed = await removeUser(cid(req), id);
  await audit({ action: 'user.removed', actor: req.user!, company: { id: cid(req), name: req.user!.companyName }, target, details: `Removed by a company administrator (${removed})` });
  res.json({ removed });
});

export default router;
