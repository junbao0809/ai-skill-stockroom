#!/usr/bin/env node
/**
 * 打包静态站点到 _site/ —— 只输出真正要发布的文件，
 * 不把 scripts/、.github/、.workbuddy/ 这些带上去。
 *
 * 用法：node scripts/build.mjs
 */

import { cp, rm, mkdir, stat, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_site');

const ENTRIES = ['index.html', 'assets', 'data', '.nojekyll'];

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  for (const name of ENTRIES) {
    const src = path.join(ROOT, name);
    try {
      await stat(src);
    } catch {
      console.warn(`  跳过（不存在）: ${name}`);
      continue;
    }
    await cp(src, path.join(OUT, name), { recursive: true });
  }

  // 数据文件是站点的心脏，缺了就别发布
  for (const required of ['data/skills.js', 'data/skills.json']) {
    try {
      await stat(path.join(OUT, required));
    } catch {
      console.error(`✗ 缺少 ${required}，请先执行 node scripts/fetch.mjs`);
      process.exit(1);
    }
  }

  // README 分片目录
  let shards = 0;
  try {
    const files = await readdir(path.join(OUT, 'data', 'readmes'));
    shards = files.filter((f) => f.endsWith('.js')).length;
  } catch {
    console.error('✗ 缺少 data/readmes/ 分片目录，请先执行 node scripts/fetch.mjs');
    process.exit(1);
  }

  console.log(`✓ 构建完成：_site/（index.html + assets + data，README 分片 ${shards} 个）`);
}

main().catch((e) => {
  console.error('构建失败：', e);
  process.exit(1);
});
