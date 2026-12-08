import test from 'node:test';
import assert from 'node:assert/strict';
import { matchReels, postMessage, collectionMessage, localParts } from '../src/facebook.js';

test('giờ VN của thời điểm Facebook trả về', () => {
  assert.deepEqual(localParts('2026-12-08T00:25:40+0000'), { day: '2026-12-08', min: 7 * 60 + 25 });
  assert.equal(localParts('2026-12-07T18:00:00+0000').day, '2026-12-08');
});

test('nội dung bình luận', () => {
  assert.equal(postMessage('0014', 'https://s.shopee.vn/x'), 'Link mã 0014 nè 👇\nhttps://s.shopee.vn/x');
  const m = collectionMessage([{ code: '0366', name: 'Jeans nâu', link: 'https://s.shopee.vn/a' }, { code: '0367', link: 'https://s.shopee.vn/b' }]);
  assert.equal(m, 'Mã + link từng set nè 👇\nSET 1 · Jeans nâu · mã 0366\nhttps://s.shopee.vn/a\nSET 2 · mã 0367\nhttps://s.shopee.vn/b');
  // tên trùng mã rút gọn của link → bỏ, không lặp
  const m2 = collectionMessage([{ code: '0194', name: '3g5dQBZTnQ', link: 'https://s.shopee.vn/3g5dQBZTnQ' }, { code: '0265', name: '5VXHbOKe9q', link: 'https://s.shopee.vn/other' }]);
  assert.equal(m2, 'Mã + link từng set nè 👇\nSET 1 · mã 0194\nhttps://s.shopee.vn/3g5dQBZTnQ\nSET 2 · mã 0265\nhttps://s.shopee.vn/other');
});

test('khớp Reel theo caption, bộ sưu tập, và theo giờ khi không có caption', () => {
  const posts = [
    { id: 21, code: '0014', slot: '07:25', link: 'L14', caption: 'Áo chấm bi…\nmã 0014' },
    { id: 23, code: '0020', slot: '12:10', link: 'L20', caption: 'x' },
  ];
  const cols = [{ id: 7, slot: '13:00', caption: 'Mùa lạnh mặc tông nâu be là auto ấm áp nè 👀\n5 set…', items: [{ code: '0366', link: 'a' }] }];
  const reels = [
    { id: 'r-bst', description: 'Mùa lạnh mặc tông nâu be là auto ấm áp nè 👀\n5 set nâu be…\nMã từng set ở cuối video nha 👇', created_time: '2026-12-08T06:00:30+0000' },
    { id: 'r-14', description: 'Áo chấm bi mà mặc lên không hề sến nha 🤍\nmã 0014\n#outfit', created_time: '2026-12-08T00:25:40+0000' },
    { id: 'r-nocap', description: '', created_time: '2026-12-08T05:12:00+0000' }, // 12:12 VN
    { id: 'r-old', description: 'mã 0014', created_time: '2026-12-01T00:25:00+0000' }, // ngày khác → bỏ
  ];
  const { matched, missing } = matchReels({ day: '2026-12-08', posts, cols, reels });
  const by = Object.fromEntries(matched.map((m) => [`${m.ref_type}${m.ref_id}`, m]));
  assert.equal(by.post21.video_id, 'r-14'); assert.equal(by.post21.how, 'caption');
  assert.equal(by.collection7.video_id, 'r-bst');
  assert.equal(by.post23.video_id, 'r-nocap'); assert.equal(by.post23.how, 'time');
  assert.deepEqual(missing, []);
  assert.match(by.collection7.message, /mã 0366/);
});

test('mã 0014 không khớp nhầm mã 00140 / 10014', () => {
  const { matched, missing } = matchReels({ day: '2026-12-08', posts: [{ id: 1, code: '0014', slot: '20:00', link: 'L' }],
    reels: [{ id: 'x', description: 'mã 00140', created_time: '2026-12-08T00:00:00+0000' }] });
  assert.equal(matched.length, 0); assert.equal(missing.length, 1);
});

test('2 bộ sưu tập cùng ngày: mỗi Reel khớp đúng bộ, không khớp chéo theo câu "mã từng set"', () => {
  const cols = [
    { id: 20, slot: '07:20', caption: 'Đi làm mặc gì đây 👀\n…', items: [{ code: '0001', link: 'a' }] },
    { id: 21, slot: '12:30', caption: 'Hẹn hò mặc gì 👀\n…', items: [{ code: '0002', link: 'b' }] },
  ];
  const reels = [
    { id: 'trua', description: 'Hẹn hò mặc gì 👀\nMã từng set ở cuối video nha', created_time: '2026-12-14T05:30:00+0000' },
    { id: 'sang', description: 'Caption bị sửa tay\nMã từng set ở cuối video nha', created_time: '2026-12-14T00:21:00+0000' },
  ];
  const { matched, missing } = matchReels({ day: '2026-12-14', cols, reels });
  const by = Object.fromEntries(matched.map((m) => [m.ref_id, m]));
  assert.equal(by[21].video_id, 'trua'); assert.equal(by[21].how, 'caption');
  assert.equal(by[20].video_id, 'sang'); assert.equal(by[20].how, 'time');
  assert.deepEqual(missing, []);
});
