import { describe, expect, it } from 'vitest';
import { activityMessage, activityDestination, validCursor, validateSubscription } from '@/lib/activity';

describe('private shared activity', () => {
  it('never includes date titles, card answers or profile details in shared copy', () => {
    expect(activityMessage('date.created', true)).toContain('bí mật');
    expect(activityMessage('card.drawn', false)).toBe('vừa rút một thẻ sự kiện.');
    expect(activityMessage('memory.deleted', false)).toContain('kỷ niệm');
    expect(activityMessage('hug.sent', false)).toContain('ôm');
    expect(activityDestination('memory.restored')).toBe('tab3');
    expect(activityDestination('relationship.updated')).toBe('tab4');
  });
  it('only accepts bounded decimal cursors and never rounds database sequence ids', () => {
    expect(validCursor('9007199254740993')).toBe('9007199254740993');
    expect(validCursor('-1')).toBeNull();
    expect(validCursor('1 OR true')).toBeNull();
    expect(validCursor('999999999999999999999999999999999')).toBeNull();
  });
  it('rejects local, insecure and malformed push subscriptions', () => {
    const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
    expect(validateSubscription({ endpoint: 'http://push.example.com/1', keys })).toBeNull();
    expect(validateSubscription({ endpoint: 'https://localhost/push', keys })).toBeNull();
    expect(validateSubscription({ endpoint: 'https://127.0.0.1/push', keys })).toBeNull();
    expect(validateSubscription({ endpoint: 'https://10.0.0.2/push', keys })).toBeNull();
    expect(validateSubscription({ endpoint: 'https://fcm.googleapis.com/1', keys })).not.toBeNull();
    expect(validateSubscription({ endpoint: 'https://push.example.com/1', keys: { auth: 'bad' } })).toBeNull();
  });
});
