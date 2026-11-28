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
