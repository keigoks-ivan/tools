// 招牌字體分類與章節標題拆字
import test from 'node:test';
import assert from 'node:assert/strict';
import { signKind, signFont, signFamily } from '../sign-type.mjs';
import { han, splitTitle, titleHTML, chapterCard, hideCard, titleShowing } from '../chapter-card.mjs';
test('店家種類對到日本街上常見的字體', () => {
  for (const [s, k] of [['居酒屋', 'brush'], ['さくら旅館', 'brush'], ['ホテル', 'mincho'], ['湊百貨店', 'mincho'], ['薬局', 'round'], ['クリーニング', 'round'], ['ラーメン', 'pop'], ['駐車場', 'heavy'], ['不動産', 'heavy'], ['止まれ', 'road'], ['三宮駅前', 'ud']]) assert.equal(signKind(s), k, s);
});
test('字體字串帶大小，沒有瀏覽器時也不出錯', () => {
  assert.match(signFont('brush', 40, '酒'), /^700 40px "sign-brush-0"/); assert.match(signFamily('brush', '陷落'), /serif/);
  assert.equal(chapterCard('第 1 章　陷落', 'FALLEN CITY'), null); hideCard(); assert.equal(titleShowing(), false);
});
test('章號與章名分開，地點名沒有章號', () => {
  assert.deepEqual(splitTitle('第 2 章　封鎖線'), { no: 2, name: '封鎖線' }); assert.deepEqual(splitTitle('CHAPTER 7　突破'), { no: 7, name: '突破' });
  assert.deepEqual(splitTitle('北野異人館街'), { no: 0, name: '北野異人館街' });
  assert.match(titleHTML({ no: 2, name: '封鎖線' }), /第二章[\s\S]*封鎖線/); assert.match(titleHTML({ no: 0, name: '北野', en: 'A<B' }), /北野[\s\S]*A&lt;B/);
  assert.deepEqual([1, 10, 11, 20, 21].map(han), ['一', '十', '十一', '二十', '二十一']);
});
