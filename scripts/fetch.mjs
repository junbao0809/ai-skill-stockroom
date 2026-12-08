#!/usr/bin/env node
/**
 * Skills House —— 数据抓取器
 *
 * 从 GitHub 抓取 AI 相关开源项目（技能包 / MCP / 框架 / 应用 / 模型 / 工具），生成 data/skills.json。
 *
 * 用法：
 *   node scripts/fetch.mjs                               # 默认
 *   node scripts/fetch.mjs --limit 150 --min-stars 200
 *   GITHUB_TOKEN=xxx node scripts/fetch.mjs              # 带 token 额度更宽松
 *
 * 数据来源：
 *   - 仓库元数据：GitHub Search API（未认证 10 次/分钟）
 *   - README：raw.githubusercontent.com（不计入 API 额度）
 */

import { writeFile, mkdir, rm, readFile, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'data', 'skills.json');

const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const LIMIT = Math.max(0, Number(argOf('limit', 0))); // 0 表示不设总收录上限
const MIN_STARS = Number(argOf('min-stars', 100));
const MAX_QUERIES = Number(argOf('queries', 0)); // 调试用：只跑前 N 个查询
const PAGES = Number(argOf('pages', 2)); // 每个查询翻几页（每页 100 条）

const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'skills-house',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

/** 多 topic 覆盖整个 AI 生态，不只看 skills */
const QUERIES = [
  'topic:agent-skills',
  'topic:claude-skills',
  'topic:ai-skills',
  'topic:llm-skills',
  'topic:ai-agents',
  'topic:llm',
  'topic:rag',
  'topic:mcp-server',
  'topic:mcp',
  'topic:agent',
  'topic:generative-ai',
  'topic:chatbot',
  'topic:prompt-engineering',
  'topic:llmops',
  'topic:ai-agent',
  'topic:llm-inference',
  'topic:vector-database',
  'topic:embeddings',
  'topic:fine-tuning',
  'topic:text-to-speech',
  'topic:speech-recognition',
  'topic:diffusion-models',
  'topic:openai',
  'topic:langchain',
  'topic:llm-app',
  'topic:agent-framework',
  'topic:ai-tools',
  'topic:claude-code',
  'topic:multimodal',
  'topic:reasoning-model',
];

const TYPE_LABEL = {
  skill: '技能包',
  mcp: 'MCP 服务',
  framework: '框架 / SDK',
  app: 'AI 应用',
  model: '模型',
  tool: '工具',
};

/** 类型判定：名称 > 描述 > 标签 加权打分，得分最高者胜；同分按数组顺序 */
const TYPE_SIGNALS = [
  ['skill', /(skill)/i, 4, 3, 1],
  ['mcp', /(\bmcp\b|model context protocol)/i, 4, 1, 1],
  ['framework', /(framework|sdk|library|orchestrat|runtime|toolchain|api wrapper|multi-?agent)/i, 3, 2, 1],
  ['app', /(app\b|application|interface|\bchat|client|desktop|studio|platform|workspace|dashboard|\bui\b|clone)/i, 3, 2, 1],
  ['model', /(\bmodel|weights|inference|fine-?tun|quantiz|training|diffusion|transformer)/i, 3, 2, 1],
  ['tool', /(cli|tool|plugin|extension|proxy|gateway|crawl|scrap|monitor|observ|manager)/i, 3, 2, 1],
];

/** 关键词判不准的头部项目，人工定类型 */
const TYPE_OVERRIDE = {
  'langchain-ai/langchain': 'framework',
  'langchain-ai/langgraph': 'framework',
  'run-llama/llama_index': 'framework',
  'crewaiinc/crewai': 'framework',
  'foundationagents/metagpt': 'framework',
  'significant-gravitas/autogpt': 'framework',
  'openhands/openhands': 'app',
  'infiniflow/ragflow': 'app',
  'microsoft/playwright-mcp': 'mcp',
  'github/github-mcp-server': 'mcp',
  'upstash/context7': 'mcp',
  'modelcontextprotocol/python-sdk': 'framework',
  'modelcontextprotocol/typescript-sdk': 'framework',
  'langgenius/dify': 'app',
  'n8n-io/n8n': 'app',
  'open-webui/open-webui': 'app',
  'librechat-ai/librechat': 'app',
  'cherryhq/cherry-studio': 'app',
  'chatboxai/chatbox': 'app',
  'lobehub/lobehub': 'app',
  'mintplex-labs/anything-llm': 'app',
  'activepieces/activepieces': 'app',
  'langflow-ai/langflow': 'app',
  'ollama/ollama': 'model',
  'vllm-project/vllm': 'model',
  'mudler/localai': 'model',
  'huggingface/transformers': 'framework',
  'unslothai/unsloth': 'framework',
  'hiyouga/llamafactory': 'framework',
  'aaif-goose/goose': 'app',
  'agentscope-ai/agentscope': 'framework',
  'browser-use/browser-use': 'framework',
  'agno-agi/agno': 'framework',
};

