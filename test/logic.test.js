import test from 'node:test';
import assert from 'node:assert/strict';
import { assignCodes, pickProducts, fmtCode, normalizeTimes, slotsFor, todayIn, isCode } from '../src/logic.js';

test('mã 4 số', () => {
  assert.equal(fmtCode(0), '0000'); assert.equal(fmtCode(42), '0042');
  assert.throws(() => fmtCode(10000)); assert.ok(isCode('0007')); assert.ok(!isCode('7'));
});
test('gán mã tăng dần theo thời gian tạo, không gán lại folder cũ', () => {
  const f = [{ folder_id: 'b', created_at: '2026-01-02' }, { folder_id: 'a', created_at: '2026-01-01' }, { folder_id: 'old', created_at: '2025-01-01' }];
  const r = assignCodes(f, new Set(['old']), 4);
  assert.deepEqual(r.map((x) => [x.folder_id, x.code]), [['a', '0005'], ['b', '0006']]);
  assert.equal(assignCodes(f, new Set(), -1)[0].code, '0000');
});
test('chọn sản phẩm chưa đăng trước', () => {
  const P = [
    { code: '0000', enabled: 1, post_count: 2, last_posted_at: '2026-11-01' },
    { code: '0001', enabled: 1, post_count: 0 },
    { code: '0002', enabled: 0, post_count: 0 },
    { code: '0003', enabled: 1, post_count: 1, last_posted_at: '2026-10-01' },
    { code: '0004', enabled: 1, post_count: 0 },
  ];
  assert.deepEqual(pickProducts(P, 3).map((p) => p.code), ['0001', '0004', '0003']);
  assert.deepEqual(pickProducts(P, 9, new Set(['0001'])).map((p) => p.code), ['0004', '0003', '0000']);
});
test('giờ đăng', () => {
  assert.deepEqual(normalizeTimes(['21:00', '19:30', '19:30']), ['19:30', '21:00']);
  assert.throws(() => normalizeTimes(['25:00']));
  assert.deepEqual(slotsFor(3, ['19:30']), ['19:30', '20:00', '20:30']);
  assert.equal(todayIn('Asia/Ho_Chi_Minh', new Date('2026-11-28T17:30:00Z')), '2026-11-29');
});
test('nhận diện bot và mốc chống trùng 30 phút', async () => {
  const { isBotUA, dedupeSince } = await import('../src/logic.js');
  assert.ok(isBotUA('facebookexternalhit/1.1')); assert.ok(isBotUA('')); assert.ok(isBotUA('Googlebot/2.1')); assert.ok(!isBotUA('Mozilla/5.0 (Linux; Android 13) Zalo android'));
  assert.ok(!isBotUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 TikTok 32.1'));
  assert.equal(dedupeSince(Date.parse('2026-11-29T10:00:00Z')), '2026-11-29T09:30:00Z');
});
test('hết sản phẩm mới thì quay vòng lại từ mã đăng lâu nhất', () => {
  const P = [
    { code: '0000', enabled: 1, post_count: 1, last_posted_at: '2026-11-01' },
    { code: '0001', enabled: 1, post_count: 1, last_posted_at: '2026-11-02' },
    { code: '0002', enabled: 1, post_count: 1, last_posted_at: '2026-11-03' },
  ];
  assert.deepEqual(pickProducts(P, 2).map((p) => p.code), ['0000', '0001']);
});
test('khung giờ ngẫu nhiên', async () => {
  const { normalizeTimes, randomTimeIn, windowIndexOf } = await import('../src/logic.js');
  const T = normalizeTimes(['19:00-21:00', '07:00 - 08:00', '12:00–13:00']);
  assert.deepEqual(T, ['07:00-08:00', '12:00-13:00', '19:00-21:00']);
  for (let i = 0; i < 50; i++) { const t = randomTimeIn(T[2]); assert.ok(t >= '19:00' && t <= '21:00'); }
  assert.equal(randomTimeIn(T[0], 9 * 60), null);
  assert.equal(randomTimeIn(T[1], 12 * 60 + 58), '13:00');
  assert.equal(windowIndexOf('19:30', T), 2); assert.equal(windowIndexOf('11:00', T), 1);
  assert.throws(() => normalizeTimes(['21:00-19:00']));
});

import { isCollectionDay } from '../src/logic.js';
test('ngày có video bộ sưu tập', () => {
  assert.ok(isCollectionDay('2026-12-05', 2, '2026-12-05'));
  assert.ok(!isCollectionDay('2026-12-06', 2, '2026-12-05'));
  assert.ok(isCollectionDay('2026-12-03', 2, '2026-12-05'));
  assert.ok(!isCollectionDay('2026-12-05', 0, '2026-12-05'));
  assert.ok(isCollectionDay('2026-12-09', 1, '2026-12-05'));
});

import { windowContaining } from '../src/logic.js';
test('giờ nằm trong khung', () => {
  assert.equal(windowContaining('12:35', ['12:00-13:00', '19:00-20:00']), 0);
  assert.equal(windowContaining('19:00', ['12:00-13:00', '19:00-20:00']), 1);
  assert.equal(windowContaining('07:55', ['12:00-13:00', '19:00-20:00']), -1);
});
