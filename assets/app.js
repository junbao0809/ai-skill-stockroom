/* Skills Radar —— 交互逻辑（无框架、无外部依赖） */
(() => {
  'use strict';

  const DATA = window.SKILLS_META;
  const PAGE = 36;

  const state = {
    q: '',
    license: 'all',
    type: 'all',
    category: 'all',
    sort: 'stars',
    recentOnly: false,
    shown: PAGE,
    activeId: null,
    readmeSet: null,
    lang: '',
    mtLang: '',
    mt: { status: 'idle', md: '', provider: '', truncated: false },
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  /* ---------------- 工具函数 ---------------- */

  const fmtNum = (n) => {
    if (n >= 10000) {
      const v = n / 10000;
      return (v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')) + '万';
    }
    return n.toLocaleString('en-US');
  };

  const daysAgo = (iso) => {
    if (!iso) return Infinity;
    return (Date.now() - new Date(iso).getTime()) / 86400000;
  };

  const fmtRel = (iso) => {
    const d = daysAgo(iso);
    if (d < 1) return '今天更新';
    if (d < 2) return '昨天更新';
    if (d < 30) return `${Math.floor(d)} 天前更新`;
    if (d < 365) return `${Math.floor(d / 30)} 个月前更新`;
    return `${Math.floor(d / 365)} 年前更新`;
  };

  const fmtDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '—';

  const badgeClass = (level) => (level === 'permissive' ? 'ok' : level === 'conditional' ? 'warn' : 'grey');

  const escapeHtml = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const TYPE_LABEL = {
    skill: '技能包',
    mcp: 'MCP 服务',
    framework: '框架 / SDK',
    app: 'AI 应用',
    model: '模型',
    tool: '工具',
  };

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

  const CATEGORY_LABEL = {
    coding: '编码开发',
    design: '设计创意',
    writing: '写作内容',
    data: '数据研究',
    security: '安全审计',
    media: '多媒体',
    productivity: '效率办公',
  };

  /* ---------------- 极简 Markdown 渲染 ---------------- */

  /** README 里混着大量原生 HTML（居中块、徽章、details），先清洗掉再按 Markdown 渲染 */
  function stripHtml(md) {
    return md
      .replace(/&#(\d{2,5});/g, (_m, d) => String.fromCharCode(Number(d)))
      .replace(/&nbsp;/g, ' ')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '') // 徽章链接
      .replace(/<img[^>]*>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|center|details|summary|tr|h[1-6]|li|blockquote)>/gi, '\n')
      .replace(/<\/?[a-z][a-z0-9-]*(\s[^>]*)?\/?>/gi, '')
      .replace(/\n{3,}/g, '\n\n');
  }

  function mdToHtml(src) {
    if (!src) return '<p class="install-empty">该仓库没有 README。</p>';
    const text = escapeHtml(stripHtml(src.replace(/\r\n/g, '\n')));

    const inline = (t) =>
      t
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label, url) =>
          `<a href="${url}" target="_blank" rel="noopener noreferrer">${label || url}</a>`
        )
        // 相对链接（README.zh.md / #anchor）没有展示价值，只留文字，避免渲染成一堆方括号
        .replace(/\[([^\]]*)\]\((?!https?:)[^)\s]*\)/g, '$1')
        .replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
        .replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[\s(（])\*([^*\n]{1,90})\*(?=[\s)）。，,.;；:：]|$)/g, '$1<em>$2</em>')
        .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
        .replace(/&lt;br\s*\/?&gt;/gi, '<br>');

    const lines = text.split('\n');
    const out = [];
    let i = 0;

    const isTableSep = (l) => /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(l) && l.includes('-');

    while (i < lines.length) {
      const line = lines[i];

      // 代码块
      if (/^\s*```/.test(line)) {
        i++;
        const buf = [];
        while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${buf.join('\n')}</code></pre>`);
        continue;
      }

      // 空行
      if (!line.trim()) {
        i++;
        continue;
      }

      // 分隔线
      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // 标题
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        const lvl = Math.min(h[1].length, 4);
        out.push(`<h${lvl}>${inline(h[2].trim())}</h${lvl}>`);
        i++;
        continue;
      }

      // 表格
      if (/^\s*\|.*\|\s*$/.test(line) && isTableSep(lines[i + 1] || '')) {
        const cells = (l) =>
          l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => inline(c.trim()));
        const head = cells(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
        out.push(
          `<table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows
            .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`
        );
        continue;
      }

      // 引用
      if (/^\s*&gt;\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*&gt;\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*&gt;\s?/, ''));
          i++;
        }
        out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
        continue;
      }

      // 列表
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        let depth = 0;
        while (i < lines.length) {
          const l = lines[i];
          if (/^\s*([-*+]|\d+\.)\s+/.test(l)) {
            const indent = (l.match(/^\s*/) || [''])[0].length;
            depth = indent >= 2 ? 1 : 0;
            items.push({ text: l.replace(/^\s*([-*+]|\d+\.)\s+/, ''), depth });
            i++;
          } else if (l.trim() && !/^\s*(```|#{1,6}\s|\|)/.test(l) && items.length) {
            items[items.length - 1].text += ' ' + l.trim();
            i++;
          } else {
            break;
          }
        }
        const lis = items
          .map((it) => `<li${it.depth ? ' style="margin-left:1.1em;list-style:circle"' : ''}>${inline(it.text)}</li>`)
          .join('');
        out.push(ordered ? `<ol>${lis}</ol>` : `<ul>${lis}</ul>`);
        continue;
      }

      // 段落
      const buf = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\s*(```|#{1,6}\s|&gt;|\||([-*+]|\d+\.)\s)/.test(lines[i])
      ) {
        buf.push(lines[i].trim());
        i++;
      }
      if (buf.length) out.push(`<p>${inline(buf.join(' '))}</p>`);
      else i++;
    }

    return out.join('\n');
  }

  /* ---------------- 统计 ---------------- */

  function renderStats() {
    const all = DATA.skills || [];
    $('#statTotal').textContent = fmtNum(all.length);
    $('#statCommercial').textContent = fmtNum(all.filter((s) => s.license.level === 'permissive').length);
    $('#statRecent').textContent = fmtNum(all.filter((s) => daysAgo(s.updatedAt) <= 7).length);
    $('#statStars').textContent = fmtNum(all.reduce((a, s) => a + (s.stars || 0), 0));

    const t = new Date(DATA.generatedAt);
    $('#syncTime').textContent = `数据同步于 ${t.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }

  /* ---------------- 筛选 ---------------- */

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = (DATA.skills || []).filter((s) => {
      if (state.license !== 'all' && s.license.level !== state.license) return false;
      if (state.type !== 'all' && s.type !== state.type) return false;
      if (state.category !== 'all' && !(s.categories || []).includes(state.category)) return false;
      if (state.recentOnly && daysAgo(s.updatedAt) > 7) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.owner.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.topics || []).join(' ').toLowerCase().includes(q)
      );
    });

    const sorters = {
      stars: (a, b) => b.stars - a.stars,
      updated: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
      name: (a, b) => a.fullName.toLowerCase().localeCompare(b.fullName.toLowerCase()),
    };
    return list.sort(sorters[state.sort]);
  }

  /* ---------------- 卡片 ---------------- */

  function cardHtml(s) {
    const methods = (s.install?.methods || []).length
      ? s.install.methods.map((m) => `<span class="method">${escapeHtml(m)}</span>`).join('')
      : (s.install?.steps || []).length
      ? `<span class="method muted">见安装步骤</span>`
      : `<span class="method muted">无安装命令</span>`;

    return `
      <div class="card-head">
        <span class="avatar-wrap">
          <span class="avatar-fb">${escapeHtml((s.owner || '?').slice(0, 1).toUpperCase())}</span>
          ${
            s.ownerAvatar
              ? `<img class="avatar" src="${escapeHtml(s.ownerAvatar)}" alt="" loading="lazy" onerror="this.remove()">`
              : ''
          }
        </span>
        <div class="card-title">
          <div class="card-name">${escapeHtml(s.name)}</div>
          <div class="card-owner">${escapeHtml(s.owner)}</div>
        </div>
        <span class="badge ${badgeClass(s.license.level)}">${escapeHtml(s.license.label)}</span>
      </div>
      <p class="card-desc">${escapeHtml(s.description || '（作者未填写简介）')}</p>
      <div class="card-methods">${methods}</div>
      <div class="card-foot">
        <span class="type-tag ${s.type}">${TYPE_LABEL[s.type] || '项目'}</span>
        ${(s.readmeLangs || []).includes('zh') ? '<span class="mini-flag" title="提供中文 README">中文</span>' : ''}
        <span class="star"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.7l6.1-.9z"/></svg>${fmtNum(s.stars)}</span>
        ${s.language ? `<span class="dot"></span><span class="lang">${escapeHtml(s.language)}</span>` : ''}
        <span class="spacer"></span>
        <span>${fmtRel(s.updatedAt)}</span>
      </div>`;
  }

  function renderGrid(reset = true) {
    const grid = $('#grid');
    const list = filtered();

    if (reset) {
      grid.innerHTML = '';
      state.shown = PAGE;
    }

    const slice = list.slice(0, state.shown);
    const frag = document.createDocumentFragment();

    slice.forEach((s) => {
      const card = el('article', 'card', cardHtml(s));
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.dataset.id = s.id;
      card.addEventListener('click', () => openDrawer(s.id));
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openDrawer(s.id);
        }
      });
      frag.appendChild(card);
    });

    grid.appendChild(frag);

    $('#resultCount').textContent = list.length
      ? `共 ${list.length} 个项目${state.shown < list.length ? `，已显示 ${slice.length} 个` : ''}`
      : '';
    $('#empty').hidden = list.length > 0;
    $('#moreBtn').hidden = slice.length >= list.length;
    if (!$('#moreBtn').hidden) {
      $('#moreBtn').textContent = `加载更多（还有 ${list.length - slice.length} 个）`;
    }
  }

  /* ---------------- 抽屉 ---------------- */

  const readmeCache = new Map();
  let legacyPromise = null;

  /**
   * 按需加载单个项目的 README。
   * 新格式：data/readmes/<id>.js（一个项目一个分片）
   * 旧格式：data/readmes.js（全量，兼容老数据）
   */
  function loadReadme(id) {
    if (readmeCache.has(id)) return Promise.resolve(readmeCache.get(id));

    if (window.SKILL_READMES) {
      const v = window.SKILL_READMES[id];
      const set = typeof v === 'string' ? { en: v } : v || {};
      readmeCache.set(id, set);
      return Promise.resolve(set);
    }

    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `data/readmes/${encodeURIComponent(id)}.js`;
      s.async = true;
      s.onload = () => {
        const part = (window.__README_PARTS || {})[id];
        if (!part) {
          // 分片不存在，退回全量文件再试一次
          loadLegacy().then((all) => {
            const v = all[id];
            const set = typeof v === 'string' ? { en: v } : v || {};
            readmeCache.set(id, set);
            resolve(set);
          }).catch(() => reject(new Error('README 数据加载失败')));
          return;
        }
        readmeCache.set(id, part);
        resolve(part);
      };
      s.onerror = () => reject(new Error('README 数据加载失败'));
      document.head.appendChild(s);
    });
  }

  function loadLegacy() {
    if (window.SKILL_READMES) return Promise.resolve(window.SKILL_READMES);
    if (legacyPromise) return legacyPromise;
    legacyPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'data/readmes.js';
      s.onload = () => resolve(window.SKILL_READMES || {});
      s.onerror = () => reject(new Error('README 数据加载失败'));
      document.head.appendChild(s);
    });
    return legacyPromise;
  }

  /** 把安装步骤拼成一段可以直接丢给智能体的提示词 */
  function buildAgentPrompt(s) {
    const steps = s.install?.steps || [];
    const cmds = steps.filter((x) => x.type === 'cmd').map((x) => x.value);
    const notes = steps.filter((x) => x.type === 'text').map((x) => x.value);
    const L = [];

    L.push('请帮我在本机安装下面这个 AI 开源项目，按官方步骤执行，装好之后告诉我怎么用。');
    L.push('');
    L.push(`项目：${s.fullName}${TYPE_LABEL[s.type] ? `（${TYPE_LABEL[s.type]}）` : ''}`);
    L.push(`仓库：${s.url}`);
    if (s.description) L.push(`简介：${s.description.replace(/\s+/g, ' ').slice(0, 110)}`);
    L.push(`许可证：${s.license.spdx}（${s.license.label}）`);
    L.push('');

    if (cmds.length || notes.length) {
      L.push(`官方安装步骤${s.install.anchor ? `（摘自 README「${s.install.anchor}」）` : ''}：`);
      if (notes.length) notes.slice(0, 2).forEach((n) => L.push(`· ${n}`));
      cmds.slice(0, 8).forEach((c, i) => L.push(`${i + 1}. ${c}`));
    } else {
      L.push('官方安装步骤：README 里没抽到明确命令，请先读仓库 README 的 Quick Start 部分再动手。');
    }

    L.push('');
    L.push('要求：');
    L.push('1. 先检查本机环境和依赖（Node / Python / Docker / 包管理器等），缺什么先告诉我，别擅自装系统级软件。');
    L.push('2. 涉及 sudo、删除文件、修改全局配置的操作，先跟我确认再执行。');
    L.push('3. 多种安装方式并存时，选最稳妥的一种并说明理由。');
    L.push('4. 装完给我一条验证命令，并说明怎么触发这个项目的能力。');
    L.push('5. 如果失败，把完整报错贴出来，并给出替代方案。');

    return L.join('\n');
  }

  function installHtml(s) {
    const steps = s.install?.steps || [];
    const prompt = buildAgentPrompt(s);

    const rawBody = steps
      .map((st, idx) => {
        const content =
          st.type === 'cmd'
            ? `<div class="cmd"><code>${escapeHtml(st.value)}</code><button class="copy" data-cmd="${escapeHtml(
                st.value
              )}">复制</button></div>`
            : `<div class="install-text">${escapeHtml(st.value)}</div>`;
        return `<div class="install-step"><span class="install-idx">${idx + 1}</span>${content}</div>`;
      })
      .join('');

    const raw = steps.length
      ? `<details class="raw-cmds">
           <summary>查看原始命令${s.install.anchor ? `（README「${escapeHtml(s.install.anchor)}」）` : ''}</summary>
           <div class="install">${rawBody}</div>
         </details>`
      : `<details class="raw-cmds">
           <summary>查看原始命令</summary>
           <div class="install"><div class="install-empty">README 中没有提取到明确的安装命令。</div></div>
         </details>`;

    return `
      <div class="prompt-box">
        <div class="prompt-head">
          <span class="prompt-title">复制给豆包 / WorkBuddy，让它帮你装</span>
          <button class="copy copy-prompt">复制提示词</button>
        </div>
        <pre class="prompt-body" id="promptText">${escapeHtml(prompt)}</pre>
        <div class="prompt-foot">提示词已带上仓库地址、官方步骤与安全约束，可直接粘贴给任意支持执行命令的智能体。</div>
      </div>
      ${raw}`;
  }

  function licenseHtml(s) {
    const lic = s.license;
    const tip =
      lic.level === 'permissive'
        ? '宽松许可证允许商业使用，但仍需保留版权与许可声明。'
        : lic.level === 'conditional'
        ? '属 Copyleft / 带条件许可，商用通常需要开源衍生代码或满足附加条款，务必读原文。'
        : lic.level === 'noncommercial'
        ? '许可证明确限制商业用途，商用需单独获得作者授权。'
        : '仓库未声明许可证，法律上默认保留所有权利，商用前必须联系作者。';
    const note = s.commercialNote
      ? `<div class="license-note">README 提及：${escapeHtml(s.commercialNote)}</div>`
      : '';
    return `
      <div class="d-facts">
        <div class="fact"><div class="fact-k">商用结论</div><div class="fact-v"><span class="badge ${badgeClass(lic.level)}">${escapeHtml(lic.label)}</span></div></div>
        <div class="fact"><div class="fact-k">许可证</div><div class="fact-v">${escapeHtml(lic.spdx || 'NOASSERTION')}</div></div>
        <div class="fact"><div class="fact-k">许可证名称</div><div class="fact-v">${escapeHtml(lic.name || '未提供')}</div></div>
      </div>
      <div class="license-note">${tip}</div>
      ${note}`;
  }

  async function openDrawer(id) {
    const s = (DATA.skills || []).find((x) => x.id === id);
    if (!s) return;
    state.activeId = id;

    const drawer = $('#drawer');
    drawer.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#drawerCrumb').textContent = s.fullName;

    const body = $('#drawerBody');
    body.innerHTML = `
      <h2 class="d-title">${escapeHtml(s.name)}</h2>
      <p class="d-sub">${escapeHtml(s.owner)} / ${escapeHtml(s.name)} · ${fmtRel(s.updatedAt)}</p>
      <p class="d-desc">${escapeHtml(s.description || '（作者未填写简介）')}</p>
      <div class="d-actions">
        <a class="btn primary" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">GitHub 仓库 ↗</a>
        ${s.homepage ? `<a class="btn" href="${escapeHtml(s.homepage)}" target="_blank" rel="noopener noreferrer">项目主页 ↗</a>` : ''}
      </div>

      <div class="section-title">安装部署</div>
      ${installHtml(s)}

      <div class="section-title">商用许可</div>
      ${licenseHtml(s)}

      <div class="section-title">基本信息</div>
      <div class="d-facts">
        <div class="fact"><div class="fact-k">项目类型</div><div class="fact-v">${TYPE_LABEL[s.type] || '—'}</div></div>
        <div class="fact"><div class="fact-k">Star</div><div class="fact-v">${fmtNum(s.stars)}</div></div>
        <div class="fact"><div class="fact-k">Fork</div><div class="fact-v">${fmtNum(s.forks)}</div></div>
        <div class="fact"><div class="fact-k">语言</div><div class="fact-v">${escapeHtml(s.language || '—')}</div></div>
        <div class="fact"><div class="fact-k">最近提交</div><div class="fact-v">${fmtDate(s.updatedAt)}</div></div>
        <div class="fact"><div class="fact-k">收录分类</div><div class="fact-v">${(s.categories || []).map((c) => CATEGORY_LABEL[c] || c).join('、') || '—'}</div></div>
      </div>
      ${
        (s.topics || []).length
          ? `<div class="card-methods" style="margin-top:12px">${s.topics
              .map((t) => `<span class="method">${escapeHtml(t)}</span>`)
              .join('')}</div>`
          : ''
      }

      <div class="section-title">README</div>
      <div class="md-tabs" id="mdTabs"></div>
      <div class="md" id="mdBox"><span class="loading-dots"><i></i><i></i><i></i></span></div>
    `;

    // 复制按钮（命令行 + 智能体提示词）
    body.querySelectorAll('.copy').forEach((btn) => {
      const label = btn.textContent.trim();
      btn.addEventListener('click', async () => {
        const text = btn.dataset.cmd || ($('#promptText') ? $('#promptText').textContent : '');
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        btn.textContent = '已复制';
        btn.classList.add('is-done');
        setTimeout(() => {
          btn.textContent = label;
          btn.classList.remove('is-done');
        }, 1600);
      });
    });

    history.replaceState(null, '', `#/${id}`);

    try {
      const set = await loadReadme(id);
      const codes = Object.keys(set);
      state.readmeSet = set;
      state.lang = codes.includes('zh') ? 'zh' : codes[0] || '';
      state.mtLang = mtTarget(codes);
      state.mt = { status: 'idle', md: '', provider: '', truncated: false };

      renderTabs(s, codes);
      renderReadmeBody(s);
    } catch (e) {
      const box = $('#mdBox');
      if (box) box.innerHTML = `<p class="install-empty">${escapeHtml(e.message)}，请前往 GitHub 查看。</p>`;
    }
  }

  /** 没有双语 README 时，决定机翻成哪种语言 */
  function mtTarget(codes) {
    if (codes.includes('zh') && codes.includes('en')) return '';
    if (!codes.length) return '';
    return codes.includes('zh') ? 'en' : 'zh';
  }

  function renderTabs(s, codes) {
    const tabs = $('#mdTabs');
    if (!tabs) return;
    const items = codes.map(
      (c) =>
        `<button class="md-tab${c === state.lang ? ' is-active' : ''}" data-lang="${c}">${
          LANG_LABEL[c] || c.toUpperCase()
        }</button>`
    );
    if (state.mtLang) {
      items.push(
        `<button class="md-tab mt" data-lang="mt">${LANG_LABEL[state.mtLang]}<span class="mt-mark">机翻</span></button>`
      );
    }
    tabs.innerHTML = items.length > 1 ? items.join('') : '';
  }

  /** 渲染当前选中语言的 README */
  function renderReadmeBody(s) {
    const box = $('#mdBox');
    if (!box) return;

    if (state.lang === 'mt') {
      renderMtBody(box, s);
      return;
    }

    const md = (state.readmeSet && state.readmeSet[state.lang]) || '';
    if (!md) {
      box.innerHTML = '<p class="install-empty">该仓库没有可展示的 README。</p>';
      return;
    }
    const cleaned = md.replace(/^\s*#\s+[^\n]*\n/, ''); // 去掉与标题重复的 H1
    const truncated = md.length >= 12000;
    box.innerHTML =
      mdToHtml(cleaned) +
      (truncated
        ? '<p class="md-truncated">README 较长，此处仅展示前 12000 字。完整内容请前往 GitHub 仓库。</p>'
        : '');
  }

  /** 机翻视图：首次进入才真正发起翻译，翻完缓存 */
  async function renderMtBody(box, s) {
    const mt = state.mt;

    if (mt.status === 'done') {
      paintMt(box, mt.md, mt.provider, mt.truncated);
      return;
    }
    if (mt.status === 'loading') {
      box.innerHTML = '<p class="install-empty">正在翻译，请稍候…</p>';
      return;
    }
    if (mt.status === 'error') {
      paintMtError(box);
      return;
    }

    // 原文：优先用目标语言的源（比如本来有中文就翻成英文）
    const srcLang = (state.readmeSet && Object.keys(state.readmeSet).find((c) => c === state.mtLang)) || '';
    const from = srcLang || s.readmePrimary || Object.keys(state.readmeSet || {})[0] || 'en';
    const md = (state.readmeSet && state.readmeSet[from]) || '';
    const to = state.mtLang;

    state.mt.status = 'loading';
    box.innerHTML = '<p class="install-empty">正在翻译，请稍候…</p>';

    const t0 = Date.now();
    try {
      const res = await window.AIRadarTranslate.translateMarkdown(md, from, to, (done, total) => {
        if (state.activeId !== s.id || state.lang !== 'mt') return;
        const pct = total ? Math.round((done / total) * 100) : 0;
        box.innerHTML = `<p class="install-empty">正在翻译 ${done}/${total} 段（${pct}%）…</p>`;
      });
      if (state.activeId !== s.id) return;
      state.mt = {
        status: 'done',
        md: res.markdown,
        provider: res.provider,
        truncated: res.truncated,
        ms: Date.now() - t0,
      };
      if (state.lang === 'mt') paintMt(box, res.markdown, res.provider, res.truncated);
    } catch (e) {
      if (state.activeId !== s.id) return;
      state.mt = { status: 'error', md: '', provider: '', truncated: false, error: e.message };
      if (state.lang === 'mt') paintMtError(box, e.message);
    }
  }

  function paintMt(box, md, provider, truncated) {
    const note = `<div class="mt-note">
      <strong>机器翻译</strong>由${escapeHtml(provider || '在线翻译')}生成，术语与代码块可能不准，
      关键信息请以原文为准。
      ${truncated ? '本篇仅翻译了前 6000 字。' : ''}
    </div>`;
    const cleaned = (md || '').replace(/^\s*#\s+[^\n]*\n/, '');
    box.innerHTML =
      note +
      (cleaned.trim()
        ? mdToHtml(cleaned)
        : '<p class="install-empty">该 README 主要是代码块，没有可翻译的正文。</p>');
  }

  function paintMtError(box, msg) {
    box.innerHTML = `<div class="mt-note error">翻译服务暂时不可用${msg ? `（${escapeHtml(msg)}）` : ''}，请查看原文。</div>`;
  }

  /** 切换 README 语言 */
  function switchLang(lang) {
    if (!lang || lang === state.lang) return;
    state.lang = lang;
    document.querySelectorAll('#mdTabs .md-tab').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.lang === lang);
    });
    const s = (DATA.skills || []).find((x) => x.id === state.activeId);
    if (s) renderReadmeBody(s);
  }

  function closeDrawer() {
    $('#drawer').hidden = true;
    document.body.style.overflow = '';
    state.activeId = null;
    history.replaceState(null, '', location.pathname + location.search);
  }

  /* ---------------- 初始化 ---------------- */

  function initTypeChips() {
    const chips = $('#typeChips');
    // 只显示数据里真实存在的类型，避免空筛选
    const used = new Set((DATA.skills || []).map((s) => s.type));
    chips.querySelectorAll('.chip').forEach((c) => {
      if (c.dataset.type !== 'all' && !used.has(c.dataset.type)) c.hidden = true;
    });
    chips.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.chip');
      if (!btn) return;
      chips.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.type = btn.dataset.type;
      renderGrid();
    });
  }

  function initCategorySelect() {
    const sel = $('#categorySelect');
    const used = new Set();
    (DATA.skills || []).forEach((s) => (s.categories || []).forEach((c) => used.add(c)));
    Object.keys(CATEGORY_LABEL)
      .filter((c) => used.has(c))
      .forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = CATEGORY_LABEL[c];
        sel.appendChild(opt);
      });
    sel.addEventListener('change', (e) => {
      state.category = e.target.value;
      renderGrid();
    });
  }

  function initTheme() {
    const saved = localStorage.getItem('skills-radar-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = saved || (prefersDark ? 'dark' : 'light');
    $('#themeBtn').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('skills-radar-theme', next);
    });
  }

  function init() {
    if (!DATA || !DATA.skills) {
      $('#grid').innerHTML =
        '<p class="empty-sub">未找到数据文件 data/skills.js，请先运行 <code>node scripts/fetch.mjs</code> 抓取数据。</p>';
      return;
    }

    initTheme();
    renderStats();
    initTypeChips();
    initCategorySelect();
    renderGrid();

    let timer;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(timer);
      const v = e.target.value;
      timer = setTimeout(() => {
        state.q = v;
        renderGrid();
      }, 140);
    });

    $('#licenseFilter').addEventListener('click', (ev) => {
      const btn = ev.target.closest('.seg-item');
      if (!btn) return;
      $('#licenseFilter').querySelectorAll('.seg-item').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.license = btn.dataset.license;
      renderGrid();
    });

    $('#sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderGrid();
    });

    $('#recentOnly').addEventListener('change', (e) => {
      state.recentOnly = e.target.checked;
      renderGrid();
    });

    $('#moreBtn').addEventListener('click', () => {
      state.shown += PAGE;
      renderGrid(false);
    });

    $('#drawer').addEventListener('click', (ev) => {
      if (ev.target.closest('[data-close]')) return closeDrawer();
      const tab = ev.target.closest('.md-tab');
      if (tab) switchLang(tab.dataset.lang);
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && state.activeId) closeDrawer();
      if (ev.key === '/' && document.activeElement !== $('#search')) {
        ev.preventDefault();
        $('#search').focus();
      }
    });

    // 深链：#/<id>
    const hash = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (hash && DATA.skills.some((s) => s.id === hash)) openDrawer(hash);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
