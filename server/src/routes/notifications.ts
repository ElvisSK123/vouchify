import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

/** The signed-in person's notifications (only ever their own). */
const router = Router();

router.get('/', async (req, res) => {
  const userId = req.user!.id;
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  res.json({ items, unread });
});

/** Marks the given notifications as read, or all of them when no ids are sent. */
router.post('/read', async (req, res) => {
  const { ids } = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(req.body ?? {});
  const r = await prisma.notification.updateMany({
    where: { userId: req.user!.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
  res.json({ marked: r.count });
});

export default router;
