// One-off: vouchers saved from Excel to Voucher before uploads were stored have source "Excel: <file> · <ref> …"
// but no upload. Group them under an upload record per company and file, so they show as one card.
// Safe to run again: only vouchers without an upload are touched.
require('dotenv').config({ quiet: true });
const { PrismaClient } = require('@prisma/client');

(async () => {
  const p = new PrismaClient();
  try {
    const legacy = await p.voucher.findMany({
      where: { uploadId: null, source: { startsWith: 'Excel: ' } },
      select: { id: true, companyId: true, source: true, createdById: true, createdAt: true, project: { select: { name: true } } },
    });
    const groups = new Map();
    for (const v of legacy) {
      const fileName = v.source.slice('Excel: '.length).split(' · ')[0].trim() || 'Excel file';
      const key = `${v.companyId}|${fileName}`;
      const g = groups.get(key) ?? { companyId: v.companyId, fileName, createdById: v.createdById, createdAt: v.createdAt, projects: new Set(), ids: [] };
      g.ids.push(v.id);
      g.projects.add(v.project.name);
      if (v.createdAt < g.createdAt) g.createdAt = v.createdAt;
      groups.set(key, g);
    }
    for (const g of groups.values()) {
      const upload = await p.upload.create({
        data: {
          companyId: g.companyId, fileName: g.fileName, createdById: g.createdById, createdAt: g.createdAt,
          projects: [...g.projects].join(', ').slice(0, 300), voucherCount: g.ids.length,
        },
        select: { id: true },
      });
      await p.voucher.updateMany({ where: { id: { in: g.ids } }, data: { uploadId: upload.id } });
      console.log(`Grouped ${g.ids.length} voucher(s) under "${g.fileName}"`);
    }
    if (!groups.size) console.log('Nothing to group.');
  } finally {
    await p.$disconnect();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
