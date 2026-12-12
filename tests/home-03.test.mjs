import test from 'node:test';
import assert from 'node:assert/strict';
import {groupPosts, pageFor, formatDate} from '../site/assets/js/home-03.mjs';

for (const [count,total,last] of [[0,0,0],[10,1,10],[11,2,1],[20,2,10],[21,3,1]]) {
  test('page boundaries for ' + count, () => {
    const posts = Array.from({length:count}, (_,i) => i);
    const end = pageFor(posts, 99);
    assert.equal(end.total,total);
    assert.equal(end.page,total || 1);
    assert.equal(end.items.length,last);
    assert.deepEqual(end.items,posts.slice(Math.max(0,count-last)));
    assert.deepEqual(pageFor(posts,-1).items,posts.slice(0,10));
  });
}
test('preserve source order and isolate categories', () => {
  const posts = Array.from({length:44}, (_,i) => ({category:i%2?'review':'author',slug:String(i),publishedAt:'2026-12-12'}));
  const groups = groupPosts(posts);
  assert.deepEqual(groups.wishlist,[]);
  assert.equal(pageFor(groups.review,2).items[0],posts[21]);
  assert.equal(pageFor(groups.author,3).items[0],posts[40]);
  assert.deepEqual(groups.review,posts.filter(p=>p.category==='review'));
});
test('display calendar date without timezone shifts', () => {
  assert.equal(formatDate('2026-12-12'),'2026.12.12');
});
