import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTrendsRss, isSafe } from '../src/trends.js';
import { estimateWordTimes } from '../src/voice.js';

const xml = `<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss" version="2.0"><channel>
<item><title>isro launch</title><ht:approx_traffic>200K+</ht:approx_traffic>
<ht:news_item><ht:news_item_title>ISRO launches new satellite</ht:news_item_title><ht:news_item_url>https://example.com/a</ht:news_item_url><ht:news_item_source>Example</ht:news_item_source></ht:news_item>
<ht:news_item><ht:news_item_title>Second story</ht:news_item_title><ht:news_item_url>https://example.com/b</ht:news_item_url><ht:news_item_source>Ex</ht:news_item_source></ht:news_item></item>
<item><title>actor died</title><ht:approx_traffic>1M+</ht:approx_traffic></item>
</channel></rss>`;

test('parses trends RSS', () => {
  const t = parseTrendsRss(xml);
  assert.equal(t.length, 2);
  assert.equal(t[0].title, 'isro launch');
  assert.equal(t[0].traffic, 200000);
  assert.equal(t[0].news.length, 2);
  assert.equal(t[1].traffic, 1000000);
  assert.equal(t[1].news.length, 0);
});

test('filters unsafe topics', () => {
  const [a, b] = parseTrendsRss(xml);
  assert.equal(isSafe(a), true);
  assert.equal(isSafe(b), false);
});

test('word times cover the segment', () => {
  const w = estimateWordTimes('Hello there big world', 2);
  assert.equal(w.length, 4);
  assert.equal(w[0].start, 0);
  assert.ok(Math.abs(w[3].end - 2) < 1e-9);
});