const LICENSE_MAP = {
  mit: 'permissive',
  'apache-2.0': 'permissive',
  'bsd-2-clause': 'permissive',
  'bsd-3-clause': 'permissive',
  '0bsd': 'permissive',
  isc: 'permissive',
  unlicense: 'permissive',
  'cc0-1.0': 'permissive',
  wtfpl: 'permissive',
  'mpl-2.0': 'conditional',
  'epl-2.0': 'conditional',
  'lgpl-2.1': 'conditional',
  'lgpl-3.0': 'conditional',
  'gpl-2.0': 'conditional',
  'gpl-3.0': 'conditional',
  'agpl-3.0': 'conditional',
  'cc-by-4.0': 'conditional',
  'cc-by-sa-4.0': 'conditional',
  'cc-by-nc-4.0': 'noncommercial',
  'cc-by-nc-sa-4.0': 'noncommercial',
  'cc-by-nc-nd-4.0': 'noncommercial',
};

/** 教程 / 面试题 / 书 / 导航站：不是可运行的项目 */
const NOT_A_PROJECT =
  /(教程|面试|面经|课程|cookbook|tutorial|course|bootcamp|roadmap|cheatsheet|interview|handbook|从零开始|学习笔记|for[- ]beginners|from[- ]scratch|best[- ]practice|\bbook\b|\bguide\b|leaked|leaks|awesome[- ]list)/i;

/** 人工白名单：描述不典型但确实是核心项目 */
const FORCE_INCLUDE = ['obra/superpowers'];

/** 人工剔除：topic 命中但与 AI 项目无关 */
const BLOCKLIST = new Set([
  'alibaba/nacos',
  'pascalorg/editor',
  'gosom/google-maps-scraper',
  'ikaijua/awesome-aitools',
  'google/elephant-goldfish-model',
  'ashishpatel26/500-ai-agents-projects',
  'freestylefly/awesome-gpt-image-2',
  'thedaviddias/front-end-checklist',
  'shareai-lab/learn-claude-code',
  'budtmo/docker-android',
  'evil0ctal/douyin_tiktok_download_api',
]);

