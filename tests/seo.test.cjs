const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const origin = 'https://harshnagoriya.dev';
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const tags = (html, tag) => [...html.matchAll(new RegExp('<' + tag + '\\b[^>]*>', 'gi'))].map(m => m[0]);
const attr = (tag, name) => tag.match(new RegExp('\\b' + name + '\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]', 'i'))?.[1];
const meta = (html, name) => tags(html, 'meta').filter(t => attr(t, 'name') === name);
const canonical = html => tags(html, 'link').filter(t => attr(t, 'rel') === 'canonical').map(t => attr(t, 'href'));
const sitemap = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const targetFile = url => {
  const pathname = decodeURIComponent(url.pathname);
  const file = path.join(root, pathname);
  return pathname.endsWith('/') ? path.join(file, 'index.html') : file;
};

test('sitemap contains only unique indexable HTML canonicals', () => {
  assert.equal(new Set(sitemap).size, sitemap.length);
  for (const loc of sitemap) {
    const url = new URL(loc);
    assert.equal(url.origin, origin, loc);
    assert.equal(url.search + url.hash, '', loc);
    assert.ok(url.pathname.endsWith('/'), loc);
    const html = fs.readFileSync(targetFile(url), 'utf8');
    assert.deepEqual(canonical(html), [loc], loc);
    assert.ok(!meta(html, 'robots').some(t => /\bnoindex\b/i.test(attr(t, 'content') ?? '')), loc);
    assert.ok(!tags(html, 'meta').some(t => attr(t, 'http-equiv')?.toLowerCase() === 'refresh'), loc);
    const og = tags(html, 'meta').find(t => attr(t, 'property') === 'og:url');
    assert.equal(attr(og ?? '', 'content'), loc, loc);
  }
  assert.ok(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
});

test('canonical pages link to existing local paths, not legacy HTML or PDF aliases', () => {
  for (const loc of sitemap) {
    const html = fs.readFileSync(targetFile(new URL(loc)), 'utf8');
    for (const a of tags(html, 'a')) {
      const href = attr(a, 'href');
      if (!href || href.startsWith('#')) continue;
      const url = new URL(href, loc);
      if (url.origin !== origin) continue;
      assert.ok(fs.existsSync(targetFile(url)), loc + ' -> ' + href);
      if (url.pathname.endsWith('.html') || url.pathname.startsWith('/assets/papers/')) {
        assert.fail(loc + ' links to a legacy URL: ' + href);
      }
      if (url.pathname.endsWith('/')) assert.ok(sitemap.includes(origin + url.pathname), loc + ' -> ' + href);
    }
  }
});

test('each local citation PDF exists and matches the research index link', () => {
  const links = new Set(tags(read('research/index.html'), 'a').map(t => attr(t, 'href')).filter(Boolean).map(h => new URL(h, origin + '/research/').href));
  for (const loc of sitemap.filter(u => u.startsWith(origin + '/research/') && u !== origin + '/research/')) {
    const html = fs.readFileSync(targetFile(new URL(loc)), 'utf8');
    for (const tag of meta(html, 'citation_pdf_url')) {
      const pdf = new URL(attr(tag, 'content'));
      assert.equal(pdf.origin, origin, loc);
      assert.ok(fs.existsSync(targetFile(pdf)), pdf.href);
      assert.ok(links.has(pdf.href), 'Research index does not link to citation PDF: ' + pdf.href);
    }
  }
});
