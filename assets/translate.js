/* Skills House —— README 机器翻译
 *
 * 很多仓库只提供一种语言的 README，这里给它们补一个「机翻」视图。
 * 三级降级：
 *   1. 浏览器内置翻译（Chrome Translator API，本地跑、无额度限制）
 *   2. MyMemory（免费、支持 CORS、无需 key，额度小）
 *   3. Google translate 的 gtx 端点（能用则最快最好）
 * 全部失败时明确报错，不假装翻译成功。
 */
(() => {
  'use strict';

  const LANG_API = {
    zh: 'zh-CN',
    en: 'en',
    ja: 'ja',
    ko: 'ko',
    ru: 'ru',
    es: 'es',
    fr: 'fr',
    de: 'de',
    pt: 'pt',
  };

  const MYMEMORY = 'https://api.mymemory.translated.net/get';
  const GTRANS = 'https://translate.googleapis.com/translate_a/single';
  const NETWORK_CHAR_BUDGET = 6000; // 网络翻译最多翻这么多字，避免烧光额度
  const SENTINEL = '\n[[|]]\n'; // 批量翻译时的分块标记

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /** 带超时的 fetch：被墙的接口不该拖住整批翻译 */
  async function fetchT(url, opts = {}, ms = 5000) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), ms);
    try {
      return await fetch(url, { ...opts, signal: ac.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // 熔断：连续失败两次的接口，本次会话不再尝试
  const dead = { google: 0, mymemory: 0 };
  const isDead = (k) => dead[k] >= 2;
  const markFail = (k) => { dead[k] += 1; };
  const markOk = (k) => { dead[k] = 0; };

  /* ---------------- 分块：保住代码块与行内代码 ---------------- */

  /** 还原 README 里被转义的换行/空格（有些仓库把整段 HTML 塞进一行，实体不还原会翻出一堆 &#10;） */
  function decodeEntities(text) {
    return text
      .replace(/&#(\d{2,5});/g, (_m, d) => String.fromCharCode(Number(d)))
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function splitMarkdown(md) {
    const lines = decodeEntities(md).replace(/\r\n/g, '\n').split('\n');
    const blocks = []; // { kind: 'raw' | 'text', lines: [] }
    let fence = false;
    let buf = [];

    const flush = () => {
      if (!buf.length) return;
      const text = buf.join(' ');
      if (text.length <= 400) {
        blocks.push({ kind: 'text', lines: buf });
        buf = [];
        return;
      }
      // 超长段落按句子切成小块，否则单次翻译请求会被接口拒绝
      const parts = text.split(/(?<=[.!?。！？])\s+/);
      let cur = '';
      for (const p of parts) {
        if (cur && (cur.length + p.length) > 380) {
          blocks.push({ kind: 'text', lines: [cur] });
          cur = p;
        } else {
          cur = cur ? `${cur} ${p}` : p;
        }
      }
      if (cur) blocks.push({ kind: 'text', lines: [cur] });
      buf = [];
    };

    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        flush();
        blocks.push({ kind: 'raw', lines: [line] });
        fence = !fence;
        continue;
      }
      if (fence) {
        blocks.push({ kind: 'raw', lines: [line] });
        continue;
      }
      const t = line.trim();
      if (!t) {
        flush();
        blocks.push({ kind: 'raw', lines: [''] });
        continue;
      }
      // 表格、纯图片、HTML 片段原样保留，翻译只会破坏结构
      if (/^\|/.test(t) || /^!\[/.test(t) || /^<[a-z]/i.test(t)) {
        flush();
        blocks.push({ kind: 'raw', lines: [line] });
        continue;
      }
      buf.push(line);
    }
    flush();
    return blocks;
  }

  /** 行内代码先换成占位符，翻完再换回来，避免把 `npm install` 翻成中文 */
  function protectInline(text) {
    const store = [];
    const out = text.replace(/`[^`\n]+`/g, (m) => {
      store.push(m);
      return `\u2063${store.length - 1}\u2063`;
    });
    return { text: out, restore: (t) => t.replace(/\u2063(\d+)\u2063/g, (_m, i) => store[Number(i)] || '') };
  }

  /* ---------------- 翻译提供方 ---------------- */

  let onDeviceTranslator = null;
  let onDeviceTried = false;

  async function getOnDevice(from, to) {
    if (onDeviceTried) return onDeviceTranslator;
    onDeviceTried = true;
    try {
      const T = self.Translator || (self.ai && self.ai.translator);
      if (!T || typeof T.create !== 'function') return null;
      const pair = { sourceLanguage: LANG_API[from] || from, targetLanguage: LANG_API[to] || to };
      if (typeof Translator.availability === 'function') {
        const avail = await Translator.availability(pair);
        if (avail === 'unavailable' || avail === 'no') return null;
      }
      onDeviceTranslator = await T.create(pair);
    } catch {
      onDeviceTranslator = null;
    }
    return onDeviceTranslator;
  }

  async function viaMyMemory(text, from, to) {
    const pair = `${LANG_API[from] || from}|${LANG_API[to] || to}`;
    const url = `${MYMEMORY}?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;
    const res = await fetchT(url, { headers: { Accept: 'application/json' } }, 6000);
    if (!res.ok) throw new Error(`MyMemory ${res.status}`);
    const data = await res.json();
    if (data.quotaFinished) throw new Error('MyMemory 额度已用完');
    const out = data?.responseData?.translatedText;
    if (!out) throw new Error('MyMemory 无结果');
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT EXCEEDED|MAX ALLOWED QUERY|INVALID (LANGUAGE|SOURCE)/i.test(out)) {
      throw new Error('MyMemory 拒绝请求');
    }
    return out;
  }

  async function viaGoogle(text, from, to) {
    const q = `client=gtx&sl=${encodeURIComponent(LANG_API[from] || from)}&tl=${encodeURIComponent(
      LANG_API[to] || to
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetchT(`${GTRANS}?${q}`, {}, 4500);
    if (!res.ok) throw new Error(`Google ${res.status}`);
    const data = await res.json();
    const chunks = Array.isArray(data?.[0]) ? data[0] : [];
    const out = chunks.map((c) => (Array.isArray(c) ? c[0] : '')).join('');
    if (!out) throw new Error('Google 无结果');
    return out;
  }

  /* ---------------- 主流程 ---------------- */

  /**
   * @param {string} md       原始 markdown
   * @param {string} from     源语言代码
   * @param {string} to       目标语言代码
   * @param {(done:number,total:number,provider:string)=>void} onProgress
   * @returns {Promise<{markdown:string, provider:string, truncated:boolean}>}
   */
  async function translateMarkdown(md, from, to, onProgress = () => {}) {
    if (!md) return { markdown: '', provider: '', truncated: false };
    if (from === to) return { markdown: md, provider: 'none', truncated: false };

    const blocks = splitMarkdown(md);

    // 组装待翻片段（每段带上原文前缀，如标题的 #、列表的 -）
    const jobs = [];
    let budget = 0;
    let truncated = false;
    for (const b of blocks) {
      if (b.kind === 'raw') continue;
      const raw = b.lines.join(' ');
      const m = raw.match(/^(\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+|&gt;\s*)?)([\s\S]*)$/);
      const prefix = m ? m[1] : '';
      const body = m ? m[2] : raw;
      if (!body || body.length < 2) continue;
      if (budget + body.length > NETWORK_CHAR_BUDGET && jobs.length) {
        truncated = true;
        b.skip = true;
        continue;
      }
      budget += body.length;
      const { text, restore } = protectInline(body);
      jobs.push({ block: b, prefix, text, restore });
    }

    let translated = 0;
    let provider = '';

    const applyResult = (job, out) => {
      job.block.translated = job.prefix + job.restore(out).trim();
    };

    /** 把若干段拼成一批翻译，翻完再按分隔符切回去 */
    const runBatch = async (batch, engineFn, engineName, maxLen) => {
      const text = batch.map((j) => j.text).join(SENTINEL);
      let out = null;
      try {
        out = engineFn === 'local' ? await local.translate(text) : await engineFn(text, from, to);
      } catch {
        out = null;
      }
      if (out == null) return false;
      const parts = out.split(/\[\[\s*\|\s*\]\]|\[\[\|\]\]/).map((x) => x.trim());
      if (parts.length === batch.length) {
        batch.forEach((j, i) => applyResult(j, parts[i]));
      } else {
        // 分隔符被吃掉：整批合成一段，内容不丢，只是结构退化
        batch[0].block.translated = batch[0].prefix + batch[0].restore(out).trim();
        batch.slice(1).forEach((j) => {
          j.block.translated = '';
        });
      }
      return true;
    };

    const makeBatches = (maxLen) => {
      const out = [];
      let cur = [];
      let len = 0;
      for (const job of jobs) {
        if (len + job.text.length > maxLen && cur.length) {
          out.push(cur);
          cur = [];
          len = 0;
        }
        cur.push(job);
        len += job.text.length + SENTINEL.length;
      }
      if (cur.length) out.push(cur);
      return out;
    };

    // 1) 浏览器内置翻译：本地跑、无额度，批次可以开大
    const local = await getOnDevice(from, to);
    if (local) {
      provider = '浏览器内置翻译';
      for (const batch of makeBatches(1200)) {
        const ok = await runBatch(batch, 'local', provider, 1200);
        if (!ok) batch.forEach((j) => (j.block.translated = j.block.lines.join(' ')));
        translated += batch.length;
        onProgress(translated, jobs.length, provider);
      }
    } else {
      // 2) 网络翻译：批小一点，减少被限流的概率
      for (const batch of makeBatches(430)) {
        let ok = false;
        if (!isDead('google')) {
          ok = await runBatch(batch, viaGoogle, 'Google 翻译', 430);
          ok ? markOk('google') : markFail('google');
          if (ok) provider = 'Google 翻译';
        }
        if (!ok && !isDead('mymemory')) {
          ok = await runBatch(batch, viaMyMemory, 'MyMemory', 430);
          ok ? markOk('mymemory') : markFail('mymemory');
          if (ok) provider = 'MyMemory';
        }
        if (!ok) batch.forEach((j) => (j.block.translated = j.block.lines.join(' ')));
        translated += batch.length;
        onProgress(translated, jobs.length, provider);
        await sleep(180);
      }
      if (!provider) throw new Error('翻译服务不可用');
    }

    const out = blocks
      .map((b) => {
        if (b.kind === 'raw') return b.lines.join('\n');
        if (b.translated != null && b.translated.trim()) return b.translated;
        return b.lines.join('\n');
      })
      .filter((s) => s !== '')
      .join('\n\n');

    return { markdown: out, provider, truncated };
  }

  self.SkillsHouseTranslate = { translateMarkdown };
})();