/** 关键词 → 分类 */
const CATEGORIES = [
  ['coding', /(code|coding|refactor|debug|test\b|developer|engineer|devops|programming|review|sdk|cli)/i],
  ['design', /(design|ui\b|ux\b|figma|css|typography|diagram|visual|layout|frontend)/i],
  ['writing', /(writing|writer|documentation|docs\b|blog|copywrit|content|translat|humaniz)/i],
  ['data', /(data\b|sql|analytic|scrap|crawl|paper|research|science|scientific|knowledge|rag\b|embedding|vector)/i],
  ['security', /(security|pentest|threat|cyber|vulnerab|audit)/i],
  ['media', /(video|image|audio|music|voice|3d\b|animation|photo|diffusion)/i],
  ['productivity', /(productivity|notion|obsidian|calendar|email|office|excel|slide|workflow|automation)/i],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 带超时的 fetch，避免个别请求挂死整个抓取 */
async function fetchT(url, opts = {}, ms = 12000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ac.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function gh(url, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res;
    try {
      res = await fetchT(url, { headers: HEADERS }, 20000);
    } catch {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 403 || res.status === 429) {
      const reset = res.headers.get('x-ratelimit-reset');
      const wait = reset ? Number(reset) * 1000 - Date.now() + 1200 : 5000 * (attempt + 1);
      console.warn(`    限流，等待 ${Math.max(3, Math.round(wait / 1000))}s…`);
      await sleep(Math.min(Math.max(wait, 3000), 70000));
      continue;
    }
    if (res.status === 422) return { items: [] };
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`GitHub API 请求在 ${retries + 1} 次尝试后仍失败: ${url}`);
}

async function searchAll() {
  const seen = new Map();
  const list = MAX_QUERIES > 0 ? QUERIES.slice(0, MAX_QUERIES) : QUERIES;
  for (const q of list) {
    let added = 0;
    for (let page = 1; page <= PAGES; page++) {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
        q
      )}&sort=stars&order=desc&per_page=100&page=${page}`;
      try {
        const data = await gh(url);
        const items = data.items || [];
        if (!items.length) break;
        for (const it of items) {
          if (!it.full_name) continue;
          const key = it.full_name.toLowerCase();
          if (!seen.has(key)) {
            seen.set(key, it);
            added++;
          }
        }
        if (items.length < 100) break; // 没有下一页了
      } catch (e) {
        throw new Error(`抓取查询 ${q} 第 ${page} 页失败，停止本次更新以保留现有数据: ${e.message}`);
      }
      await sleep(6300); // 搜索接口限流严格（未认证 10 次/分钟）
    }
    console.log(`  ${q.padEnd(28)} p1-${PAGES} → +${added}`);
    await sleep(6300);
  }
  return [...seen.values()];
}

const README_CANDIDATES = ['README.md', 'readme.md'];
const README_CAP = 12000; // 单个语言版本最多保留多少字

/**
 * raw.githubusercontent.com 在部分网络下会超时，这里做镜像兜底：
 * 直连两次失败后，本次运行剩下的请求都走代理镜像。
 */
let rawFails = 0;
const PROXIES = [
  (u) => u,
  (u) => `https://ghproxy.net/${u}`,
  (u) => `https://gh-proxy.com/${u}`,
];

async function fetchRawUrl(url, ms = 8000) {
  const order = rawFails >= 2 ? PROXIES.slice(1) : PROXIES;
  for (const wrap of order) {
    try {
      const res = await fetchT(wrap(url), { headers: { 'User-Agent': 'skills-house' } }, ms);
      if (res.ok) {
        if (wrap === PROXIES[0]) rawFails = 0;
        return res;
      }
      if (wrap === PROXIES[0] && res.status !== 404) rawFails++;
    } catch {
      if (wrap === PROXIES[0]) rawFails++;
    }
  }
  return null;
}

async function fetchReadme(fullName, defaultBranch, attempts = 2) {
  for (let a = 0; a < attempts; a++) {
    for (const branch of [...new Set([defaultBranch, 'main'].filter(Boolean))]) {
      for (const file of README_CANDIDATES) {
        const res = await fetchRawUrl(
          `https://raw.githubusercontent.com/${fullName}/${branch}/${file}`,
          10000
        );
        if (!res) continue;
        try {
          const text = await res.text();
          if (text && text.trim().length > 60) return text;
        } catch {
          /* ignore */
        }
      }
    }
    if (a < attempts - 1) await sleep(500);
  }
  return '';
}

async function fetchDefaultReadme(fullName) {
  const entry = await gh(`https://api.github.com/repos/${fullName}/readme`);
  if (!entry?.download_url) return '';
  const response = await fetchRawUrl(entry.download_url, 10000);
  return response ? (await response.text()).trim() : '';
}

/* ---------------- README 多语言 ---------------- */

const LANG_LABEL = {
  en: 'English',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
};

/** 常见本地化 README 文件名；链接里发现的其他名字也会被采用 */
const LOCALE_CANDIDATES = [
  ['README.zh-CN.md', 'zh'],
  ['README.zh.md', 'zh'],
  ['README_zh.md', 'zh'],
  ['README.cn.md', 'zh'],
  ['README.ja.md', 'ja'],
  ['README.ko.md', 'ko'],
  ['README.ru.md', 'ru'],
  ['README.pt-BR.md', 'pt'],
];

/** 按字符占比判断正文语言（用于给默认 README 打标） */
function detectLang(text) {
  const len = text.length || 1;
  const count = (re) => (text.match(re) || []).length;
  if (count(/[\u3040-\u30ff]/g) / len > 0.015) return 'ja';
  if (count(/[\uac00-\ud7af]/g) / len > 0.015) return 'ko';
  if (count(/[\u4e00-\u9fa5]/g) / len > 0.04) return 'zh';
  if (count(/[\u0400-\u04ff]/g) / len > 0.08) return 'ru';
  return 'en';
}

/** 从默认 README 里找 "中文 / English" 之类的语言切换链接 */
function findLocaleLinks(readme) {
  const out = new Map();
  const re = /\]\(([^)\s]*README[^)\s]*?\.(?:md|markdown))(?:#[^)]*)?\)/gi;
  for (const m of readme.matchAll(re)) {
    const file = m[1]
      .replace(/^\.?\//, '')
      .replace(/^https?:\/\/github\.com\/[^/]+\/[^/]+\/(?:blob|raw)\/[^/]+\//i, '')
      .split(/[?#]/)[0];
    if (!file || /^readme\.(md|markdown)$/i.test(file)) continue;
    const lower = file.toLowerCase();
    if (/zh|cn|中文/.test(lower)) out.set(file, 'zh');
    else if (/ja|jp/.test(lower)) out.set(file, 'ja');
    else if (/ko|kr/.test(lower)) out.set(file, 'ko');
    else if (/ru/.test(lower)) out.set(file, 'ru');
    else if (/es/.test(lower)) out.set(file, 'es');
    else if (/fr/.test(lower)) out.set(file, 'fr');
    else if (/de/.test(lower)) out.set(file, 'de');
    else if (/pt/.test(lower)) out.set(file, 'pt');
  }
  return [...out.entries()];
}

/** 拉取一个特定文件（用于本地化 README） */
async function fetchRaw(fullName, branch, file, ms = 6000) {
  const safeBranch = encodeURIComponent(branch).replace(/%2F/gi, '/');
  const safeFile = file.split('/').map(encodeURIComponent).join('/');
  const res = await fetchRawUrl(`https://raw.githubusercontent.com/${fullName}/${safeBranch}/${safeFile}`, ms);
  if (!res) return '';
  try {
    const text = await res.text();
    return text && text.trim().length > 0 ? text : '';
  } catch {
    return '';
  }
}

/**
 * 抓取仓库的多语言 README，返回 { map, codes, primary }
 * 同时读取仓库根目录文件清单，发现没有在 README 正文里列出的翻译文件。
 */
function readmeLocale(file) {
  const basename = file.split('/').pop();
  const stem = basename.replace(/\.(md|markdown)$/i, '').replace(/^readme/i, '').replace(/^[._-]+/, '');
  const aliases = {
    cn: 'zh', zh: 'zh', chinese: 'zh', jp: 'ja', ja: 'ja', japanese: 'ja', kr: 'ko', ko: 'ko', korean: 'ko',
    english: 'en', russian: 'ru', spanish: 'es', french: 'fr', german: 'de', portuguese: 'pt',
  };
  const supported = new Set(['zh', 'en', 'ja', 'ko', 'ru', 'es', 'fr', 'de', 'pt', 'it', 'tr', 'vi', 'id', 'ar', 'th', 'pl', 'nl', 'uk', 'fa', 'he', 'hi']);
  const localeFrom = (value) => {
    const parts = value.toLowerCase().replace(/_/g, '-').split('-').filter(Boolean);
    if (!parts.length) return '';
    const base = aliases[parts[0]] || parts[0];
    if (!supported.has(base)) return '';
    const region = parts.find((part, index) => index > 0 && (part.length === 2 || /^\d{3}$/.test(part)));
    if (base === 'zh') {
      if (parts.includes('tw') || parts.includes('hk') || parts.includes('mo') || parts.includes('hant')) return 'zh-TW';
      if (parts.includes('cn') || parts.includes('sg') || parts.includes('hans')) return 'zh-CN';
    }
    if (base === 'pt' && parts.includes('br')) return 'pt-BR';
    if (region) return `${base}-${region.toUpperCase()}`;
    return base;
  };
  if (stem) {
    const locale = localeFrom(stem);
    if (locale) return locale;
  } else {
    for (const segment of file.toLowerCase().split('/').reverse()) {
      const locale = localeFrom(segment);
      if (locale) return locale;
    }
  }
  return '';
}

async function fetchReadmeSet(fullName, branch, mainReadme, repo) {
  const set = {};
  if (mainReadme) set[detectLang(mainReadme)] = mainReadme;

  const linked = findLocaleLinks(mainReadme || '');
  const queue = new Map(linked.map(([file, lang]) => [file.toLowerCase(), [file, lang || readmeLocale(file)]]));
  let filesIndex = [];
  try {
    if (!branch) throw new Error('default branch is required for recursive tree lookup');
    const tree = await gh(`https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    if (Array.isArray(tree.tree)) {
      filesIndex = tree.tree.filter((entry) => entry.type === 'blob').map((entry) => ({ ...entry, download_url: '' }));
      if (tree.truncated) console.warn(`    仓库文件树被 GitHub 截断 ${fullName}`);
    }
  } catch (error) {
    console.warn(`    递归文件树不可用 ${fullName}: ${error.message}`);
  }
  if (!filesIndex.length) {
    try {
      const listing = await gh(`https://api.github.com/repos/${fullName}/contents`);
      if (Array.isArray(listing)) filesIndex = listing.filter((entry) => entry.type === 'file');
    } catch (error) {
      console.warn(`    README 文件清单不可用 ${fullName}: ${error.message}`);
      if (!branch) throw new Error(`刷新多语言 README 需要 GitHub 文件清单：${fullName}`);
    }
  }
  const readmeFiles = filesIndex
    .map((entry) => entry.path || entry.name || '')
    .filter((file) => /(^|\/)readme(?:[._-].+)?\.(md|markdown)$/i.test(file) || /(^|\/)readme\.(md|markdown)$/i.test(file))
    .sort((a, b) => a.split('/').length - b.split('/').length);
  for (const file of readmeFiles) {
    const lang = readmeLocale(file);
    if (lang) queue.set(file.toLowerCase(), [file, lang]);
  }
  if (!readmeFiles.length && !linked.length) {
    for (const [file, lang] of LOCALE_CANDIDATES) queue.set(file.toLowerCase(), [file, lang]);
  }

  const entriesByPath = new Map(filesIndex.map((entry) => [(entry.path || entry.name || '').toLowerCase(), entry]));
  const candidates = [...queue.values()]
    .filter(([file, lang]) => lang && !/(^|\/)readme\.md$/i.test(file))
    .sort(([a], [b]) => a.split('/').length - b.split('/').length);
  const results = await Promise.all(candidates.map(async ([file, lang]) => {
    const downloadUrl = entriesByPath.get(file.toLowerCase())?.download_url;
    let text = '';
    if (downloadUrl) {
      const response = await fetchRawUrl(downloadUrl, 6000);
      if (response) text = (await response.text()).trim();
    } else if (branch) text = await fetchRaw(fullName, branch, file);
    return text ? [lang, text] : null;
  }));

  for (const r of results) {
    if (!r) continue;
    const [lang, text] = r;
    if (!set[lang]) set[lang] = text;
  }

  // 语言排序：默认语言在前，然后中/日/韩优先
  const order = ['zh', 'en', 'ja', 'ko', 'ru', 'es', 'fr', 'de', 'pt'];
  const primary = mainReadme ? detectLang(mainReadme) : 'en';
  const codes = Object.keys(set).sort((a, b) => {
    if (a === primary) return -1;
    if (b === primary) return 1;
    const rank = (code) => { const index = order.indexOf(code); return index < 0 ? order.length : index; };
    return rank(a) - rank(b);
  });

  return { map: set, codes, primary };
}

function classifyType(repo) {
  const name = repo.name.toLowerCase();
  const desc = (repo.description || '').toLowerCase();
  const topics = (repo.topics || []).join(' ').toLowerCase();

  const override = TYPE_OVERRIDE[repo.full_name.toLowerCase()];
  if (override) return override;

  let best = 'tool';
  let bestScore = 0;
  for (const [type, re, wName, wDesc, wTopic] of TYPE_SIGNALS) {
    let score = 0;
    if (re.test(name)) score += wName;
    if (re.test(desc)) score += wDesc;
    if (re.test(topics)) score += wTopic;
    // 描述里明确写了「MCP server / Model Context Protocol」才算 MCP 项目
    if (type === 'mcp' && /(mcp server|model context protocol server)/i.test(desc)) score += 3;
    if (score > bestScore) {
      bestScore = score;
      best = type;
    }
  }
  return bestScore ? best : 'tool';
}

/** 判断是否值得收录：可运行的项目，而非教程 / 导航站 */
function keepRepo(repo) {
  const name = repo.name.toLowerCase();
  const desc = repo.description || '';
  const hay = `${name} ${desc} ${(repo.topics || []).join(' ')}`.toLowerCase();

  if (NOT_A_PROJECT.test(`${name} ${desc}`)) return false;
  // 纯 awesome 列表（非技能/代理相关）不收
  if (/^awesome[-_]/i.test(repo.name) && !/skill/.test(hay)) return false;

  // 只认名称/描述里的 AI 信号；仅靠 topic 蹭热度的仓库（netdata、python-telegram-bot 之类）不算
  const AI_HINT =
    /(\bai\b|ai-|llm|gpt|agent|model|prompt|rag\b|mcp\b|openai|anthropic|claude|gemini|copilot|chatbot|transformer|diffusion|embedding|inference|fine-?tun|multimodal|skill|neural|langchain)/i;
  return AI_HINT.test(`${name} ${desc}`);
}

/** 卸载/删除类命令不能出现在「安装步骤」里 */
const DANGEROUS_CMD = /(uninstall|--uninstall|\bremove\b|\breset\b|rm -rf|rm -r |del |卸载|删除)/i;

const CMD_START =
  /^[$#>]?\s*(?:\/|npm |npx |pnpm |yarn |bun |pip3? |pipx |uv |uvx |git clone|git submodule|brew |curl |wget |claude |codex |docker|docker-compose|make |cp -r|cp |mkdir |cd |ln -s|python3? |node |gem |cargo |go install|winget |gh |export |echo )/;

const cleanText = (s) =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** 抽安装步骤：优先匹配「安装 / Install / Quick start」章节，按原文顺序保留命令与说明 */
function extractInstall(readme) {
  if (!readme) return { anchor: '', steps: [], methods: [] };

  const lines = readme.replace(/\r\n/g, '\n').split('\n');
  const headingRe = /^(#{1,4})\s+(.*)$/;
  const installRe =
    /(install|installation|setup|set ?up|quick ?start|get ?started|getting started|使用|安装|部署|快速开始|上手|运行)/i;
  const skipRe =
    /(contribut|license|licence|acknowledg|star history|changelog|table of contents|目录|致谢|贡献|许可|uninstall|un-install|remove|reset|卸载|删除|移除|重置|upgrad|migrat|升级|迁移|troubleshoot|faq|known issue)/i;

  const sections = [];
  let cur = null;
  for (const line of lines) {
    const m = line.match(headingRe);
    if (m) {
      if (cur) sections.push(cur);
      cur = { level: m[1].length, title: cleanText(m[2]), body: [] };
    } else if (cur) cur.body.push(line);
  }
  if (cur) sections.push(cur);

  const candidates = sections
    .filter((s) => installRe.test(s.title) && !skipRe.test(s.title))
    .filter((s) => s.body.join('').trim().length > 15)
    .map((s, idx) => {
      const t = s.title.toLowerCase();
      let score = (10 - s.level) * 2;
      if (/install|安装/.test(t)) score += 14;
      if (/quick ?start|get ?started|快速开始/.test(t)) score += 11;
      if (/setup|部署|配置/.test(t)) score += 6;
      if (/usage|使用|上手|运行/.test(t)) score += 3;
      if (s.title.length > 42) score -= 8; // 长标题多为某个具体小节
      if (/windows|macos|linux|wsl|troubleshoot|faq|note|问题|排错/i.test(t)) score -= 12;
      if (/uninstall|remove|reset|卸载|删除|重置|upgrad|migrat/i.test(t)) score -= 40;
      return { ...s, score, idx };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const build = (body) => {
    const steps = [];
    let inFence = false;
    let para = [];

    const flushPara = () => {
      if (!para.length) return;
      const text = cleanText(para.join(' '));
      para = [];
      if (!text || text.length < 10) return;
      if (steps.filter((s) => s.type === 'text').length >= 3) return;
      const v = text.length > 150 ? text.slice(0, 148).trimEnd() + '…' : text;
      if (steps.some((s) => s.type === 'text' && s.value === v)) return;
      steps.push({ type: 'text', value: v });
    };

    for (const raw of body.split('\n')) {
      if (/^\s*```/.test(raw)) {
        flushPara();
        inFence = !inFence;
        continue;
      }
      const line = raw.trim();
      if (!line) {
        flushPara();
        continue;
      }

      if (inFence) {
        if (/^(\/\/|#\s|REM\b)/i.test(line) && !/^#\s*\w+\s+install/i.test(line)) continue;
        const v = cleanText(line);
        if (v.length > 1 && v.length < 180 && !DANGEROUS_CMD.test(v) && !steps.some((s) => s.value === v)) {
          steps.push({ type: 'cmd', value: v });
        }
        continue;
      }

      if (CMD_START.test(line)) {
        flushPara();
        const v = cleanText(line).replace(/^[$#>]\s*/, '');
        if (v.length > 2 && v.length < 180 && !DANGEROUS_CMD.test(v) && !steps.some((s) => s.value === v)) {
          steps.push({ type: 'cmd', value: v });
        }
        continue;
      }

      if (/^(\||-{3,}|={3,}|<)/.test(line)) {
        flushPara();
        continue;
      }

      // 列表项自成一段
      if (/^([-*+]|\d+\.)\s+/.test(line)) {
        flushPara();
        para.push(line.replace(/^([-*+]|\d+\.)\s+/, ''));
        flushPara();
        continue;
      }

      para.push(line);
    }
    flushPara();

    return steps.slice(0, 9);
  };

  let anchor = '';
  let steps = [];
  for (const c of candidates) {
    const built = build(c.body.join('\n'));
    if (built.length >= 2) {
      anchor = c.title;
      steps = built;
      break;
    }
  }

  if (!steps.length) {
    // 兜底：全文中按出现顺序找命令行
    const found = [];
    for (const raw of lines) {
      const line = raw.trim().replace(/^[$#>]\s*/, '');
      if (CMD_START.test(line)) {
        const v = cleanText(line);
        if (v.length > 3 && v.length < 180 && !DANGEROUS_CMD.test(v) && !found.includes(v)) found.push(v);
      }
      if (found.length >= 5) break;
    }
    steps = found.map((v) => ({ type: 'cmd', value: v }));
    if (steps.length) anchor = 'README 中的命令';
  }

  const methods = [];
  const blob = steps.map((s) => s.value).join('\n');
  const methodRules = [
    ['Claude 插件', /\/plugin|marketplace add|claude plugin/i],
    ['npx', /\bnpx\b/],
    ['npm', /\bnpm (i|install)\b/],
    ['pnpm', /\bpnpm\b/],
    ['git clone', /git clone/],
    ['pip', /\bpip3? install|uv pip\b/],
    ['uvx', /\buvx\b/],
    ['brew', /\bbrew install\b/],
    ['Docker', /\bdocker/],
    ['手动部署', /cp -r|cp \.|mkdir .*skills|~\/\.claude/],
  ];
  for (const [label, re] of methodRules) if (re.test(blob)) methods.push(label);

  return { anchor, steps, methods: methods.slice(0, 4) };
}

function classifyLicense(license, readme) {
  if (!license || !license.key) {
    const nc = /(non-?commercial|禁止商用|不可商用)/i.test(readme || '');
    return {
      level: nc ? 'noncommercial' : 'unknown',
      label: nc ? '不可商用' : '未声明许可',
      spdx: 'NOASSERTION',
      name: '无 LICENSE 文件',
    };
  }
  const key = license.key.toLowerCase();
  const level = LICENSE_MAP[key] || 'conditional';
  const label = level === 'permissive' ? '可商用' : level === 'conditional' ? '有条件商用' : '不可商用';
  return { level, label, spdx: license.spdx_id || license.key, name: license.name };
}

function commercialNote(readme) {
  const patterns = [
    /([^.\n]{0,60}non-?commercial[^.\n]{0,100})/i,
    /(禁止商用[^。\n]{0,80})/,
    /(commercial (?:use|license|usage)[^.\n]{0,110})/i,
    /(商用[^。\n]{0,80})/,
    /(licen[cs]ed under[^.\n]{0,90})/i,
  ];
  for (const p of patterns) {
    const m = readme.match(p);
    if (m) return m[1].replace(/\s+/g, ' ').trim().slice(0, 150);
  }
  return '';
}

function detectCategories(repo) {
  const blob = `${repo.name} ${repo.description || ''} ${(repo.topics || []).join(' ')}`;
  const out = [];
  for (const [key, re] of CATEGORIES) if (re.test(blob)) out.push(key);
  return out.length ? out.slice(0, 3) : ['productivity'];
}

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * 只重算「安装部署」字段，不重新联网抓取。
 * 用已有的 data/readmes/*.js 重跑 extractInstall，改了抽取规则后用这个修数据。
 */
async function reextract() {
  const data = JSON.parse(await readFile(OUT, 'utf8'));
  const dir = path.join(ROOT, 'data', 'readmes');
  let changed = 0;
  let emptied = 0;

  for (const skill of data.skills) {
    let raw;
    try {
      raw = await readFile(path.join(dir, `${skill.id}.js`), 'utf8');
    } catch {
      continue;
    }
    const i = raw.indexOf(']=');
    if (i < 0) continue;
    let langs;
    try {
      langs = JSON.parse(raw.slice(i + 2).trim().replace(/;\s*$/, ''));
    } catch {
      continue;
    }
    const primary = skill.readmePrimary && langs[skill.readmePrimary] ? skill.readmePrimary : Object.keys(langs)[0];
    const md = langs[primary] || '';
    const before = (skill.install?.steps || []).map((x) => x.value).join('|');
    const next = extractInstall(md);
    // shard 里的 README 截断在 12000 字，安装章节在后面时会抽不到，
    // 这种情况保留原有结果，不能因为截断把数据弄丢
    if (!next.steps.length && skill.install?.steps?.length) continue;
    const after = next.steps.map((x) => x.value).join('|');
    skill.install = next;
    if (before !== after) changed++;
    if (!skill.install.steps.length) emptied++;
  }

  await writeFile(OUT, JSON.stringify(data), 'utf8');
  const meta = { generatedAt: data.generatedAt, total: data.total, skills: data.skills };
  await writeFile(path.join(ROOT, 'data', 'skills.js'), `window.SKILLS_META = ${JSON.stringify(meta)};\n`, 'utf8');

  console.log(`✓ 重新抽取完成：${data.total} 个项目，${changed} 个安装步骤有变化，${emptied} 个没有可用的安装命令`);
}

/**
 * 只给「安装步骤为空」的项目回源补抓一次完整 README，重新抽取。
 * 比全量抓取快得多（只跑几十个仓库，不占用搜索额度）。
 */
async function repairInstall() {
  const data = JSON.parse(await readFile(OUT, 'utf8'));
  const targets = data.skills.filter((s) => !(s.install?.steps || []).length);
  console.log(`▸ 需要补抓安装步骤的项目：${targets.length} 个`);

  let fixed = 0;
  let n = 0;
  const queue = [...targets];
  const worker = async () => {
    while (queue.length) {
      const skill = queue.shift();
      n++;
      const md = await fetchReadme(skill.fullName, 'main');
      const install = extractInstall(md);
      if (install.steps.length) {
        skill.install = install;
        fixed++;
      }
      console.log(
        `  [${String(n).padStart(3)}/${targets.length}] ${skill.fullName} · ${
          install.steps.length ? `${install.steps.length} 步` : '仍无'
        }`
      );
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);

  await writeFile(OUT, JSON.stringify(data), 'utf8');
  const meta = { generatedAt: data.generatedAt, total: data.total, skills: data.skills };
  await writeFile(path.join(ROOT, 'data', 'skills.js'), `window.SKILLS_META = ${JSON.stringify(meta)};\n`, 'utf8');
  console.log(`\n✓ 修复完成：${fixed} 个项目补到了安装步骤`);
}

async function writeReadmeShards(readmeStore) {
  const readmeDir = path.join(ROOT, 'data', 'readmes');
  await mkdir(readmeDir, { recursive: true });
  for (const file of await readdir(readmeDir)) {
    if (file.endsWith('.js')) await unlink(path.join(readmeDir, file)).catch(() => {});
  }
  let bytes = 0;
  for (const [id, langs] of Object.entries(readmeStore)) {
    const body = `(window.__README_PARTS=window.__README_PARTS||{})[${JSON.stringify(id)}]=${JSON.stringify(langs)};\n`;
    bytes += body.length;
    await writeFile(path.join(readmeDir, `${id}.js`), body, 'utf8');
  }
  await rm(path.join(ROOT, 'data', 'readmes.js'), { force: true });
  return bytes;
}

async function refreshReadmes() {
  const data = JSON.parse(await readFile(OUT, 'utf8'));
  const readmeStore = {};
  const queue = [...data.skills];
  let done = 0;
  const worker = async () => {
    while (queue.length) {
      const skill = queue.shift();
      const shardPath = path.join(ROOT, 'data', 'readmes', `${skill.id}.js`);
      let existing = {};
      try {
        const source = await readFile(shardPath, 'utf8');
        const marker = source.indexOf(']=');
        if (marker < 0) throw new Error('invalid README shard format');
        const start = marker + 2;
        const end = source.lastIndexOf(';');
        existing = JSON.parse(source.slice(start, end));
      } catch (error) {
        throw new Error(`无法读取现有 README 分片 ${skill.fullName}: ${error.message}`);
      }
      const repo = await gh(`https://api.github.com/repos/${skill.fullName}`);
      const original = await fetchDefaultReadme(skill.fullName) || existing[skill.readmePrimary] || existing[Object.keys(existing)[0]] || '';
      const discovered = await fetchReadmeSet(skill.fullName, repo.default_branch || '', original, repo);
      const merged = { ...existing, ...discovered.map };
      const primary = skill.readmePrimary || discovered.primary || Object.keys(merged)[0] || 'en';
      for (const locale of Object.keys(discovered.map)) {
        const region = locale.match(/^([a-z]{2,3})-[A-Z]{2}$/);
        if (region && primary !== region[1]) delete merged[region[1]];
      }
      skill.readmePrimary = primary;
      skill.readmeLangs = [primary, ...Object.keys(merged).filter((code) => code !== primary)];
      skill.readmeSize = (merged[primary] || '').length;
      readmeStore[skill.id] = Object.fromEntries(Object.entries(merged).map(([code, text]) => [code, text.slice(0, README_CAP)]));
      done++;
      console.log(`  [${String(done).padStart(3)}/${data.skills.length}] ${skill.fullName} · ${skill.readmeLangs.join('+')}`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  data.generatedAt = new Date().toISOString();
  data.total = data.skills.length;
  await writeFile(OUT, JSON.stringify(data), 'utf8');
  await writeFile(path.join(ROOT, 'data', 'skills.js'), `window.SKILLS_META = ${JSON.stringify({ generatedAt: data.generatedAt, total: data.total, skills: data.skills })};\n`, 'utf8');
  const bytes = await writeReadmeShards(readmeStore);
  console.log(`\n✓ README 多语言刷新完成：${done} 个项目，${data.skills.filter((s) => s.readmeLangs.length > 1).length} 个有多个语言版本，分片 ${(bytes / 1024 / 1024).toFixed(1)} MB`);
}

async function main() {
  if (args.includes('--refresh-readmes')) {
    await refreshReadmes();
    return;
  }
  if (args.includes('--reextract')) {
    await reextract();
    return;
  }
  if (args.includes('--repair-install')) {
    await repairInstall();
    return;
  }

  console.log('▸ 搜索 GitHub…');
  const raw = await searchAll();

  // 补上白名单仓库
  for (const full of FORCE_INCLUDE) {
    if (raw.some((r) => r.full_name.toLowerCase() === full.toLowerCase())) continue;
    try {
      const repo = await gh(`https://api.github.com/repos/${full}`);
      if (repo && repo.full_name) {
        raw.push(repo);
        console.log(`  + 白名单补充 ${full}`);
      }
    } catch (e) {
      console.warn(`  白名单失败 ${full}: ${e.message}`);
    }
  }

  console.log(`▸ 去重后 ${raw.length} 个仓库`);

  const groups = {};
  for (const r of raw) {
    if (r.fork || r.archived) continue;
    if (BLOCKLIST.has(r.full_name.toLowerCase())) continue;
    if ((r.stargazers_count || 0) < MIN_STARS) continue;
    if (!keepRepo(r)) continue;
    const type = FORCE_INCLUDE.some((f) => f.toLowerCase() === r.full_name.toLowerCase())
      ? 'skill'
      : classifyType(r);
    r.__type = type;
    (groups[type] ||= []).push(r);
  }

  const picked = [];
  for (const [type, arr] of Object.entries(groups)) {
    arr.sort((a, b) => b.stargazers_count - a.stargazers_count);
    console.log(`  ${(TYPE_LABEL[type] || type).padEnd(8)} 收录 ${arr.length}`);
    picked.push(...arr);
  }

  picked.sort((a, b) => b.stargazers_count - a.stargazers_count);
  const final = LIMIT > 0 ? picked.slice(0, LIMIT) : picked;
  console.log(`▸ 最终 ${final.length} 个，抓取 README…`);

  const skills = [];
  const readmeStore = {};
  let cursor = 0;
  let done = 0;

  // 并发抓取，单仓库约 0.5-2s（走镜像时慢一些）
  const worker = async () => {
    while (true) {
      const i = cursor++;
      if (i >= final.length) return;
      const repo = final[i];
      const full = repo.full_name;
      const readme = await fetchReadme(full, repo.default_branch);
      const install = extractInstall(readme);
      const license = classifyLicense(repo.license, readme);
      const note = commercialNote(readme);
      if (note && /non-?commercial|禁止商用|不可商用/i.test(note)) license.level = 'noncommercial';

      const langs = await fetchReadmeSet(full, repo.default_branch, readme, repo);
      const id = slug(full.replace('/', '-'));
      readmeStore[id] = Object.fromEntries(
        Object.entries(langs.map).map(([code, text]) => [code, text.slice(0, README_CAP)])
      );

      skills.push({
        id,
        name: repo.name,
        fullName: full,
        owner: repo.owner?.login || full.split('/')[0],
        ownerAvatar: repo.owner?.avatar_url || '',
        url: repo.html_url,
        homepage: repo.homepage || '',
        description: repo.description || '',
        stars: repo.stargazers_count || 0,
        forks: repo.forks_count || 0,
        language: repo.language || '',
        type: repo.__type || classifyType(repo),
        topics: (repo.topics || [])
          .filter((t) => !/^(ai|skill|skills|agent|agents|llm)$/i.test(t))
          .slice(0, 5),
        categories: detectCategories(repo),
        updatedAt: repo.pushed_at,
        createdAt: repo.created_at,
        license,
        commercialNote: note,
        install,
        readmeLangs: langs.codes,
        readmePrimary: langs.primary,
        readmeSize: (readme || '').length,
      });

      done++;
      console.log(
        `  [${String(done).padStart(3)}/${final.length}] ${full} · ${
          TYPE_LABEL[repo.__type] || repo.__type
        } · ${install.steps.length} 步 · ${langs.codes.join('+') || 'README 空'}`
      );
      await sleep(30);
    }
  };

  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);

  // 并发后顺序会乱，按 Star 重新排
  skills.sort((a, b) => b.stars - a.stars);

  // ---------- 输出 ----------

  // 1) 完整数据（不含 README 正文，正文在 data/readmes/<id>.js）
  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'GitHub Search API',
    total: skills.length,
    skills,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload), 'utf8');

  // 2) 前端元数据
  const meta = { generatedAt: payload.generatedAt, total: payload.total, skills };
  await writeFile(
    path.join(ROOT, 'data', 'skills.js'),
    `window.SKILLS_META = ${JSON.stringify(meta)};\n`,
    'utf8'
  );

  // 3) README 分片：一个项目一个文件，点开哪张卡片才加载哪一片
  const readmeBytes = await writeReadmeShards(readmeStore);

  const dist = {};
  skills.forEach((s) => (dist[TYPE_LABEL[s.type]] = (dist[TYPE_LABEL[s.type]] || 0) + 1));
  const multi = skills.filter((s) => (s.readmeLangs || []).length > 1).length;
  const failed = skills.filter((s) => !(s.readmeLangs || []).length).length;

  console.log(`\n✓ 完成：${skills.length} 个项目 ${JSON.stringify(dist)}`);
  console.log(`  多语言 README：${multi} 个 ｜ 无 README：${failed} 个`);
  console.log(`  data/skills.json   ${(JSON.stringify(payload).length / 1024).toFixed(0)} KB（元数据 + 安装方式）`);
  console.log(`  data/skills.js     ${(JSON.stringify(meta).length / 1024).toFixed(0)} KB（首屏加载）`);
  console.log(`  data/readmes/*.js  ${(readmeBytes / 1024 / 1024).toFixed(1)} MB / ${Object.keys(readmeStore).length} 个分片（按需加载）`);
}

main().catch((e) => {
  console.error('抓取失败：', e);
  process.exit(1);
});
