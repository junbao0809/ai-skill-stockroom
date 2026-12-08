/* Skills House —— 交互逻辑（无框架、无外部依赖） */
(() => {
  'use strict';

  const DATA = window.SKILLS_META;
  const PAGE = 36;
  const readPreference = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const savePreference = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be disabled */ } };

  const state = {
    locale: readPreference('ai-radar-lang') === 'en' ? 'en' : 'zh',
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

  const UI_EN = {
    'AI 开源项目库': 'AI Project Library', '数据加载中…': 'Loading data…',
    '切换语言': 'Switch language', '搜索项目名、作者、描述、标签…': 'Search projects, owners, descriptions, topics…',
    '商用许可筛选': 'Filter by license', '全部': 'All', '可商用': 'Commercial use', '有条件': 'Conditional', '未声明': 'Unspecified',
    '按 Star 排序': 'Sort by stars', '按最近更新': 'Recently updated', '按名称排序': 'Sort by name',
    '全部类型': 'All types', '技能包': 'Skills', 'MCP 服务': 'MCP servers', '框架 / SDK': 'Frameworks / SDKs', 'AI 应用': 'AI apps', '模型': 'Models', '工具': 'Tools',
    '按用途分类筛选': 'Filter by category', '全部用途': 'All categories', '仅看近 7 天更新': 'Updated in the last 7 days',
    '数据来源 GitHub Search API，每个项目内容版权归原作者所有。商用前请以仓库 LICENSE 原文为准。': 'Data from the GitHub Search API. Project content belongs to its original authors. Check each repository license before commercial use.',
    'Skills House · 静态站点，每日自动构建': 'Skills House · Static site, rebuilt daily', '关闭': 'Close', '切换主题': 'Toggle theme', '项目详情': 'Project details',
    '编码开发': 'Development', '设计创意': 'Design', '写作内容': 'Writing', '数据研究': 'Data & research', '安全审计': 'Security', '多媒体': 'Media', '效率办公': 'Productivity',
    '今天更新': 'Updated today', '昨天更新': 'Updated yesterday', '天前更新': 'days ago', '个月前更新': 'months ago', '年前更新': 'years ago',
    '见安装步骤': 'See install steps', '无安装命令': 'No install commands', '（作者未填写简介）': '(No description provided)', '项目': 'Project', '中文': '中文 README',
    '复制': 'Copy', '已复制': 'Copied', '查看原始命令': 'View original commands', 'README 中没有提取到明确的安装命令。': 'No explicit install commands were found in the README.',
    '复制给豆包 / WorkBuddy，让它帮你装': 'Copy to your AI assistant to install', '复制提示词': 'Copy prompt',
    '提示词已带上仓库地址、官方步骤与安全约束，可直接粘贴给任意支持执行命令的智能体。': 'The prompt includes the repository, official steps, and safety requirements. Paste it into an AI agent that can run commands.',
    '商用结论': 'Commercial use', '许可证': 'License', '许可证名称': 'License name', '未提供': 'Not provided',
    '安装部署': 'Installation', '商用许可': 'License', '基本信息': 'Overview', '项目类型': 'Type', '语言': 'Language', '最近提交': 'Last updated', '收录分类': 'Categories',
    'GitHub 仓库 ↗': 'GitHub repository ↗', '项目主页 ↗': 'Project website ↗',
    '宽松许可证允许商业使用，但仍需保留版权与许可声明。': 'Permissive licenses allow commercial use, while requiring copyright and license notices to be retained.',
    '属 Copyleft / 带条件许可，商用通常需要开源衍生代码或满足附加条款，务必读原文。': 'This is a copyleft or conditional license. Commercial use may require sharing derivative code or meeting additional terms. Read the license.',
    '许可证明确限制商业用途，商用需单独获得作者授权。': 'The license restricts commercial use. Obtain separate permission from the author.',
    '仓库未声明许可证，法律上默认保留所有权利，商用前必须联系作者。': 'No license is specified, so all rights are reserved by default. Contact the author before commercial use.',
    'README 提及：': 'README note: ', '加载更多': 'Load more', '没有匹配的项目': 'No matching projects', '换个关键词，或清空筛选条件试试。': 'Try another search or clear the filters.',
    '该仓库没有 README。': 'This repository has no README.', 'README 数据加载失败': 'Failed to load README data', '请帮我在本机安装下面这个 AI 开源项目，按官方步骤执行，装好之后告诉我怎么用。': 'Help me install this AI open-source project locally using its official instructions, then explain how to use it.',
    '项目：': 'Project: ', '仓库：': 'Repository: ', '简介：': 'Description: ', '许可证：': 'License: ', '官方安装步骤': 'Official installation steps',
    '官方安装步骤：README 里没抽到明确命令，请先读仓库 README 的 Quick Start 部分再动手。': 'Official installation steps: No clear commands were extracted. Read the Quick Start section in the repository README first.',
    '要求：': 'Requirements:', '1. 先检查本机环境和依赖（Node / Python / Docker / 包管理器等），缺什么先告诉我，别擅自装系统级软件。': '1. Check the local environment and dependencies (Node, Python, Docker, package managers, etc.). Tell me what is missing; do not install system software without permission.',
    '2. 涉及 sudo、删除文件、修改全局配置的操作，先跟我确认再执行。': '2. Ask me before using sudo, deleting files, or changing global settings.',
    '3. 多种安装方式并存时，选最稳妥的一种并说明理由。': '3. If several installation methods are available, choose the safest and explain why.',
    '4. 装完给我一条验证命令，并说明怎么触发这个项目的能力。': '4. Give me a command to verify the installation and explain how to use the project.',
    '5. 如果失败，把完整报错贴出来，并给出替代方案。': '5. If installation fails, show the full error and suggest an alternative.',
    '该仓库没有可展示的 README。': 'No README is available to display.', 'README 较长，此处仅展示前 12000 字。完整内容请前往 GitHub 仓库。': 'README is long; only the first 12,000 characters are shown. See the full version on GitHub.',
    '正在翻译，请稍候…': 'Translating, please wait…', '机器翻译': 'Machine translation',
    '关键信息请以原文为准。': 'Refer to the original for important details.', '本篇仅翻译了前 6000 字。': 'Only the first 6,000 characters were translated.',
    '该 README 主要是代码块，没有可翻译的正文。': 'This README mostly contains code blocks and has no translatable prose.', '翻译服务暂时不可用': 'Translation is temporarily unavailable',
    '，请查看原文。': '. Please view the original.', '未找到数据文件 data/skills.js，请先运行': 'Data file data/skills.js was not found. Run', '抓取数据。': 'to fetch the data.',
    'README 里没有抽到明确命令，请先读仓库 README 的 Quick Start 部分再动手。': 'No clear install commands were found. Read the repository README Quick Start first.',
  };
  const t = (text) => state.locale === 'en' ? (UI_EN[text] || text) : text;
  const localizeMarkup = (html) => {
    if (state.locale !== 'en') return html;
    const template = document.createElement('template');
    template.innerHTML = html;
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const trimmed = node.nodeValue.trim();
      if (!trimmed || !UI_EN[trimmed]) continue;
      node.nodeValue = node.nodeValue.replace(trimmed, UI_EN[trimmed]);
    }
    return template.innerHTML;
  };
  function applyStaticLocale() {
    document.documentElement.lang = state.locale === 'en' ? 'en' : 'zh-CN';
    document.title = state.locale === 'en' ? 'Skills House · AI Project Library' : 'Skills House · AI 开源项目库';
    const description = $('meta[name="description"]');
    if (description) description.content = state.locale === 'en'
      ? 'Skills House discovers AI open-source projects: skills, MCP servers, frameworks, apps, and models, with license, README, and installation details.'
      : 'Skills House 每日同步 GitHub 上的 AI 开源项目——技能包、MCP 服务、框架、应用与模型：名称、作者、星数、商用许可、README 与安装部署方式。';
    document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = t(node.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria]').forEach((node) => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
    document.querySelectorAll('[data-i18n-title]').forEach((node) => { node.title = t(node.dataset.i18nTitle); });
    if (typeof TYPE_LABEL !== 'undefined') {
      Object.assign(TYPE_LABEL, { skill: t('技能包'), mcp: t('MCP 服务'), framework: t('框架 / SDK'), app: t('AI 应用'), model: t('模型'), tool: t('工具') });
      Object.assign(CATEGORY_LABEL, { coding: t('编码开发'), design: t('设计创意'), writing: t('写作内容'), data: t('数据研究'), security: t('安全审计'), media: t('多媒体'), productivity: t('效率办公') });
      LANG_LABEL.zh = state.locale === 'en' ? 'Chinese' : '中文';
      LANG_LABEL['zh-CN'] = state.locale === 'en' ? 'Chinese (Simplified)' : '简体中文';
      LANG_LABEL['zh-TW'] = state.locale === 'en' ? 'Chinese (Traditional)' : '繁體中文';
      $('#categorySelect')?.querySelectorAll('option').forEach((option) => {
        if (option.value !== 'all') option.textContent = CATEGORY_LABEL[option.value] || option.value;
      });
    }
    const button = $('#langBtn');
    if (button) { button.textContent = state.locale === 'en' ? '中文' : 'EN'; button.setAttribute('aria-label', state.locale === 'en' ? 'Switch to Chinese' : '切换到英文'); }
  }

  /* ---------------- 工具函数 ---------------- */

  const fmtNum = (n) => {
    if (n >= 10000) {
      const v = n / 10000;
      return state.locale === 'en'
        ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}k`
        : (v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')) + '万';
    }
    return n.toLocaleString('en-US');
  };

  const daysAgo = (iso) => {
    if (!iso) return Infinity;
    return (Date.now() - new Date(iso).getTime()) / 86400000;
  };

  const fmtRel = (iso) => {
    const d = daysAgo(iso);
    if (d < 1) return t('今天更新');
    if (d < 2) return t('昨天更新');
    if (d < 30) return state.locale === 'en' ? `${Math.floor(d)} days ago` : `${Math.floor(d)} 天前更新`;
    if (d < 365) return state.locale === 'en' ? `${Math.floor(d / 30)} months ago` : `${Math.floor(d / 30)} 个月前更新`;
    return state.locale === 'en' ? `${Math.floor(d / 365)} years ago` : `${Math.floor(d / 365)} 年前更新`;
  };

  const fmtDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString(state.locale === 'en' ? 'en-US' : 'zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '—';

  const badgeClass = (level) => (level === 'permissive' ? 'ok' : level === 'conditional' ? 'warn' : 'grey');

  const escapeHtml = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const TYPE_LABEL = {
    skill: t('技能包'),
    mcp: t('MCP 服务'),
    framework: t('框架 / SDK'),
    app: t('AI 应用'),
    model: t('模型'),
    tool: t('工具'),
  };

  const LANG_LABEL = {
    en: 'English',
    zh: state.locale === 'en' ? 'Chinese' : '中文',
    'zh-CN': state.locale === 'en' ? 'Chinese (Simplified)' : '简体中文',
    'zh-TW': state.locale === 'en' ? 'Chinese (Traditional)' : '繁體中文',
    'ja-JP': '日本語',
    'pt-BR': 'Português (Brasil)',
    'es-ES': 'Español (España)',
    'ko-KR': '한국어',
    ja: '日本語',
    ko: '한국어',
    ru: 'Русский',
    es: 'Español',
    fr: 'Français',
    de: 'Deutsch',
    pt: 'Português',
  };

  const CATEGORY_LABEL = {
    coding: t('编码开发'), design: t('设计创意'), writing: t('写作内容'), data: t('数据研究'),
    security: t('安全审计'), media: t('多媒体'), productivity: t('效率办公'),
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
    if (!src) return `<p class="install-empty">${t('该仓库没有 README。')}</p>`;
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

    const t = new Date(DATA.generatedAt);
    $('#syncTime').textContent = `${state.locale === 'en' ? 'Updated ' : '数据同步于 '}${t.toLocaleString(state.locale === 'en' ? 'en-US' : 'zh-CN', {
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
      ? `<span class="method muted">${t('见安装步骤')}</span>`
      : `<span class="method muted">${t('无安装命令')}</span>`;

    return localizeMarkup(`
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
        <span class="badge ${badgeClass(s.license.level)}">${escapeHtml(state.locale === 'en' ? ({ permissive: 'Commercial use', conditional: 'Conditional', noncommercial: 'Non-commercial', unknown: 'Unspecified' }[s.license.level] || s.license.label) : s.license.label)}</span>
      </div>
      <p class="card-desc">${escapeHtml(s.description || t('（作者未填写简介）'))}</p>
      <div class="card-methods">${methods}</div>
      <div class="card-foot">
        <span class="type-tag ${s.type}">${TYPE_LABEL[s.type] || t('项目')}</span>
        ${(s.readmeLangs || []).includes('zh') ? `<span class="mini-flag" title="${state.locale === 'en' ? 'Chinese README available' : '提供中文 README'}">${t('中文')}</span>` : ''}
        <span class="star"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.7l6.1-.9z"/></svg>${fmtNum(s.stars)}</span>
        ${s.language ? `<span class="dot"></span><span class="lang">${escapeHtml(s.language)}</span>` : ''}
        <span class="spacer"></span>
        <span>${fmtRel(s.updatedAt)}</span>
      </div>`);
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
      ? state.locale === 'en' ? `${list.length} projects${state.shown < list.length ? ` · showing ${slice.length}` : ''}` : `共 ${list.length} 个项目${state.shown < list.length ? `，已显示 ${slice.length} 个` : ''}`
      : '';
    $('#empty').hidden = list.length > 0;
    $('#moreBtn').hidden = slice.length >= list.length;
    if (!$('#moreBtn').hidden) {
      $('#moreBtn').textContent = state.locale === 'en' ? `Load more (${list.length - slice.length} remaining)` : `加载更多（还有 ${list.length - slice.length} 个）`;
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

    if (state.locale === 'en') {
      L.push('Help me install this AI open-source project locally using its official instructions, then explain how to use it.', '');
      L.push(`Project: ${s.fullName}${TYPE_LABEL[s.type] ? ` (${TYPE_LABEL[s.type]})` : ''}`);
      L.push(`Repository: ${s.url}`);
      if (s.description) L.push(`Description: ${s.description.replace(/\s+/g, ' ').slice(0, 110)}`);
      L.push(`License: ${s.license.spdx} (${({ permissive: 'Commercial use', conditional: 'Conditional', noncommercial: 'Non-commercial', unknown: 'Unspecified' }[s.license.level] || s.license.label)})`, '');
      if (cmds.length || notes.length) {
        L.push(`Official installation steps${s.install.anchor ? ` (from README “${s.install.anchor}”)` : ''}:`);
        if (notes.length) notes.slice(0, 2).forEach((n) => L.push(`· ${n}`));
        cmds.slice(0, 8).forEach((c, i) => L.push(`${i + 1}. ${c}`));
      } else L.push('No clear install commands were extracted. Read the Quick Start section in the repository README first.');
      L.push('', 'Requirements:',
        '1. Check the local environment and dependencies (Node, Python, Docker, package managers, etc.). Tell me what is missing; do not install system software without permission.',
        '2. Ask me before using sudo, deleting files, or changing global settings.',
        '3. If several installation methods are available, choose the safest and explain why.',
        '4. Give me a command to verify the installation and explain how to use the project.',
        '5. If installation fails, show the full error and suggest an alternative.');
      return L.join('\n');
    }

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
           <summary>${t('查看原始命令')}${s.install.anchor ? ` (README “${escapeHtml(s.install.anchor)}”)` : ''}</summary>
           <div class="install">${rawBody}</div>
         </details>`
      : `<details class="raw-cmds">
           <summary>${t('查看原始命令')}</summary>
           <div class="install"><div class="install-empty">README 中没有提取到明确的安装命令。</div></div>
         </details>`;

    return localizeMarkup(`
      <div class="prompt-box">
        <div class="prompt-head">
          <span class="prompt-title">复制给豆包 / WorkBuddy，让它帮你装</span>
          <button class="copy copy-prompt">复制提示词</button>
        </div>
        <pre class="prompt-body" id="promptText">${escapeHtml(prompt)}</pre>
        <div class="prompt-foot">提示词已带上仓库地址、官方步骤与安全约束，可直接粘贴给任意支持执行命令的智能体。</div>
      </div>
      ${raw}`);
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
      ? `<div class="license-note">${t('README 提及：')}${escapeHtml(s.commercialNote)}</div>`
      : '';
    return localizeMarkup(`
      <div class="d-facts">
        <div class="fact"><div class="fact-k">商用结论</div><div class="fact-v"><span class="badge ${badgeClass(lic.level)}">${escapeHtml(state.locale === 'en' ? ({ permissive: 'Commercial use', conditional: 'Conditional', noncommercial: 'Non-commercial', unknown: 'Unspecified' }[lic.level] || lic.label) : lic.label)}</span></div></div>
        <div class="fact"><div class="fact-k">许可证</div><div class="fact-v">${escapeHtml(lic.spdx || 'NOASSERTION')}</div></div>
        <div class="fact"><div class="fact-k">许可证名称</div><div class="fact-v">${escapeHtml(lic.name || '未提供')}</div></div>
      </div>
      <div class="license-note">${tip}</div>
      ${note}`);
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
    body.innerHTML = localizeMarkup(`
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
        <div class="fact"><div class="fact-k">收录分类</div><div class="fact-v">${(s.categories || []).map((c) => CATEGORY_LABEL[c] || c).join(state.locale === 'en' ? ', ' : '、') || '—'}</div></div>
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
    `);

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
        btn.textContent = t('已复制');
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
      state.lang = codes.find((code) => code === 'zh' || code.startsWith('zh-')) || codes[0] || '';
      state.mtLang = mtTarget(codes);
      state.mt = { status: 'idle', md: '', provider: '', truncated: false };

      renderTabs(s, codes);
      renderReadmeBody(s);
    } catch (e) {
      const box = $('#mdBox');
      if (box) box.innerHTML = state.locale === 'en'
        ? `<p class="install-empty">${escapeHtml(e.message)}. View it on GitHub.</p>`
        : `<p class="install-empty">${escapeHtml(e.message)}，请前往 GitHub 查看。</p>`;
    }
  }

  /** 没有双语 README 时，决定机翻成哪种语言 */
  function mtTarget(codes) {
    const has = (locale) => codes.some((code) => code.toLowerCase() === locale || code.toLowerCase().startsWith(`${locale}-`));
    if (has('zh') && has('en')) return '';
    if (!codes.length) return '';
    return has(state.locale) ? '' : state.locale;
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
        `<button class="md-tab mt" data-lang="mt">${LANG_LABEL[state.mtLang]}<span class="mt-mark">${t('机翻')}</span></button>`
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
      box.innerHTML = `<p class="install-empty">${t('该仓库没有可展示的 README。')}</p>`;
      return;
    }
    const cleaned = md.replace(/^\s*#\s+[^\n]*\n/, ''); // 去掉与标题重复的 H1
    const truncated = md.length >= 12000;
    box.innerHTML =
      mdToHtml(cleaned) +
      (truncated
        ? `<p class="md-truncated">${t('README 较长，此处仅展示前 12000 字。完整内容请前往 GitHub 仓库。')}</p>`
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
      box.innerHTML = `<p class="install-empty">${t('正在翻译，请稍候…')}</p>`;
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
    box.innerHTML = `<p class="install-empty">${t('正在翻译，请稍候…')}</p>`;

    const t0 = Date.now();
    try {
      const res = await window.SkillsHouseTranslate.translateMarkdown(md, from, to, (done, total) => {
        if (state.activeId !== s.id || state.lang !== 'mt') return;
        const pct = total ? Math.round((done / total) * 100) : 0;
        box.innerHTML = state.locale === 'en'
          ? `<p class="install-empty">Translating ${done}/${total} sections (${pct}%)…</p>`
          : `<p class="install-empty">正在翻译 ${done}/${total} 段（${pct}%）…</p>`;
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
    const note = state.locale === 'en'
      ? `<div class="mt-note"><strong>Machine translation</strong> by ${escapeHtml(provider || 'online translation')}. Terminology and code blocks may be inaccurate; refer to the original for important details. ${truncated ? 'Only the first 6,000 characters were translated.' : ''}</div>`
      : `<div class="mt-note"><strong>机器翻译</strong>由${escapeHtml(provider || '在线翻译')}生成，术语与代码块可能不准，关键信息请以原文为准。${truncated ? '本篇仅翻译了前 6000 字。' : ''}</div>`;
    const cleaned = (md || '').replace(/^\s*#\s+[^\n]*\n/, '');
    box.innerHTML =
      note +
      (cleaned.trim()
        ? mdToHtml(cleaned)
        : '<p class="install-empty">该 README 主要是代码块，没有可翻译的正文。</p>');
  }

  function paintMtError(box, msg) {
    box.innerHTML = state.locale === 'en'
      ? `<div class="mt-note error">Translation is temporarily unavailable${msg ? ` (${escapeHtml(msg)})` : ''}. Please view the original.</div>`
      : `<div class="mt-note error">翻译服务暂时不可用${msg ? `（${escapeHtml(msg)}）` : ''}，请查看原文。</div>`;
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
    const saved = readPreference('skills-radar-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = saved || (prefersDark ? 'dark' : 'light');
    $('#themeBtn').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      savePreference('skills-radar-theme', next);
    });
  }

  function init() {
    applyStaticLocale();
    $('#langBtn').addEventListener('click', () => {
      state.locale = state.locale === 'zh' ? 'en' : 'zh';
      savePreference('ai-radar-lang', state.locale);
      applyStaticLocale();
      renderStats();
      renderGrid();
      if (state.activeId) openDrawer(state.activeId);
    });
    if (!DATA || !DATA.skills) {
      $('#grid').innerHTML = state.locale === 'en'
        ? '<p class="empty-sub">Data file data/skills.js was not found. Run <code>node scripts/fetch.mjs</code> to fetch the data.</p>'
        : '<p class="empty-sub">未找到数据文件 data/skills.js，请先运行 <code>node scripts/fetch.mjs</code> 抓取数据。</p>';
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
