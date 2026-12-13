// Cloudflare Workers compatibility guards ported from git-github.com-your-org-your-repo (d8b4c08 / 5d70d3b).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { getRequestIp } from '../src/lib/admin/visitorIntel.ts';
import { KNOWLEDGE_BASE } from '../src/lib/chat/knowledgeBase.generated.ts';

test('ip: cf-connecting-ip wins over a client-supplied x-forwarded-for', () => {
  const headers = new Headers({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 203.0.113.7' });
  assert.equal(getRequestIp(headers), '203.0.113.7');
});

test('ip: falls back to the first x-forwarded-for hop, then x-real-ip, then null', () => {
  assert.equal(getRequestIp(new Headers({ 'x-forwarded-for': ' 198.51.100.4 , 10.0.0.1' })), '198.51.100.4');
  assert.equal(getRequestIp(new Headers({ 'x-real-ip': '192.0.2.9' })), '192.0.2.9');
  assert.equal(getRequestIp(new Headers()), null);
  assert.equal(getRequestIp(new Headers({ 'cf-connecting-ip': '   ' })), null);
});

test('knowledge base: bundled copy is present and in sync with knowledge-base/*.md', () => {
  const root = path.resolve(import.meta.dirname, '..', 'knowledge-base');
  let fileCount = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) {
        fileCount++;
        // Every source file's first line must appear in the bundle; a stale bundle fails here.
        const firstLine = readFileSync(full, 'utf-8').trim().split('\n')[0];
        assert.ok(KNOWLEDGE_BASE.includes(firstLine), `missing from bundle: ${path.relative(root, full)}`);
      }
    }
  };
  walk(root);
  assert.ok(fileCount > 0);
  assert.equal(KNOWLEDGE_BASE.split('\n\n---\n\n').length, fileCount);
});
