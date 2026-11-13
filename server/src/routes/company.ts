import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { cid, requireRole } from '../middleware/auth.js';
import { companyPublic } from '../services/companyService.js';
import { companyFields } from './auth.js';
import { z } from 'zod';
import { audit } from '../lib/platform.js';
import { checkPassword, deleteCompany, notRemoved } from '../services/accountRemoval.js';

const router = Router();

/** The signed-in user's company. */
router.get('/', async (req, res) => {
  const company = await prisma.company.findUniqueOrThrow({
    where: { id: cid(req) },
    select: { ...companyPublic, _count: { select: { users: { where: notRemoved }, projects: true, vouchers: true } } },
  });
  res.json(company);
});

router.patch('/', requireRole('ADMIN'), async (req, res) => {
  const data = companyFields.partial().parse(req.body);
  if (data.tin) {
    const other = await prisma.company.findUnique({ where: { tin: data.tin } });
    if (other && other.id !== cid(req)) throw new HttpError(409, 'Another company is already registered with this TIN');
  }
  res.json(await prisma.company.update({ where: { id: cid(req) }, data, select: companyPublic }));
});

/** Permanently deletes the company with all its users, vouchers, files, projects and accounts. */
router.delete('/', requireRole('ADMIN'), async (req, res) => {
  const { password, confirmName } = z.object({ password: z.string().min(1), confirmName: z.string() }).parse(req.body ?? {});
  const norm = (s: string) => s.trim().replace(/s+/g, ' ').toLowerCase();
  if (norm(confirmName) !== norm(req.user!.companyName)) throw new HttpError(400, 'Type the company name exactly to confirm');
  await checkPassword(req.user!.id, password);
  await deleteCompany(cid(req));
  await audit({ action: 'company.deleted', actor: req.user!, company: { id: cid(req), name: req.user!.companyName }, details: 'Deleted by its administrator' });
  res.json({ deleted: true });
});

export default router;
