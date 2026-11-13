import { prisma } from '../lib/prisma.js';
import { env } from '../lib/env.js';
import { voucherRef } from '../lib/format.js';
import { notRemoved } from './accountRemoval.js';
import { sendMail } from './mail.js';

/*
 * Notifications: a row per person (shown under the bell in the app) and, when email is switched on
 * and the person allows it, one email. Bulk actions send ONE summary per person, never one per voucher.
 */

type Actor = { id: string; name: string; companyId: string };
type NotifyVoucher = { id: string; number: number; createdById: string };
type Note = { userId: string; type: string; title: string; body?: string | null; link?: string | null };

async function deliver(companyId: string, notes: Note[]) {
  if (!notes.length) return;
  await prisma.notification.createMany({ data: notes.map((n) => ({ companyId, ...n, body: n.body ?? null, link: n.link ?? null })) });
  if (!env.resendApiKey) return;
  // Emails go out in the background; a failed email never fails the action that caused it
  void (async () => {
    const people = await prisma.user.findMany({
      where: { id: { in: [...new Set(notes.map((n) => n.userId))] }, active: true, emailNotifications: true, ...notRemoved },
      select: { id: true, name: true, email: true },
    });
    for (const n of notes) {
      const p = people.find((x) => x.id === n.userId);
      if (!p) continue;
      const url = `${env.appUrl}${n.link ?? '/'}`;
      try {
        await sendMail({
          to: p.email,
          subject: n.title,
          text: `Hello ${p.name},\n\n${n.title}.${n.body ? `\n\n${n.body}` : ''}\n\nOpen Vouchify: ${url}\n\nYou can turn these emails off in Settings → My account.`,
          html: `<p>Hello ${escapeHtml(p.name)},</p><p><strong>${escapeHtml(n.title)}</strong></p>${n.body ? `<p>${escapeHtml(n.body)}</p>` : ''}<p><a href="${url}" style="display:inline-block;background:#3267D6;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Open Vouchify</a></p><p style="color:#5F6B7E;font-size:13px">You can turn these emails off in Settings → My account.</p>`,
        });
      } catch (err) {
        console.error('Notification email failed', err instanceof Error ? err.message : err);
      }
    }
  })();
}

/** After vouchers change status: tell approvers about submissions, and preparers about decisions on their vouchers. */
export async function notifyVoucherStatus(actor: Actor, action: string, vouchers: NotifyVoucher[], note?: string | null) {
  if (!vouchers.length) return;
  const notes: Note[] = [];

  if (action === 'submit') {
    const approvers = await prisma.user.findMany({
      where: { companyId: actor.companyId, active: true, role: { in: ['APPROVER', 'ADMIN'] }, id: { not: actor.id }, ...notRemoved },
      select: { id: true },
    });
    const one = vouchers.length === 1;
    for (const a of approvers) {
      notes.push({
        userId: a.id,
        type: 'voucher_submitted',
        title: one ? `${voucherRef(vouchers[0].number)} is waiting for your approval` : `${vouchers.length} vouchers are waiting for your approval`,
        body: `Submitted by ${actor.name}.`,
        link: one ? `/vouchers/${vouchers[0].id}` : '/vouchers?view=all&status=SUBMITTED',
      });
    }
  } else {
    const verb = { approve: 'approved', reject: 'rejected', pay: 'marked as paid', void: 'voided' }[action];
    if (!verb) return; // e.g. moved back to draft: nobody to tell
    const byPreparer = new Map<string, NotifyVoucher[]>();
    for (const v of vouchers) {
      if (v.createdById === actor.id) continue; // no need to tell people about their own actions
      byPreparer.set(v.createdById, [...(byPreparer.get(v.createdById) ?? []), v]);
    }
    for (const [userId, list] of byPreparer) {
      const one = list.length === 1;
      notes.push({
        userId,
        type: `voucher_${action}`,
        title: one ? `${voucherRef(list[0].number)} was ${verb} by ${actor.name}` : `${list.length} of your vouchers were ${verb} by ${actor.name}`,
        body: action === 'reject' && note ? `Reason: ${note}` : null,
        link: one ? `/vouchers/${list[0].id}` : `/vouchers?view=all&status=${{ approve: 'APPROVED', reject: 'REJECTED', pay: 'PAID', void: 'VOID' }[action]}`,
      });
    }
  }
  await deliver(actor.companyId, notes);
}

/** A new person joined the company with a join code: tell the administrators. */
export async function notifyMemberJoined(companyId: string, member: { id: string; name: string; role: string }) {
  const admins = await prisma.user.findMany({
    where: { companyId, active: true, role: 'ADMIN', id: { not: member.id }, ...notRemoved },
    select: { id: true },
  });
  await deliver(companyId, admins.map((a) => ({
    userId: a.id,
    type: 'member_joined',
    title: `${member.name} joined your company`,
    body: member.role === 'VIEWER' ? 'They have read-only access until you give them a role.' : 'They joined as an administrator.',
    link: '/users',
  })));
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}
