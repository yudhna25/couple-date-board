import * as webpush from 'web-push';
import { getServerDb } from '@/lib/server-db';
import { activityDestination, validateSubscription } from '@/lib/activity';
import type { ActivityAction } from '@/lib/activity-types';

export function pushConfig() {
  const publicKey = process.env.WEB_PUSH_PUBLIC_KEY || '';
  const privateKey = process.env.WEB_PUSH_PRIVATE_KEY || '';
  const configured = !!(publicKey && privateKey && getServerDb());
  return { configured, publicKey: configured ? publicKey : null };
}

export function pushPayload(action: ActivityAction, eventId: string) {
  return {
    title: 'Our Date Board', body: 'Người ấy vừa có hoạt động mới trên bảng hẹn.',
    eventId, url: `/?tab=${activityDestination(action)}&activity=${encodeURIComponent(eventId)}`,
    icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
  };
}

export function deliveryResult(status: number | undefined): 'expired' | 'retry' {
  return status === 404 || status === 410 ? 'expired' : 'retry';
}

interface PushJob {
  id: string; endpoint: string; keys: { p256dh: string; auth: string };
  event_id: string; action: ActivityAction;
}
let inFlight: Promise<void> | null = null;

/** Leases prevent concurrent server instances from delivering the same job at once. */
export async function dispatchPendingPush(): Promise<void> {
  if (inFlight) return inFlight;
  const db = getServerDb();
  if (!db || !pushConfig().configured) return;
  inFlight = (async () => {
    const result = await db.rpc('cdb_claim_push', { p_limit: 8 });
    if (result.error) throw new Error('Push queue is not ready');
    const jobs = (result.data || []) as PushJob[];
    await Promise.allSettled(jobs.map(async (job) => {
      let status: 'delivered' | 'expired' | 'retry' = 'delivered';
      let errorCode: string | null = null;
      const subscription = validateSubscription({ endpoint: job.endpoint, keys: job.keys });
      if (!subscription) status = 'expired';
      else try {
        await webpush.sendNotification(subscription, JSON.stringify(pushPayload(job.action, String(job.event_id))), {
          vapidDetails: {
            subject: process.env.WEB_PUSH_SUBJECT || 'https://couple-date-board.vercel.app',
            publicKey: process.env.WEB_PUSH_PUBLIC_KEY!, privateKey: process.env.WEB_PUSH_PRIVATE_KEY!,
          }, TTL: 86400, urgency: 'normal', timeout: 8000,
        });
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        status = deliveryResult(code);
        errorCode = String(code || 'network');
      }
      const finish = await db.rpc('cdb_finish_push', { p_job_id: job.id, p_result: status, p_error: errorCode });
      if (finish.error) throw new Error('Could not finish push delivery');
    }));
  })();
  try { await inFlight; } finally { inFlight = null; }
}
