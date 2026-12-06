/* ============================================================
   梦食 Feedream — 交互逻辑
   纯原生 JS，无依赖、无构建。数据保存在 localStorage。
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'mengshi.v1';

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    body: document.body,

    shelfList: $('shelfList'),
    shelfSearch: $('shelfSearch'),
    shelfSearchClear: $('shelfSearchClear'),
    sortBtn: $('sortBtn'),
    dirBtn: $('dirBtn'),
    btnNewWork: $('btnNewWork'),
    btnBackArrow: $('btnBackArrow'),
  btnMore: $('btnMore'),
  moreMenu: $('moreMenu'),
  topTabs: $('topTabs'),
  topbar: document.querySelector('.topbar'),

    storyTitle: $('storyTitle'),
    synWrap: $('synWrap'),
    synToggle: $('synToggle'),
    synPreview: $('synPreview'),
    synopsis: $('storySynopsis'),
    synCount: $('synCount'),

    form: $('captureForm'),
    input: $('captureInput'),
    captureBody: $('captureBody'),
    captureToggle: $('captureToggle'),
    captureTags: $('captureTags'),
    captureKinds: $('captureKinds'),
    filterBar: $('filterBar'),
    fabStack: $('fabStack'),
    fabTop: $('fabTop'),
    fabNew: $('fabNew'),
    cardScroll: $('cardScroll'),
    cardList: $('cardList'),
    cardCount: $('cardCount'),
    cardSearch: $('cardSearch'),
    cardSearchClear: $('cardSearchClear'),

    tlScroll: $('tlScroll'),
    tlList: $('tlList'),
    tlCount: $('tlCount'),
    tlSearch: $('tlSearch'),
    tlSearchClear: $('tlSearchClear'),
    tlCollapse: $('tlCollapse'),
    tlFull: $('tlFull'),
    panelCharacters: $('panelCharacters'),
    charList: $('charList'),
    charDetail: $('charDetail'),
    charCount: $('charCount'),
    charHint: $('charHint'),
    charTitleWrap: $('charTitleWrap'),
    charBackTop: $('charBackTop'),
    charFull: $('charFull'),
    charCollapse: $('charCollapse'),
    charExpand: $('charExpand'),
    charScroll: $('charScroll'),
    charSearch: $('charSearch'),
    charSearchBar: $('charSearchBar'),
    charSearchClear: $('charSearchClear'),
    tlExpand: $('tlExpand'),
    tlAddBtn: $('tlAddBtn'),
    tlAddForm: $('tlAddForm'),
    tlNewText: $('tlNewText'),
    tlCancel: $('tlCancel'),
    tlAddSave: $('tlAddSave'),

    toast: $('toast'),
    modalMask: $('modalMask'),
    modalTitle: $('modalTitle'),
    modalMessage: $('modalMessage'),
    modalFacts: $('modalFacts'),
    modalInput: $('modalInput'),
    modalHint: $('modalHint'),
    modalOk: $('modalOk'),
    modalCancel: $('modalCancel'),
    fileImport: $('fileImport'),
    btnExport: $('btnExport'),
    btnImport: $('btnImport')
  };

  /* ---------------- 状态 ---------------- */

  var root = loadRoot();          // { version, currentWorkId, works }
  var state = null;               // 当前作品的视图别名 { story, cards, timeline }

  var editingCardId = null;
  var editingTlId = null;
  var insertAfterIndex = null;
  var addingTagFor = null;
  var captureTags = [];
  var kindFilter = 'all';
  var tlCollapsed = false;

  // 内置碎片类型：顺序即按钮顺序
  var KINDS = ['character', 'background', 'event', 'other'];
  var KIND_META = {
    character: { label: '人物', ph: '谁是你醒后念念不忘的？' },
    background: { label: '背景', ph: '你在何时清醒，又在何处入眠？' },
    event: { label: '事件', ph: '你曾经历过怎样的梦境？' },
    other: { label: '其他', ph: '还有什么，一时说不清的？' }
  };
  // 自定义分类用的配色（自动轮流分配）
  var KIND_COLORS = ['#5F7A8A', '#8A6F5F', '#6F7A5F', '#7A5F78', '#7A6F62'];
  var OTHER_COLOR = '#7A6F62';
  var KIND_COLOR = {
    character: '#266E64',
    background: '#C9603F',
    event: '#1F3864',
    other: OTHER_COLOR
  };
  var captureKind = 'character';
  var shelfSort = 'created';        // 'created' 按创建时间 / 'updated' 按最后修改
  var shelfDir = 'asc';             // 'asc' 顺序 / 'desc' 倒序
  var shelfQuery = '';              // 书架搜索词
  var openedCharId = null;          // 当前打开的人物卡
  var openCharGroups = { look: false, past: false, mind: false, misc: false };
  var charCardFilter = 'all';       // 人物档案右侧「相关碎片」的分类筛选
  var charEditingCardId = null;     // 右侧相关碎片里正在编辑的那条
  var openCharFields = {};          // 人物卡里哪些长字段被展开了

  var DEFAULT_TITLE = '梦食写作 · 把念头喂成故事';

  /* ---------------- 分类辅助 ---------------- */

  // 自定义分类属于作品，不跨作品共享
  function customKinds() {
    return (state && state.story && Array.isArray(state.story.kinds)) ? state.story.kinds : [];
  }

  function findCustomKind(id) {
    var list = customKinds();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function allKindIds() {
    var ids = KINDS.slice();
    customKinds().forEach(function (k) { ids.push(k.id); });
    return ids;
  }

  function kindLabel(id) {
    if (KIND_META[id]) return KIND_META[id].label;
    var k = findCustomKind(id);
    return k ? k.label : KIND_META.other.label;
  }

  function kindColor(id) {
    if (KIND_COLOR[id]) return KIND_COLOR[id];
    var k = findCustomKind(id);
    return k ? (k.color || OTHER_COLOR) : OTHER_COLOR;
  }

  function kindPlaceholder(id) {
    if (KIND_META[id]) return KIND_META[id].ph;
    var k = findCustomKind(id);
    return k ? ('关于「' + k.label + '」，想到什么就记一句') : KIND_META.other.ph;
  }

  function hexRgb(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return '122,111,98';
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /* ---------------- 人物档案：字段结构 ---------------- */

  var CHAR_BASIC = [
    { k: 'nick', label: '昵称/笔名/绰号' },
    { k: 'age', label: '年龄' },
    { k: 'gender', label: '性别' },
    { k: 'job', label: '职业' },
    { k: 'home', label: '故乡' }
  ];

  var CHAR_GROUPS = [
    {
      id: 'look', label: '人物形象',
      fields: [
        { k: 'height', label: '身高' },
        { k: 'build', label: '身材', scale: ['瘦削', '偏瘦', '中等', '偏胖', '肥胖'] },
        { k: 'physique', label: '体魄', scale: ['孱弱', '单薄', '普通', '矫健', '魁梧'] },
        { k: 'face', label: '人物相貌', long: true },
        { k: 'air', label: '形象及气质', long: true },
        { k: 'defect', label: '残疾 / 身体缺陷', long: true },
        { k: 'mark', label: '纹身 / 胎记 / 疤痕 / 特殊印记', long: true },
        { k: 'lookOther', label: '其他形象设定', long: true }
      ]
    },
    {
      id: 'past', label: '人物经历',
      fields: [
        { k: 'family', label: '原生家庭', long: true },
        { k: 'love', label: '情感经历', long: true },
        { k: 'money', label: '经济状态', long: true },
        { k: 'edu', label: '教育经历', long: true },
        { k: 'career', label: '职业经历', long: true },
        { k: 'migrate', label: '迁徙经历（人物所在地）', long: true },
        { k: 'social', label: '社会关系（同事 / 朋友 / 仇敌等）', long: true },
        { k: 'peak', label: '高光 / 低谷事件', long: true }
      ]
    },
    {
      id: 'mind', label: '人物心理',
      fields: [
        { k: 'belief', label: '理想与信念', long: true },
        { k: 'cherish', label: '珍视之物', long: true },
        { k: 'important', label: '重要之人', long: true },
        { k: 'place', label: '意义非凡之地', long: true },
        { k: 'desire', label: '欲望及欲望形成', long: true },
        { k: 'fear', label: '恐惧与阴影', long: true },
        { k: 'habit', label: '习惯与行为模式', long: true },
        { k: 'secret', label: '秘密 / 不可告人之事', long: true },
        { k: 'mental', label: '精神疾病（如果需要的话）', long: true }
      ]
    },
    {
      id: 'misc', label: '人物拾遗',
      fields: [
        { k: 'misc', label: 'ta 还有什么重要的事情？', long: true }
      ]
    }
  ];

  function characters() {
    return (state && state.story && Array.isArray(state.story.characters)) ? state.story.characters : [];
  }

  function findCharacter(id) {
    var list = characters();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function charByName(name) {
    var list = characters();
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === name) return list[i];
    }
    return null;
  }

  // 带某个标签的碎片数量
  function tagCardCount(tag) {
    var n = 0;
    state.cards.forEach(function (c) {
      if ((c.tags || []).indexOf(tag) !== -1) n++;
    });
    return n;
  }

  /* ---------------- 数据层 ---------------- */

  function normalizeCard(c) {
    // 分类可能是内置的「其他」，也可能是本作品的自定义分类，不能只认前三种
    if (typeof c.kind !== 'string' || !c.kind) c.kind = 'event';
    if (!Array.isArray(c.tags)) c.tags = [];
    return c;
  }

  function normalizeWork(w) {
    w.title = typeof w.title === 'string' ? w.title : '';
    w.synopsis = typeof w.synopsis === 'string' ? w.synopsis : '';
    if (!Array.isArray(w.cards)) w.cards = [];
    if (!Array.isArray(w.timeline)) w.timeline = [];
    if (!Array.isArray(w.kinds)) w.kinds = [];
    w.kinds = w.kinds.filter(function (k) {
      return k && typeof k.id === 'string' && typeof k.label === 'string';
    });
    if (!Array.isArray(w.characters)) w.characters = [];
    w.characters = w.characters.filter(function (c) {
      return c && typeof c.id === 'string';
    });
    w.characters.forEach(function (c) {
      c.name = typeof c.name === 'string' ? c.name : '未命名';
      if (!c.fields || typeof c.fields !== 'object') c.fields = {};
      if (!c.createdAt) c.createdAt = Date.now();
    });
    w.pinned = w.pinned === true;
    w.cards.forEach(normalizeCard);
    if (!w.createdAt) w.createdAt = Date.now();
    if (!w.updatedAt) w.updatedAt = w.createdAt;
    return w;
  }

  function makeWork(title) {
    var now = Date.now();
    return normalizeWork({
      id: uid('w'),
      title: title || '',
      synopsis: '',
      cards: [],
      timeline: [],
      createdAt: now,
      updatedAt: now
    });
  }

  function migrate(data) {
    // 新版：书架
    if (data && Array.isArray(data.works)) {
      data.works.forEach(normalizeWork);
      var has = data.works.some(function (w) { return w.id === data.currentWorkId; });
      if (!has) data.currentWorkId = data.works.length ? data.works[0].id : null;
      data.version = 3;
      return data;
    }
    // 旧版：单一作品
    if (data && Array.isArray(data.cards)) {
      var w = normalizeWork({
        id: uid('w'),
        title: (data.story && data.story.title) || '',
        synopsis: (data.story && data.story.synopsis) || '',
        cards: data.cards,
        timeline: Array.isArray(data.timeline) ? data.timeline : [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      return { version: 3, currentWorkId: w.id, works: [w] };
    }
    return { version: 3, currentWorkId: null, works: [] };
  }

  function loadRoot() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return migrate(JSON.parse(raw));
    } catch (e) { /* 数据损坏则重置 */ }
    return { version: 3, currentWorkId: null, works: [] };
  }

  function currentWork() {
    for (var i = 0; i < root.works.length; i++) {
      if (root.works[i].id === root.currentWorkId) return root.works[i];
    }
    return null;
  }

  function bindState() {
    var w = currentWork();
    state = w ? { story: w, cards: w.cards, timeline: w.timeline } : null;
  }

  // 只算「内容」的指纹：标题、梗概、分类、碎片、时间轴、人物档案。
  // 置顶、打开作品这种不算改动，不该刷新「最后修改时间」。
  function workFingerprint(w) {
    if (!w) return '';
    return JSON.stringify([
      w.title || '', w.synopsis || '',
      w.kinds || [], w.cards || [], w.timeline || [], w.characters || []
    ]);
  }

  var fpCache = {};

  // 启动时先给所有作品拍一次指纹，这样「只是打开看看」不会误改时间
  function primeFingerprints() {
    fpCache = {};
    (root.works || []).forEach(function (w) { fpCache[w.id] = workFingerprint(w); });
  }

  function saveRoot() {
    var w = currentWork();
    if (w) {
      var fp = workFingerprint(w);
      if (fpCache[w.id] !== fp) {
        w.updatedAt = Date.now();
        fpCache[w.id] = fp;
      }
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(root));
    } catch (e) {
      toast('保存失败：浏览器存储不可用或空间已满');
    }
  }

  function saveState() { saveRoot(); }

  /* ---------------- 工具 ---------------- */

  // 原地删除数组元素（不要用 arr = arr.filter，那会切断与作品数据的引用）
  function dropFrom(arr, test) {
    if (!Array.isArray(arr)) return;
    for (var i = arr.length - 1; i >= 0; i--) {
      if (test(arr[i])) arr.splice(i, 1);
    }
  }

  function uid(prefix) {
    return (prefix || 'c') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear()
      && d.getMonth() === now.getMonth()
      && d.getDate() === now.getDate();
    if (sameDay) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 '
      + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2000);
  }

  /* ---------------- 自定义弹窗 ---------------- */
  // prompt / confirm 的替代品：返回 Promise
  //   askText(...)    → resolve(输入的字符串) 或 resolve(null) 表示取消
  //   askConfirm(...) → resolve(true) 或 resolve(null) 表示取消

  var modalResolve = null;

  function modalClose(result) {
    if (!modalResolve) return;
    var done = modalResolve;
    modalResolve = null;
    els.modalMask.hidden = true;
    document.removeEventListener('keydown', modalKeydown, true);
    done(result);
  }

  function modalOkay() {
    if (!els.modalInput.hidden) {
      var v = els.modalInput.value;
      if (!String(v).trim()) { els.modalInput.focus(); return; }
      modalClose(v);
    } else {
      modalClose(true);
    }
  }

  function modalKeydown(e) {
    if (!modalResolve) return;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); modalClose(null); return;
    }
    if (e.key === 'Enter') {
      e.preventDefault(); e.stopPropagation(); modalOkay();
    }
  }

  function openModal(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (modalResolve) modalClose(null);      // 一次只开一个

      els.modalTitle.textContent = opts.title || '';
      els.modalMessage.textContent = opts.message || '';

      var facts = opts.facts || [];
      els.modalFacts.innerHTML = facts.map(function (f) {
        return '<li><span>' + esc(f.label) + '</span><b>' + esc(f.value) + '</b></li>';
      }).join('');

      var isInput = !!opts.input;
      els.modalInput.hidden = !isInput;
      if (isInput) {
        els.modalInput.value = (opts.input.value === undefined ? '' : opts.input.value);
        els.modalInput.placeholder = opts.input.placeholder || '';
        els.modalInput.maxLength = opts.input.maxlength || 40;
      }

      els.modalHint.textContent = opts.hint || '';

      els.modalOk.textContent = opts.confirmText || '确定';
      els.modalOk.className = 'modal-btn ' + (opts.danger ? 'modal-btn-danger' : 'modal-btn-primary');
      els.modalCancel.textContent = opts.cancelText || '取消';

      modalResolve = resolve;
      els.modalMask.hidden = false;
      document.addEventListener('keydown', modalKeydown, true);

      setTimeout(function () {
        if (isInput) {
          els.modalInput.focus();
          els.modalInput.select();
        } else {
          els.modalOk.focus();
        }
      }, 30);
    });
  }

  function askText(opts) { return openModal(opts); }
  function askConfirm(opts) { return openModal(opts); }

  els.modalOk.addEventListener('click', modalOkay);
  els.modalCancel.addEventListener('click', function () { modalClose(null); });
  els.modalMask.addEventListener('click', function (e) {
    if (e.target === els.modalMask) modalClose(null);
  });

  // 让 textarea 随内容自动增高（元素隐藏时跳过）
  function autoGrow(el, min, max) {
    if (!el || !el.offsetParent) return;
    el.style.height = 'auto';
    var h = el.scrollHeight;
    el.style.height = Math.min(Math.max(h, min), max) + 'px';
  }

  function findCard(id) {
    for (var i = 0; i < state.cards.length; i++) {
      if (state.cards[i].id === id) return state.cards[i];
    }
    return null;
  }

  function timelineIndexOfCard(cardId) {
    for (var i = 0; i < state.timeline.length; i++) {
      if (state.timeline[i].cardId === cardId) return i;
    }
    return -1;
  }

  function findTimelineEntry(tid) {
    for (var i = 0; i < state.timeline.length; i++) {
      if (state.timeline[i].id === tid) return i;
    }
    return -1;
  }

  /* ---------------- 故事信息 ---------------- */

  function renderStory() {
    els.storyTitle.value = state.story.title || '';
    els.synopsis.value = state.story.synopsis || '';

    // 每次进入作品，梗概默认收起（只留一行预览）
    els.synWrap.classList.add('is-collapsed');

    updateSynMeta();
    updateDocumentTitle();
  }

  function updateSynMeta() {
    var s = state.story.synopsis || '';
    els.synCount.textContent = s.length + ' 字';
    if (!s.trim()) {
      els.synPreview.textContent = '写一句？';
    } else {
      var one = s.replace(/\s+/g, ' ').trim();
      els.synPreview.textContent = one.length > 24 ? one.slice(0, 24) + '…' : one;
    }
  }

  function updateDocumentTitle() {
    var t = (state.story.title || '').trim();
    document.title = t ? (t + ' · 梦食写作') : DEFAULT_TITLE;
  }

  /* ---------------- 渲染 ---------------- */

  /* ---------------- 搜索 ---------------- */

  var cardQuery = '';
  var tlQuery = '';
  var charQuery = '';

  function matches(text, q) {
    if (!q) return true;
    return String(text).toLowerCase().indexOf(q.toLowerCase()) !== -1;
  }

  function highlight(text, q) {
    var src = String(text);
    if (!q) return esc(src);
    var lower = src.toLowerCase();
    var ql = q.toLowerCase();
    if (!ql) return esc(src);

    var out = '';
    var i = 0;
    while (true) {
      var idx = lower.indexOf(ql, i);
      if (idx === -1) { out += esc(src.slice(i)); break; }
      out += esc(src.slice(i, idx));
      out += '<mark>' + esc(src.slice(idx, idx + ql.length)) + '</mark>';
      i = idx + ql.length;
    }
    return out;
  }

  // 搜索人物：名字命中，或任意一个档案字段命中
  function charMatches(ch, q) {
    if (!q) return true;
    if (String(ch.name || '').toLowerCase().indexOf(q) !== -1) return true;
    var f = ch.fields || {};
    for (var k in f) {
      if (Object.prototype.hasOwnProperty.call(f, k) &&
          String(f[k] == null ? '' : f[k]).toLowerCase().indexOf(q) !== -1) return true;
    }
    return false;
  }

  function noResultHtml(scope, total) {
    return '<div class="empty">' +
      '<div class="empty-title">没有找到匹配的内容</div>' +
      '<div class="empty-text">' + total + ' 条里没有命中。换个词，或者' +
        '<button class="link-btn" data-action="clear-search" data-scope="' + scope + '" type="button">清空搜索</button>' +
      '</div>' +
    '</div>';
  }

  /* ---------------- 书架 ---------------- */

  function fmtDate(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var sameDay = d.getFullYear() === now.getFullYear()
      && d.getMonth() === now.getMonth()
      && d.getDate() === now.getDate();
    if (sameDay) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月';
  }

  function workTags(w) {
    var out = [];
    w.cards.forEach(function (c) {
      (c.tags || []).forEach(function (t) {
        if (out.indexOf(t) === -1) out.push(t);
      });
    });
    return out;
  }

  function sortLabel() {
    return shelfSort === 'created' ? '按创建时间' : '按最后修改时间';
  }

  function dirLabel() {
    return shelfDir === 'asc' ? '顺序 ↑' : '倒序 ↓';
  }

  function renderShelf() {
    if (els.sortBtn) els.sortBtn.textContent = sortLabel();
    if (els.dirBtn) els.dirBtn.textContent = dirLabel();
    if (els.shelfSearch) els.shelfSearch.value = shelfQuery;
    if (els.shelfSearchClear) els.shelfSearchClear.hidden = !shelfQuery;

    var q = shelfQuery.trim();

    var key = shelfSort === 'created' ? 'createdAt' : 'updatedAt';
    var dir = shelfDir === 'asc' ? 1 : -1;

    var list = root.works.filter(function (w) {
      if (!q) return true;
      if (matches(w.title || '', q)) return true;
      if (matches(w.synopsis || '', q)) return true;
      var tags = workTags(w);
      for (var t = 0; t < tags.length; t++) {
        if (matches(tags[t], q)) return true;
      }
      return false;
    }).sort(function (a, b) {
      // 置顶的永远在前；置顶之间再按当前排序方式
      var pa = a.pinned ? 1 : 0;
      var pb = b.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return ((a[key] || 0) - (b[key] || 0)) * dir;
    });

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      var tags = workTags(w);
      var tagHtml = '';
      if (tags.length) {
        var shown = tags.slice(0, 5);
        tagHtml = '<div class="work-tags">' +
          shown.map(function (t) {
            return '<span class="work-tag">' + highlight(t, q) + '</span>';
          }).join('') +
          (tags.length > shown.length
            ? '<span class="work-tag is-more">+' + (tags.length - shown.length) + '</span>'
            : '') +
          '</div>';
      }

      var stampText = shelfSort === 'created'
        ? ('建于 ' + fmtDate(w.createdAt))
        : ('改于 ' + fmtDate(w.updatedAt));

      html +=
        '<article class="work' + (w.pinned ? ' is-pinned' : '') + '" data-id="' + w.id + '">' +
          '<div class="work-main" data-action="open-work" data-id="' + w.id + '">' +
            '<h3 class="work-title">' + highlight(w.title || '未命名作品', q) + '</h3>' +
            '<p class="work-syn">' +
              (w.synopsis
                ? highlight(w.synopsis, q)
                : '<span class="is-empty-text">还没有梗概</span>') +
            '</p>' +
            '<div class="work-meta">' +
              '<span>' + w.cards.length + ' 条碎片</span>' +
              '<span>' + w.timeline.length + ' 条时间轴</span>' +
              '<span>' + stampText + '</span>' +
              '<button class="work-pin" data-action="pin-work" data-id="' + w.id + '" type="button"' +
                ' title="' + (w.pinned ? '取消置顶' : '置顶') + '">' +
                (w.pinned ? '已置顶' : '置顶') +
              '</button>' +
            '</div>' +
            tagHtml +
          '</div>' +
          '<button class="work-del" data-action="del-work" data-id="' + w.id + '" type="button">删除</button>' +
        '</article>';
    }

    if (q) {
      // 搜索中：没有结果就提示，有结果也不显示「新建」格子
      if (list.length === 0) {
        html = '<div class="empty shelf-empty">' +
          '<div class="empty-title">没有找到匹配的作品</div>' +
          '<div class="empty-text">试试别的词，或者' +
            '<button class="link-btn" data-action="clear-shelf-search" type="button">清空搜索</button>' +
          '</div>' +
        '</div>';
      }
    } else {
      // 末尾的「新建作品」空格子
      html +=
        '<button class="work-add" data-action="add-work" type="button">' +
          '<span class="work-add-plus">＋</span>' +
          '<span class="work-add-text">新建作品</span>' +
        '</button>';
    }

    els.shelfList.innerHTML = html;
  }

  function showShelf() {
    els.body.classList.remove('is-char-rel-collapsed');
    setCharFull(false);
    setTlFull(false);
    renderShelf();
    els.body.setAttribute('data-screen', 'shelf');
    els.btnBackArrow.hidden = true;
    if (els.topTabs) els.topTabs.hidden = true;
    syncTopbarHeight();
    els.fabStack.hidden = true;
    document.title = '梦食写作 · 书架';
  }

  function openWork(id, skipHistory) {
    var w = null;
    for (var i = 0; i < root.works.length; i++) {
      if (root.works[i].id === id) w = root.works[i];
    }
    if (!w) return;

    root.currentWorkId = id;
    bindState();
    saveRoot();

    editingCardId = null;
    editingTlId = null;
    insertAfterIndex = null;
    addingTagFor = null;
    captureTags = [];
    renderCaptureTags();
    setCaptureCollapsed(false);
    cardQuery = '';
    tlQuery = '';
    charQuery = '';
    kindFilter = 'all';
    captureKind = 'character';
    openedCharId = null;
    openCharGroups = { look: false, past: false, mind: false, misc: false };
    renderCaptureKinds();
    renderFilterBar();
    els.input.placeholder = kindPlaceholder(captureKind);
    setTlCollapsed(false);
    setCharFull(false);
    setTlFull(false);
    els.body.classList.remove('is-char-rel-collapsed');   // 相关碎片的收起状态不跨作品保留
    setTlFull(false);
    syncSearchUI();
    syncFilterUI();

    renderStory();
    render();
    els.body.setAttribute('data-screen', 'work');
    els.btnBackArrow.hidden = false;
    resetTabs();
    els.cardScroll.scrollTop = 0;
    els.tlScroll.scrollTop = 0;
    updateFabVisibility();

    // 让浏览器记一条历史，返回键才能退回书架
    if (!skipHistory) {
      try { history.pushState({ screen: 'work', workId: id }, ''); } catch (e) { /* file:// 下可能不可用 */ }
    }
  }

  // 第一次打开、书架还空着的时候，放一个示例作品
  function seedFirstWork() {
    var now = Date.now();
    var w = {
      id: uid('w'),
      title: '作品1',
      synopsis: '',
      createdAt: now,
      updatedAt: now,
      kinds: [],
      characters: [
        { id: uid('ch'), name: '某人', fields: {}, createdAt: now }
      ],
      cards: [
        { id: uid('c'), text: '某人', createdAt: now - 2000, kind: 'character', tags: ['某人'] },
        { id: uid('c'), text: '某地', createdAt: now - 1000, kind: 'background', tags: [] },
        { id: uid('c'), text: '某事', createdAt: now, kind: 'event', tags: [] }
      ],
      timeline: []
    };
    root.works.push(w);
    root.seeded = true;
    root.currentWorkId = w.id;
    return w;
  }

  function newWork() {
    askText({
      title: '给新作品起个名字',
      hint: '会创建在「我的书架」上，之后随时可以改',
      input: { placeholder: '比如：雨夜书店', maxlength: 30 }
    }).then(function (title) {
      if (title === null) return;
      var w = makeWork(String(title).trim());
      root.works.push(w);
      root.currentWorkId = w.id;
      bindState();
      saveRoot();

      // 新建之后停在书架上，不自动进去
      renderShelf();
      toast('已新建「' + (w.title || '未命名作品') + '」');

      var fresh = document.querySelector('#shelfList .work[data-id="' + w.id + '"]');
      if (fresh) {
        fresh.scrollIntoView({ block: 'nearest' });
        fresh.classList.add('is-new');
        setTimeout(function () { fresh.classList.remove('is-new'); }, 1500);
      }
    });
  }

  function deleteWork(id) {
    var w = null;
    for (var i = 0; i < root.works.length; i++) {
      if (root.works[i].id === id) w = root.works[i];
    }
    if (!w) return;

    askConfirm({
      title: '删除「' + (w.title || '未命名作品') + '」？',
      message: '这些内容会一起消失，删掉之后拿不回来。',
      facts: [
        { label: '碎片', value: w.cards.length + ' 条' },
        { label: '时间轴', value: w.timeline.length + ' 条' },
        { label: '人物档案', value: (w.characters || []).length + ' 个' }
      ],
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      root.works = root.works.filter(function (x) { return x.id !== id; });
      if (root.currentWorkId === id) {
        root.currentWorkId = root.works.length ? root.works[0].id : null;
      }
      saveRoot();
      renderShelf();
      toast('已删除作品');
    });
  }

  /* ---------------- 渲染 ---------------- */

  function render() {
    renderCards();
    renderTimeline();
    renderCharacters();
    updateFabVisibility();
  }

  function cardMatches(c, q) {
    if (!q) return true;
    if (matches(c.text, q)) return true;
    var tags = c.tags || [];
    for (var i = 0; i < tags.length; i++) {
      if (matches(tags[i], q)) return true;
    }
    return false;
  }

  function renderTagRow(card, q) {
    var tags = card.tags || [];
    var html = '<div class="card-tags">';

    for (var i = 0; i < tags.length; i++) {
      html +=
        '<span class="tag-chip">' +
          '<button class="tag-name" data-action="filter-tag" data-tag="' + esc(tags[i]) + '" type="button"' +
            ' title="只看带这个标签的碎片">' + highlight(tags[i], q) + '</button>' +
          '<button class="tag-x" data-action="del-tag" data-id="' + card.id + '" data-tag="' + esc(tags[i]) + '"' +
            ' type="button" aria-label="移除标签">×</button>' +
        '</span>';
    }

    if (addingTagFor === card.id) {
      html += '<input class="tag-input" data-role="tag-input" data-id="' + card.id + '"' +
        ' type="text" maxlength="12" placeholder="标签名，回车确认" autocomplete="off">';
      html += '<button class="tag-cancel" data-action="cancel-tag" type="button"' +
        ' aria-label="收起标签输入" title="收起">×</button>';
    } else {
      html += '<button class="tag-add" data-action="add-tag" data-id="' + card.id + '" type="button">＋ 标签</button>';
    }

    html += '<div class="tag-suggest" hidden></div>';

    return html + '</div>';
  }

  function renderCards() {
    var q = cardQuery;

    if (state.cards.length === 0) {
      els.cardCount.textContent = '0';
      els.cardList.innerHTML =
        '<div class="empty">' +
          '<div class="empty-title">还没有碎片</div>' +
          '<div class="empty-text">想到什么就写一句，哪怕只有五个字。<br>' +
          '也可以直接在右边的「时间轴」上开头写。</div>' +
        '</div>';
      return;
    }

    var list = state.cards.filter(function (c) {
      if (kindFilter !== 'all' && (c.kind || 'event') !== kindFilter) return false;
      return cardMatches(c, q);
    });

    if (list.length === 0) {
      els.cardCount.textContent = '0/' + state.cards.length;
      els.cardList.innerHTML =
        '<div class="empty">' +
          '<div class="empty-title">没有符合当前条件的碎片</div>' +
          '<div class="empty-text">换个词，或者' +
            '<button class="link-btn" data-action="reset-cards" type="button">显示全部</button>' +
          '</div>' +
        '</div>';
      return;
    }

    var filtered = !!q || kindFilter !== 'all';
    els.cardCount.textContent = filtered
      ? (list.length + '/' + state.cards.length)
      : String(state.cards.length);

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var card = list[i];
      var tlIdx = timelineIndexOfCard(card.id);
      var linked = tlIdx !== -1;
      // 在时间轴上的卡片，顺带显示它带着的时间标注
      var tlLabel = linked ? String(state.timeline[tlIdx].label || '').trim() : '';
      var kind = card.kind || 'event';
      // 分类可能被删掉，兜底成「其他」
      if (allKindIds().indexOf(kind) === -1) kind = 'other';
      var kindIsBuiltin = !!KIND_META[kind];

      if (editingCardId === card.id) {
        html +=
          '<article class="card card-edit" data-id="' + card.id + '">' +
            '<textarea data-role="edit-input" maxlength="500">' + esc(card.text) + '</textarea>' +
            '<div class="card-edit-foot">' +
              '<button class="btn btn-ghost" data-action="cancel-edit" data-id="' + card.id + '" type="button">取消</button>' +
              '<button class="btn btn-primary" data-action="save-edit" data-id="' + card.id + '" type="button">保存</button>' +
            '</div>' +
          '</article>';
        continue;
      }

      html +=
        '<article class="card' + (linked ? ' is-linked' : '') + '" data-id="' + card.id + '">' +
          '<p class="card-text">' + highlight(card.text, q) + '</p>' +
          renderTagRow(card, q) +
          '<div class="card-foot">' +
            '<div class="card-meta">' +
              '<button class="kind-tag is-' + kind + (kindIsBuiltin ? '' : ' is-custom') + '" data-action="toggle-kind" data-id="' + card.id + '" type="button"' +
                (kindIsBuiltin ? '' : ' style="color:' + kindColor(kind) + ';background:rgba(' + hexRgb(kindColor(kind)) + ',.13)"') +
                ' title="点击切换类型">' +
                esc(kindLabel(kind)) +
              '</button>' +
              '<span class="card-time">' + fmtTime(card.createdAt) + '</span>' +
            '</div>' +
            '<div class="card-tools">' +
              (linked
                ? '<span class="badge badge-linked" title="时间轴上的时间标注">' +
              '<svg class="badge-ico" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 2.6v10.4"/><circle cx="5" cy="5.6" r="1.4" fill="currentColor" stroke="none"/><circle cx="5" cy="10" r="1.4" fill="currentColor" stroke="none"/></svg>' + ' ' +
                    esc(tlLabel || '已在时间轴') + '</span>'
                : (kind !== 'background'
                    ? '<button class="btn-mini" data-action="to-timeline" data-id="' + card.id + '" type="button">加入时间轴</button>'
                    : '')) +
              '<button class="btn-mini" data-action="edit" data-id="' + card.id + '" type="button">编辑</button>' +
              '<button class="btn-mini" data-action="del-card" data-id="' + card.id + '" type="button">删除</button>' +
            '</div>' +
          '</div>' +
        '</article>';
    }
    els.cardList.innerHTML = html;
  }

  function renderTimeline() {
    if (state.timeline.length === 0) {
      els.tlCount.textContent = '0';
      els.tlList.classList.remove('is-filtered');
      els.tlList.innerHTML =
        '<div class="empty">' +
          '<div class="empty-title">时间轴还是空的</div>' +
          '<div class="empty-text">用下面的「＋ 在这里加一条」直接写，<br>' +
          '或者在碎片里点「加入时间轴」。</div>' +
        '</div>';
      return;
    }

    var q = tlQuery;
    var rows = [];

    for (var k = 0; k < state.timeline.length; k++) {
      var e = state.timeline[k];
      var c = findCard(e.cardId);
      if (!c) continue;
      if (q && !matches(c.text, q) && !matches(e.label || '', q)) continue;
      rows.push({ entry: e, card: c, realIndex: k });
    }

    els.tlList.classList.toggle('is-filtered', !!q);
    els.tlCount.textContent = q
      ? (rows.length + '/' + state.timeline.length)
      : String(state.timeline.length);

    if (rows.length === 0) {
      els.tlList.innerHTML = noResultHtml('timeline', state.timeline.length);
      return;
    }

    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var entry = rows[i].entry;
      var card = rows[i].card;
      var realIndex = rows[i].realIndex;
      var isEditing = editingTlId === entry.id;

      html +=
        '<div class="tl-item' + (isEditing ? ' is-editing' : '') + '" data-tid="' + entry.id + '">' +
          '<div class="tl-axis">' +
            '<span class="tl-dot"></span>' +
            '<span class="tl-handle" data-role="tl-handle" data-tid="' + entry.id + '"' +
              ' title="按住拖动，调整顺序"></span>' +
          '</div>' +
          '<div class="tl-body">' +
            '<input class="tl-label' + (q && matches(entry.label || '', q) ? ' is-match' : '') + '"' +
              ' type="text" data-role="tl-label" data-tid="' + entry.id + '"' +
              ' maxlength="40" placeholder="什么时候？（十年前 / 第三天 / 某个冬天）"' +
              ' value="' + esc(entry.label || '') + '">';

      if (isEditing) {
        html +=
              '<textarea class="tl-text-edit" data-role="tl-edit-input" maxlength="500">' + esc(card.text) + '</textarea>' +
              '<div class="tl-tools tl-tools-edit">' +
                '<button class="btn btn-ghost" data-action="cancel-tl-edit" data-tid="' + entry.id + '" type="button">取消</button>' +
                '<button class="btn btn-primary" data-action="save-tl-edit" data-tid="' + entry.id + '" type="button">保存</button>' +
              '</div>';
      } else {
        var tlTags = (card.tags && card.tags.length)
          ? '<div class="tl-tags">' +
              card.tags.map(function (t) {
                return '<span class="tl-tag">' + highlight(t, q) + '</span>';
              }).join('') +
            '</div>'
          : '';

        html +=
              '<p class="tl-text">' + highlight(card.text, q) + '</p>' +
              tlTags +
              '<div class="tl-tools">' +
                '<span class="tl-pos">第 ' + (realIndex + 1) + ' 个</span>' +
                '<button class="btn-mini btn-mini-add" data-action="insert" data-index="' + realIndex + '" type="button">＋ 添加</button>' +
                '<button class="btn-mini" data-action="edit-tl" data-tid="' + entry.id + '" type="button">编辑</button>' +
                '<button class="btn-mini" data-action="del-tl" data-tid="' + entry.id + '" type="button">移除</button>' +
              '</div>';
      }

      html +=
          '</div>' +
        '</div>';

      if (insertAfterIndex === realIndex) {
        html +=
          '<div class="tl-insert">' +
            '<textarea class="tl-insert-input" data-role="insert-input" rows="2" maxlength="500"' +
              ' placeholder="在这条后面发生了什么？"></textarea>' +
            '<div class="tl-insert-foot">' +
              '<span class="tl-insert-hint">Ctrl / ⌘ + 回车保存</span>' +
              '<div class="tl-insert-btns">' +
                '<button class="btn btn-ghost" data-action="cancel-insert" type="button">取消</button>' +
                '<button class="btn btn-primary" data-action="save-insert" data-index="' + realIndex + '" type="button">加入</button>' +
              '</div>' +
            '</div>' +
          '</div>';
      }
    }
    els.tlList.innerHTML = html;
  }

  /* ---------------- 卡片操作 ---------------- */

  function addCard(text) {
    var content = String(text).trim();
    if (!content) return false;

    var kind = captureKind;
    state.cards.unshift({
      id: uid('c'),
      text: content,
      createdAt: Date.now(),
      kind: kind,
      tags: captureTags.slice()
    });
    captureTags = [];
    renderCaptureTags();
    saveState();

    // 新内容如果会被当前筛选挡住，就把筛选清掉，避免“刚加的不见了”
    if (cardQuery || (kindFilter !== 'all' && kindFilter !== kind)) {
      cardQuery = '';
      kindFilter = 'all';
      syncSearchUI();
      syncFilterUI();
    }

    render();
    els.cardScroll.scrollTop = 0;
    return true;
  }

  function saveCardEdit(id) {
    var card = findCard(id);
    if (!card) return;
    var box = els.cardList.querySelector('[data-role="edit-input"]');
    if (!box) return;
    var text = box.value.trim();
    if (!text) { toast('内容不能为空'); return; }
    card.text = text;
    editingCardId = null;
    saveState();
    render();
    toast('已保存');
  }

  function deleteCard(id) {
    var inTimeline = timelineIndexOfCard(id) !== -1;
    askConfirm({
      title: '删除这条碎片？',
      message: inTimeline
        ? '它也在时间轴上，删掉之后那一节会一起移除。'
        : '删掉之后拿不回来。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;

      dropFrom(state.cards, function (c) { return c.id === id; });
      dropFrom(state.timeline, function (t) { return t.cardId === id; });
      if (editingCardId === id) editingCardId = null;
      var gone = state.timeline.filter(function (t) { return t.id === editingTlId; }).length === 0;
      if (gone) editingTlId = null;
      saveState();
      render();
      toast('已删除');
    });
  }

  function addToTimeline(cardId) {
    if (timelineIndexOfCard(cardId) !== -1) {
      toast('这条已经在时间轴上了');
      return;
    }
    // 新加入的排在时间轴最前面
    state.timeline.unshift({ id: uid('t'), cardId: cardId, label: '' });
    saveState();
    render();
    els.tlScroll.scrollTop = 0;
    toast('已加入时间轴');
  }

  /* ---------------- 时间轴操作 ---------------- */

  // 在时间轴指定位置插入一条（同时存成碎片，保证数据只有一份）
  function addTimelineAt(text, atIndex) {
    var content = String(text).trim();
    if (!content) { toast('内容不能为空'); return false; }

    var card = {
      id: uid('c'),
      text: content,
      createdAt: Date.now(),
      kind: 'event',
      origin: 'timeline'
    };
    state.cards.unshift(card);

    var pos = Math.max(0, Math.min(atIndex, state.timeline.length));
    state.timeline.splice(pos, 0, { id: uid('t'), cardId: card.id, label: '' });

    saveState();
    if (tlQuery) { tlQuery = ''; syncSearchUI(); }
    render();
    return true;
  }

  function addTimelineDirect(text) {
    return addTimelineAt(text, state.timeline.length);
  }

  function saveTlEdit(tid) {
    var i = findTimelineEntry(tid);
    if (i < 0) return;
    var box = els.tlList.querySelector('[data-role="tl-edit-input"]');
    if (!box) return;
    var text = box.value.trim();
    if (!text) { toast('内容不能为空'); return; }
    var card = findCard(state.timeline[i].cardId);
    if (!card) return;
    card.text = text;
    editingTlId = null;
    saveState();
    render();
    toast('已保存');
  }

  /* ---------------- 时间轴拖动排序 ---------------- */

  var drag = null;
  var dragRaf = null;

  function beginDrag(e) {
    if (drag) return;
    if (e.button !== undefined && e.button > 0) return;

    var handle = e.target.closest('[data-role="tl-handle"]');
    if (!handle) return;

    if (tlQuery) {
      toast('搜索状态下不能拖动排序，先清空搜索');
      return;
    }

    var item = handle.closest('.tl-item');
    if (!item) return;

    var items = Array.prototype.slice.call(els.tlList.querySelectorAll('.tl-item'));
    if (items.length < 2) return;

    var index = items.indexOf(item);
    if (index < 0) return;

    e.preventDefault();

    var line = document.createElement('div');
    line.className = 'tl-drop-line';
    line.hidden = true;
    els.tlList.appendChild(line);

    drag = {
      index: index,
      item: item,
      items: items,
      startY: e.clientY,
      lastY: e.clientY,
      startScrollTop: els.tlScroll.scrollTop,
      target: index,
      line: line,
      pointerId: e.pointerId,
      itemTop: item.offsetTop,
      itemHeight: item.offsetHeight,
      listHeight: els.tlList.offsetHeight
    };

    item.classList.add('is-dragging');
    document.body.classList.add('is-dragging-tl');

    dragRaf = requestAnimationFrame(autoScrollLoop);
  }

  // 把拖动项跟到指针位置，并更新落点
  function applyDragVisual() {
    if (!drag) return;

    var scrolled = els.tlScroll.scrollTop - drag.startScrollTop;
    var dy = drag.lastY - drag.startY + scrolled;

    // 不让拖动块跑出列表范围
    var minDy = -drag.itemTop;
    var maxDy = drag.listHeight - drag.itemTop - drag.itemHeight;
    if (maxDy < minDy) maxDy = minDy;
    if (dy > maxDy) dy = maxDy;
    if (dy < minDy) dy = minDy;

    drag.item.style.transform = 'translateY(' + dy + 'px)';
    updateDropTarget();
  }

  // 靠近上下边缘时自动滚动（到顶／到底就停）
  function autoScrollLoop() {
    if (!drag) return;

    var box = els.tlScroll.getBoundingClientRect();
    var edge = 76;
    var maxSpeed = 16;
    var speed = 0;
    var nearBottom = drag.lastY > box.bottom - edge;

    if (drag.lastY < box.top + edge) {
      speed = -Math.min(maxSpeed, Math.ceil((box.top + edge - drag.lastY) / 4));
    } else if (nearBottom) {
      speed = Math.min(maxSpeed, Math.ceil((drag.lastY - (box.bottom - edge)) / 4));
    }

    if (speed !== 0) {
      var maxScroll = els.tlScroll.scrollHeight - els.tlScroll.clientHeight;
      if (nearBottom && els.tlScroll.scrollTop >= maxScroll - 0.5) speed = 0;
      if (!nearBottom && els.tlScroll.scrollTop <= 0.5) speed = 0;
    }

    if (speed !== 0) {
      els.tlScroll.scrollTop += speed;
      applyDragVisual();
    }

    dragRaf = requestAnimationFrame(autoScrollLoop);
  }

  function updateDropTarget() {
    var listRect = els.tlList.getBoundingClientRect();
    // 指针超出列表范围时，收敛到列表内，避免落点乱跳
    var y = Math.max(listRect.top, Math.min(listRect.bottom, drag.lastY));

    // 其余项的位置（拖动项已脱离文档流视觉位置，跳过它）
    var others = [];
    for (var i = 0; i < drag.items.length; i++) {
      if (i === drag.index) continue;
      others.push({ el: drag.items[i], rect: drag.items[i].getBoundingClientRect() });
    }
    if (others.length === 0) return;

    var target = 0;
    for (var j = 0; j < others.length; j++) {
      if (y > others[j].rect.top + others[j].rect.height / 2) target = j + 1;
    }
    drag.target = target;

    var listTop = els.tlList.getBoundingClientRect().top;
    var yPos = (target >= others.length)
      ? others[others.length - 1].rect.bottom
      : others[target].rect.top;

    drag.line.style.top = (yPos - listTop - 1) + 'px';
    drag.line.hidden = false;
  }

  function endDrag(commit) {
    if (!drag) return;
    var d = drag;
    drag = null;

    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = null; }

    d.item.classList.remove('is-dragging');
    d.item.style.transform = '';
    document.body.classList.remove('is-dragging-tl');
    if (d.line && d.line.parentNode) d.line.parentNode.removeChild(d.line);

    var changed = commit && d.target !== d.index;

    if (changed) {
      var entry = state.timeline.splice(d.index, 1)[0];
      state.timeline.splice(d.target, 0, entry);
      insertAfterIndex = null;
      saveState();
    }

    renderTimeline();

    if (changed) toast('顺序已调整');
  }

  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('[data-role="tl-handle"]')) return;
    beginDrag(e);
  });

  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.lastY = e.clientY;
    applyDragVisual();
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  document.addEventListener('pointerup', function (e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    endDrag(true);
  });

  document.addEventListener('pointercancel', function () {
    if (drag) endDrag(false);
  });

  function removeEntry(tid) {
    dropFrom(state.timeline, function (t) { return t.id === tid; });
    if (editingTlId === tid) editingTlId = null;
    insertAfterIndex = null;
    saveState();
    render();
    toast('已移除（碎片仍保留）');
  }

  /* ---------------- 故事信息事件 ---------------- */

  els.storyTitle.addEventListener('input', function () {
    state.story.title = els.storyTitle.value;
    saveState();
    updateDocumentTitle();
  });

  els.synopsis.addEventListener('input', function () {
    state.story.synopsis = els.synopsis.value;
    saveState();
    updateSynMeta();
    autoGrow(els.synopsis, 58, 220);
  });

  els.synToggle.addEventListener('click', function () {
    els.synWrap.classList.toggle('is-collapsed');
    if (!els.synWrap.classList.contains('is-collapsed')) {
      autoGrow(els.synopsis, 58, 220);
      els.synopsis.focus();
    }
  });

  /* ---------------- 搜索事件 ---------------- */

  function syncSearchUI() {
    els.cardSearch.value = cardQuery;
    els.tlSearch.value = tlQuery;
    els.cardSearchClear.hidden = !cardQuery;
    els.tlSearchClear.hidden = !tlQuery;
    if (els.charSearch) els.charSearch.value = charQuery;
    if (els.charSearchClear) els.charSearchClear.hidden = !charQuery.trim();
  }

  function syncFilterUI() {
    document.querySelectorAll('.chip[data-filter]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-filter') === kindFilter);
    });
  }

  /* ---------------- 碎片类型 ---------------- */

  function renderCaptureKinds() {
    if (!els.captureKinds) return;
    var ids = allKindIds();
    var html = '';

    ids.forEach(function (id) {
      var builtin = !!KIND_META[id];
      var active = id === captureKind;
      var style = '';
      if (!builtin) {
        var c = kindColor(id);
        style = active
          ? ' style="background:' + c + ';border-color:' + c + ';color:#fff"'
          : ' style="color:' + c + ';border-color:' + c + '66"';
      }
      html += '<button class="kind-opt' + (active ? ' is-active' : '') + '" data-kind="' + id + '"' +
        ' type="button"' + style + '>' + esc(kindLabel(id)) + '</button>';

      // 选中的自定义分类：旁边给「改名」和「删除」
      if (active && !builtin) {
        html += '<button class="kind-edit" type="button" data-action="rename-kind" data-kind="' + id + '"' +
          ' title="给这个分类改名">改名</button>';
        html += '<button class="kind-del" type="button" data-action="del-kind" data-kind="' + id + '"' +
          ' title="删除这个分类">×</button>';
      }
    });

    html += '<button class="kind-add" type="button" data-action="add-kind" title="新建一个分类">＋</button>';
    els.captureKinds.innerHTML = html;
  }

  function renderFilterBar() {
    if (!els.filterBar) return;
    var html = '<button class="chip' + (kindFilter === 'all' ? ' is-active' : '') +
      '" data-filter="all" type="button">全部</button>';

    allKindIds().forEach(function (id) {
      var builtin = !!KIND_META[id];
      var style = builtin ? '' : ' style="border-color:' + kindColor(id) + '66"';
      html += '<button class="chip' + (kindFilter === id ? ' is-active' : '') +
        '" data-filter="' + id + '" type="button"' + style + '>' + esc(kindLabel(id)) + '</button>';
    });

    els.filterBar.innerHTML = html;
  }

  function setCaptureKind(id) {
    if (allKindIds().indexOf(id) === -1) return;
    captureKind = id;
    renderCaptureKinds();
    els.input.placeholder = kindPlaceholder(captureKind);
  }

  function addKind() {
    askText({
      title: '新建一个分类',
      hint: '最多 6 个字。分类只属于当前这个作品，不跟别的作品共享。',
      input: { placeholder: '比如：伏笔', maxlength: 6 }
    }).then(function (name) {
      if (name === null) return;
      name = String(name).trim().slice(0, 6);
      if (!name) { toast('名字不能为空'); return; }

      var exists = allKindIds().some(function (id) {
        return kindLabel(id) === name;
      });
      if (exists) { toast('已经有「' + name + '」这个分类了'); return; }

      if (!Array.isArray(state.story.kinds)) state.story.kinds = [];
      var list = state.story.kinds;
      var kind = {
        id: uid('k'),
        label: name,
        color: KIND_COLORS[list.length % KIND_COLORS.length]
      };
      list.push(kind);
      saveState();
      setCaptureKind(kind.id);
      renderFilterBar();
      toast('已新建分类「' + name + '」');
    });
  }

  function renameKind(id) {
    var k = findCustomKind(id);
    if (!k) return;

    askText({
      title: '给「' + k.label + '」改个名字',
      hint: '最多 6 个字。用到这个分类的碎片会跟着改。',
      input: { value: k.label, maxlength: 6 }
    }).then(function (name) {
      if (name === null) return;
      name = String(name).trim().slice(0, 6);
      if (!name) { toast('名字不能为空'); return; }
      if (name === k.label) return;

      var dup = allKindIds().some(function (x) {
        return x !== id && kindLabel(x) === name;
      });
      if (dup) { toast('已经有「' + name + '」这个分类了'); return; }

      k.label = name;
      saveState();
      renderCaptureKinds();
      renderFilterBar();
      if (captureKind === id) els.input.placeholder = kindPlaceholder(id);
      renderCards();
      toast('已改名为「' + name + '」');
    });
  }

  function deleteKind(id) {
    var k = findCustomKind(id);
    if (!k) return;

    var used = 0;
    state.cards.forEach(function (c) { if (c.kind === id) used++; });

    askConfirm({
      title: '删除分类「' + k.label + '」？',
      message: used ? '碎片不会被删掉，只是回到「其他」。' : '这个分类还没有碎片在用。',
      facts: used ? [{ label: '会变成「其他」的碎片', value: used + ' 条' }] : [],
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;

      state.cards.forEach(function (c) { if (c.kind === id) c.kind = 'other'; });
      state.story.kinds = state.story.kinds.filter(function (x) { return x.id !== id; });
      if (kindFilter === id) kindFilter = 'all';
      if (captureKind === id) captureKind = 'character';

      saveState();
      renderCaptureKinds();
      renderFilterBar();
      render();
      toast('已删除分类');
    });
  }

  els.captureKinds.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;

    var del = t.closest('[data-action="del-kind"]');
    if (del) { deleteKind(del.getAttribute('data-kind')); return; }
    var ren = t.closest('[data-action="rename-kind"]');
    if (ren) { renameKind(ren.getAttribute('data-kind')); return; }
    if (t.closest('[data-action="add-kind"]')) { addKind(); return; }
    var opt = t.closest('.kind-opt');
    if (opt) { setCaptureKind(opt.getAttribute('data-kind')); return; }
  });

  // 横向溢出的行：鼠标滚轮直接横着滚（桌面版不用按住 Shift）
  function bindWheelScroll(el) {
    if (!el) return;
    el.addEventListener('wheel', function (e) {
      if (el.scrollWidth <= el.clientWidth + 1) return;   // 没溢出就交给页面
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      var before = el.scrollLeft;
      el.scrollLeft = before + d;
      if (el.scrollLeft !== before) e.preventDefault();
    }, { passive: false });
  }

  bindWheelScroll(els.captureKinds);
  bindWheelScroll(els.filterBar);

  els.filterBar.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.chip[data-filter]');
    if (!btn) return;
    kindFilter = btn.getAttribute('data-filter');
    syncFilterUI();
    renderCards();
  });

  function toggleKind(id) {
    var card = findCard(id);
    if (!card) return;
    var ids = allKindIds();
    var cur = card.kind || 'event';
    if (ids.indexOf(cur) === -1) cur = 'other';
    var next = ids[(ids.indexOf(cur) + 1) % ids.length];
    card.kind = next;
    saveState();
    render();
    toast('已改为「' + kindLabel(next) + '」');
  }

  /* ---------------- 人物档案 ---------------- */

  var CHAR_LONG_ATTRS = ' rows="2"';

  function charFieldValue(ch, k) {
    return (ch.fields && ch.fields[k]) || '';
  }

  function renderCharacters() {
    if (!els.charList) return;

    var all = characters().slice().sort(function (a, b) {
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
    var cq = charQuery.trim().toLowerCase();
    var list = cq ? all.filter(function (ch) { return charMatches(ch, cq); }) : all;
    els.charCount.textContent = String(list.length);

    var opened = openedCharId ? findCharacter(openedCharId) : null;
    if (openedCharId && !opened) openedCharId = null;

    els.charList.hidden = !!opened;
    els.charDetail.hidden = !opened;
    if (els.charSearchBar) els.charSearchBar.hidden = !!opened;
    if (els.charSearchClear) els.charSearchClear.hidden = !cq;
    if (els.charSearch) els.charSearch.value = charQuery;
    els.charHint.textContent = opened ? 'ta拥有着怎样的人生？' : '点开一张卡，填写ta的档案';

    // 打开某个人物时，面板头里「人物档案」换成「‹ 全部人物」
    if (els.charTitleWrap) els.charTitleWrap.hidden = !!opened;
    if (els.charBackTop) els.charBackTop.hidden = !opened;
    if (els.topTabs && openTabs.length) {
      refreshTabLabels();
      renderTopTabs();
    }

    if (opened) {
      if (els.charList.innerHTML !== '') els.charList.innerHTML = '';
      renderCharDetail(opened);
      return;
    }

    if (els.charDetail.innerHTML !== '') els.charDetail.innerHTML = '';

    if (cq && list.length === 0) {
      els.charList.innerHTML = noResultHtml('characters', all.length);
      return;
    }

    var html = '';
    list.forEach(function (ch) {
      var n = tagCardCount(ch.name);
      html +=
        '<button class="char-card" data-action="open-char" data-id="' + ch.id + '" type="button">' +
          '<span class="char-card-name">' + esc(ch.name) + '</span>' +
          '<span class="char-card-meta">' + (n ? n + ' 条碎片' : '还没有相关碎片') + '</span>' +
        '</button>';
    });
    html +=
      '<button class="char-add" data-action="new-char" type="button">' +
        '<span class="char-add-plus">＋</span>' +
        '<span class="char-add-text">新建人物</span>' +
      '</button>';

    els.charList.innerHTML = html;
  }

  // 带这个人物标签的碎片（可按分类筛）
  function relatedCardsFor(ch) {
    var name = ch.name;
    return state.cards.filter(function (c) {
      if ((c.tags || []).indexOf(name) === -1) return false;
      var k = c.kind || 'event';
      if (allKindIds().indexOf(k) === -1) k = 'other';
      if (charCardFilter !== 'all' && k !== charCardFilter) return false;
      return true;
    });
  }

  function renderCharDetail(ch) {
    var n = tagCardCount(ch.name);

    var html =
      '<div class="char-form">' +
      '<div class="char-detail-head">' +
        '<button class="char-del" data-action="del-char" data-id="' + ch.id + '" type="button">删除档案</button>' +
      '</div>' +

      '<label class="char-name-label">姓名</label>' +
      '<input class="char-name" id="charNameInput" type="text" maxlength="20" value="' + esc(ch.name) + '">' +
      '<p class="char-tag-hint">标签「' + esc(ch.name) + '」关联着 ' + n + ' 条碎片</p>' +

      '<div class="char-basic">';

    CHAR_BASIC.forEach(function (f) {
      html +=
        '<label class="char-field">' +
          '<span class="char-field-label">' + f.label + '</span>' +
          '<input class="char-input" type="text" data-char-field="' + f.k + '"' +
            ' value="' + esc(charFieldValue(ch, f.k)) + '">' +
        '</label>';
    });

    html += '</div><div class="char-groups">';

    CHAR_GROUPS.forEach(function (g) {
      var open = !!openCharGroups[g.id];
      html +=
        '<div class="char-group' + (open ? ' is-open' : '') + '">' +
          '<button class="char-group-head" data-action="toggle-char-group" data-group="' + g.id + '" type="button">' +
            '<span class="char-group-title">' + g.label + '</span>' +
            '<span class="char-group-chev">' + (open ? '▾' : '▸') + '</span>' +
          '</button>';

      if (open) {
        html += '<div class="char-group-body">';
        g.fields.forEach(function (f) {
          var v = charFieldValue(ch, f.k);

          if (f.scale) {
            html +=
              '<div class="char-field is-scale">' +
                '<span class="char-field-label">' + f.label + '</span>' +
                '<div class="char-scale" data-char-field="' + f.k + '">' +
                  f.scale.map(function (opt) {
                    return '<button class="char-scale-opt' + (v === opt ? ' is-on' : '') + '"' +
                      ' type="button" data-action="set-scale" data-scale="' + esc(opt) + '"' +
                      ' data-key="' + f.k + '">' + opt + '</button>';
                  }).join('') +
                '</div>' +
              '</div>';
            return;
          }

          // 长字段：平时收成一行（像梗概那样），点开才是输入框
          if (f.long) {
            var isOpen = !!openCharFields[f.k];
            var preview = v ? String(v).replace(/\s+/g, ' ').slice(0, 60) : '';
            html +=
              '<div class="char-field is-long ' + (isOpen ? 'is-open' : 'is-collapsed') + '">' +
                '<button class="char-sub-toggle" data-action="toggle-char-field" data-key="' + f.k + '" type="button">' +
                  '<span class="char-field-label">' + f.label + '</span>' +
                  '<span class="char-sub-preview">' + esc(preview) + '</span>' +
                  '<span class="char-sub-chev">' + (isOpen ? '▾' : '▸') + '</span>' +
                '</button>' +
                '<div class="char-sub-body">' +
                  '<textarea class="char-input" data-char-field="' + f.k + '"' + CHAR_LONG_ATTRS + '>' + esc(v) + '</textarea>' +
                '</div>' +
              '</div>';
            return;
          }

          html +=
            '<label class="char-field">' +
              '<span class="char-field-label">' + f.label + '</span>' +
              '<input class="char-input" type="text" data-char-field="' + f.k + '" value="' + esc(v) + '">' +
            '</label>';
        });
        html += '</div>';
      }

      html += '</div>';
    });

    html += '</div></div>';

    /* ---- 右栏：相关碎片（全屏时才显示） ---- */

    var rel = relatedCardsFor(ch);

    html += '<aside class="char-related">' +
      '<button class="char-rel-toggle" data-action="expand-related" type="button" title="展开相关碎片">' +
        '<span class="char-rel-toggle-chev">‹</span>' +
        '<span class="char-rel-toggle-text">相关碎片</span>' +
      '</button>' +
      '<div class="char-related-inner">' +
      '<div class="char-related-head">' +
        '<span class="char-related-title">相关碎片</span>' +
        '<span class="count">' + rel.length + '</span>' +
        '<button class="char-rel-collapse" data-action="collapse-related" type="button">收起</button>' +
      '</div>' +
      '<p class="char-related-hint">带着「' + esc(ch.name) + '」标签的碎片都在这里</p>' +
      '<div class="char-related-filter">' +
        '<button class="chip' + (charCardFilter === 'all' ? ' is-active' : '') +
          '" data-action="char-card-filter" data-kind="all" type="button">全部</button>';

    allKindIds().forEach(function (id) {
      html += '<button class="chip' + (charCardFilter === id ? ' is-active' : '') +
        '" data-action="char-card-filter" data-kind="' + id + '" type="button">' +
        esc(kindLabel(id)) + '</button>';
    });

    html += '</div><div class="char-related-list">';

    if (rel.length === 0) {
      html += '<div class="char-related-empty">' +
        (charCardFilter === 'all' ? '还没有带这个标签的碎片' : '这个分类下还没有') +
        '</div>';
    } else {
      rel.forEach(function (c) {
        var k = c.kind || 'event';
        if (allKindIds().indexOf(k) === -1) k = 'other';

        if (charEditingCardId === c.id) {
          html += '<div class="char-rel-card is-editing">' +
            '<textarea class="char-rel-edit" data-role="char-rel-input" rows="3" maxlength="500">' +
              esc(c.text) + '</textarea>' +
            '<div class="char-rel-edit-foot">' +
              '<button class="btn-mini" data-action="cancel-char-card" type="button">取消</button>' +
              '<button class="btn-mini btn-mini-save" data-action="save-char-card" data-card-id="' + c.id + '" type="button">保存</button>' +
            '</div>' +
          '</div>';
          return;
        }

        html += '<div class="char-rel-card" data-action="edit-char-card" data-card-id="' + c.id + '"' +
            ' title="点击修改这条碎片">' +
          '<p class="char-rel-text">' + esc(c.text) + '</p>' +
          '<div class="char-rel-foot">' +
            '<span class="char-rel-kind">' + esc(kindLabel(k)) + '</span>' +
            '<span class="char-rel-time">' + fmtTime(c.createdAt) + '</span>' +
          '</div>' +
        '</div>';
      });
    }

    html += '</div></div></aside>';

    els.charDetail.innerHTML = html;
  }

  function openChar(id) {
    var wasFull = els.body.classList.contains('is-char-full');
    openedCharId = id;
    charCardFilter = 'all';
    openCharFields = {};
    renderCharacters();
    els.charScroll.scrollTop = 0;
    // 已经在全屏里再点另一个人物：开一个新页面（标签），而不是挤掉当前页
    if (wasFull) {
      ensureCharPage(id);
      renderTopTabs();
    }
  }

  function addCharacter() {
    var tags = allTags();
    askText({
      title: '新建人物档案',
      hint: tags.length
        ? '填一个已有的标签名，可以直接把这个人的碎片都收进来。\n已有标签：' + tags.slice(0, 8).join('、')
        : '名字会自动变成这个人的标签，之后带这个标签的碎片都会归到 ta 名下。',
      input: { placeholder: '比如：林绘', maxlength: 20 }
    }).then(function (name) {
      if (name === null) return;
      name = String(name).trim().slice(0, 20);
      if (!name) { toast('名字不能为空'); return; }

      if (charByName(name)) {
        toast('已经有「' + name + '」的档案了');
        openChar(charByName(name).id);
        return;
      }

      var exists = allTags().indexOf(name) !== -1;
      if (!Array.isArray(state.story.characters)) state.story.characters = [];
      var ch = { id: uid('ch'), name: name, fields: {}, createdAt: Date.now() };
      state.story.characters.push(ch);
      saveState();
      openedCharId = ch.id;
      render();

      if (exists) {
        toast('已关联 ' + tagCardCount(name) + ' 条带「' + name + '」标签的碎片');
      } else {
        // 标签就是这个人的名字，从现在起就能给碎片打上
        renderCaptureTags();
        toast('已新建人物「' + name + '」，标签也建好了');
      }
    });
  }

  function deleteCharacter(id) {
    var ch = findCharacter(id);
    if (!ch) return;

    askConfirm({
      title: '删除「' + ch.name + '」的档案？',
      message: '碎片和标签都会留着，只是不再归到这个人名下。',
      facts: [{ label: '带这个标签的碎片', value: tagCardCount(ch.name) + ' 条' }],
      confirmText: '删除档案',
      danger: true
    }).then(function (ok) {
      if (!ok) return;

      state.story.characters = state.story.characters.filter(function (x) { return x.id !== id; });
      openedCharId = null;
      saveState();
      render();
      toast('已删除档案');
    });
  }

  // 改姓名 = 改标签：两处一起变
  function renameCharacter(id, raw) {
    var ch = findCharacter(id);
    if (!ch) { renderCharacters(); return; }

    var oldName = ch.name;
    var name = String(raw || '').trim().slice(0, 20);

    if (!name) {
      toast('姓名不能为空');
      renderCharacters();
      return;
    }
    if (name === oldName) return;

    var other = charByName(name);
    if (other && other.id !== id) {
      toast('「' + name + '」已经是另一个人物的名字了');
      renderCharacters();
      return;
    }

    var n = tagCardCount(oldName);
    // 新名字如果已经是别人在用的普通标签，改名后那些碎片也会归到 ta 名下
    var absorb = tagCardCount(name);

    function applyRename() {
      if (n > 0) {
        state.cards.forEach(function (c) {
          if (!Array.isArray(c.tags)) return;
          c.tags = c.tags.map(function (t) { return t === oldName ? name : t; });
        });
      }
      ch.name = name;
      saveState();
      render();
      if (n > 0) {
        toast('已改名，并更新了 ' + n + ' 条碎片的标签');
      } else if (absorb > 0) {
        toast('已改名，' + absorb + ' 条原有碎片现在也归 ta 了');
      } else {
        toast('已改名');
      }
    }

    if (n === 0 && absorb === 0) { applyRename(); return; }

    var facts = [];
    if (n > 0) facts.push({ label: '会被修改标签的碎片', value: n + ' 条' });
    if (absorb > 0) facts.push({ label: '本来就叫这个名字、会一并归过来的碎片', value: absorb + ' 条' });

    askConfirm({
      title: '把「' + oldName + '」改名为「' + name + '」？',
      message: absorb > 0
        ? '「' + name + '」已经是一个在用的标签了。改名之后，原来带这个标签的碎片也会归到 ta 名下。'
        : '碎片上的标签会一起改掉，这样它们还能继续跟上这个人物。',
      facts: facts,
      confirmText: '改名'
    }).then(function (ok) {
      if (!ok) { renderCharacters(); return; }
      applyRename();
    });
  }

  function setCharField(id, key, value) {
    var ch = findCharacter(id);
    if (!ch) return;
    if (!ch.fields) ch.fields = {};
    ch.fields[key] = value;
    saveState();
  }

  els.charList.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var open = t.closest('[data-action="open-char"]');
    if (open) { openChar(open.getAttribute('data-id')); return; }
    if (t.closest('[data-action="new-char"]')) { addCharacter(); return; }
  });

  els.charDetail.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;

    var fieldToggle = t.closest('[data-action="toggle-char-field"]');
    if (fieldToggle) {
      var fk = fieldToggle.getAttribute('data-key');
      openCharFields[fk] = !openCharFields[fk];
      renderCharacters();
      if (openCharFields[fk]) {
        var box = els.charDetail.querySelector('[data-char-field="' + fk + '"]');
        if (box) {
          box.focus();
          box.setSelectionRange(box.value.length, box.value.length);
        }
      }
      return;
    }

    if (t.closest('[data-action="char-full-detail"]')) {
      setCharFull(true);
      return;
    }

    if (t.closest('[data-action="char-back"]')) {
      openedCharId = null;
      renderCharacters();
      return;
    }

    var del = t.closest('[data-action="del-char"]');
    if (del) { deleteCharacter(del.getAttribute('data-id')); return; }

    var head = t.closest('[data-action="toggle-char-group"]');
    if (head) {
      var g = head.getAttribute('data-group');
      openCharGroups[g] = !openCharGroups[g];
      renderCharacters();
      return;
    }

    var opt = t.closest('[data-action="set-scale"]');
    if (opt) {
      var ch = findCharacter(openedCharId);
      if (!ch) return;
      var key = opt.getAttribute('data-key');
      var val = opt.getAttribute('data-scale');
      var cur = charFieldValue(ch, key);
      setCharField(ch.id, key, cur === val ? '' : val);
      renderCharacters();
      return;
    }

    var fc = t.closest('[data-action="char-card-filter"]');
    if (fc) {
      charCardFilter = fc.getAttribute('data-kind');
      renderCharacters();
      return;
    }

    if (t.closest('[data-action="collapse-related"]')) {
      els.body.classList.add('is-char-rel-collapsed');
      return;
    }
    if (t.closest('[data-action="expand-related"]')) {
      els.body.classList.remove('is-char-rel-collapsed');
      return;
    }

    // 右侧相关碎片：点一下就地改
    var editCard = t.closest('[data-action="edit-char-card"]');
    if (editCard) {
      charEditingCardId = editCard.getAttribute('data-card-id');
      renderCharacters();
      var box = els.charDetail.querySelector('[data-role="char-rel-input"]');
      if (box) {
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
      }
      return;
    }
    if (t.closest('[data-action="cancel-char-card"]')) {
      charEditingCardId = null;
      renderCharacters();
      return;
    }
    var saveBtn = t.closest('[data-action="save-char-card"]');
    if (saveBtn) {
      var cid = saveBtn.getAttribute('data-card-id');
      var box2 = els.charDetail.querySelector('[data-role="char-rel-input"]');
      var card = findCard(cid);
      if (!box2 || !card) return;
      var text = box2.value.trim();
      if (!text) { toast('内容不能为空'); box2.focus(); return; }
      card.text = text;
      charEditingCardId = null;
      saveState();
      render();
      toast('已保存');
      return;
    }
  });

  els.charDetail.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'charNameInput') return;      // 姓名在 change 时才处理
    var key = t.getAttribute && t.getAttribute('data-char-field');
    if (!key) return;
    setCharField(openedCharId, key, t.value);
  });

  els.charDetail.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id !== 'charNameInput') return;
    renameCharacter(openedCharId, t.value);
  });
  /* ---------------- 时间轴收起 ---------------- */

  function setTlCollapsed(v) {
    tlCollapsed = v;
    els.body.classList.toggle('is-tl-collapsed', v);
  }

  els.tlCollapse.addEventListener('click', function () { setTlCollapsed(true); });
  els.tlExpand.addEventListener('click', function () { setTlCollapsed(false); });

  /* ---------------- 时间轴全屏 ---------------- */

  /* ---------------- 时间轴 / 人物档案：全屏（互斥） ---------------- */

  /* ---------------- 顶部页面标签（像浏览器标签页） ---------------- */

  var openTabs = [];        // [{ id, label }]  id: 'work' | 'timeline' | 'char:<人物id>'
  var activeTabId = 'work';

  function syncTopbarHeight() {
    if (!els.topbar) return;
    document.documentElement.style.setProperty('--topbar-h', els.topbar.offsetHeight + 'px');
  }

  // 标签拆成两段：挤窄时把前缀藏掉，只留名字
  function tabParts(id) {
    if (id === 'work') {
      return { prefix: '', name: state && state.story ? (state.story.title || '未命名作品') : '作品' };
    }
    if (id === 'timeline') return { prefix: '', name: '故事时间轴' };
    if (id === 'characters') return { prefix: '', name: '人物档案' };
    if (id.indexOf('char:') === 0) {
      var ch = findCharacter(id.slice(5));
      return { prefix: '人物档案 · ', name: ch ? ch.name : '人物档案' };
    }
    return { prefix: '', name: '页面' };
  }

  function tabLabel(id) {
    if (id === 'work') return state && state.story ? (state.story.title || '未命名作品') : '作品';
    if (id === 'timeline') return '故事时间轴';
    if (id === 'characters') return '人物档案';
    if (id.indexOf('char:') === 0) {
      var ch = findCharacter(id.slice(5));
      return ch ? ('人物档案 · ' + ch.name) : '人物档案';
    }
    return '页面';
  }

  function ensureTab(id) {
    for (var i = 0; i < openTabs.length; i++) {
      if (openTabs[i].id === id) { openTabs[i].label = tabLabel(id); return; }
    }
    openTabs.push({ id: id, label: tabLabel(id) });
  }

  // 开一个「人物档案」页面：没选人时是列表页，选了人就是这个人的页面。
  // 已经有这个人的页面就直接跳过去，没有才新开一个——列表页始终留在原处。
  function ensureCharPage(chId) {
    var wantId = chId ? ('char:' + chId) : 'characters';
    ensureTab(wantId);
    activeTabId = wantId;
  }

  function refreshTabLabels() {
    for (var i = 0; i < openTabs.length; i++) openTabs[i].label = tabLabel(openTabs[i].id);
  }

  function resetTabs() {
    openTabs = [{ id: 'work', label: tabLabel('work') }];
    activeTabId = 'work';
    renderTopTabs();
  }

  function renderTopTabs() {
    if (!els.topTabs) return;
    var onWork = els.body.getAttribute('data-screen') === 'work';
    if (!onWork || !openTabs.length) {
      els.topTabs.hidden = true;
      syncTopbarHeight();
      return;
    }
    els.topTabs.hidden = false;
    els.topTabs.innerHTML = openTabs.map(function (t) {
      var canClose = t.id !== 'work';
      var p = tabParts(t.id);
      var full = p.prefix + p.name;
      var isHome = t.id === 'work';
      var homeIco = isHome
        ? '<svg class="tab-home-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor"' +
          ' stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3.4 8.6 10 3.4l6.6 5.2V16a1 1 0 0 1-1 1h-3.4v-4.2H7.8V17H4.4a1 1 0 0 1-1-1z"/></svg>'
        : '';
      return '<div class="topnav-item' + (t.id === activeTabId ? ' is-active' : '') +
          (canClose ? ' has-close' : '') + (isHome ? ' is-home' : '') +
          '" data-tab="' + t.id + '"' + (isHome ? '' : ' draggable="true"') + '>' +
        '<button class="topnav-tab" data-tab="' + t.id + '" type="button"' +
          ' title="' + (isHome ? '回到作品主页' : esc(full)) + '">' +
          homeIco +
          (p.prefix ? '<span class="tab-prefix">' + esc(p.prefix) + '</span>' : '') +
          esc(p.name) +
        '</button>' +
        (canClose
          ? '<button class="topnav-close" data-close="' + t.id + '" type="button" aria-label="关闭">×</button>'
          : '') +
        '</div>';
    }).join('');

    // 文字放不下时，把「人物档案 · 」这类前缀藏起来，只显示名字
    var els2 = els.topTabs.querySelectorAll('.topnav-item');
    var tight = [];
    for (var k = 0; k < els2.length; k++) {
      var btn = els2[k].querySelector('.topnav-tab');
      if (btn && btn.scrollWidth > btn.clientWidth + 1) tight.push(els2[k]);
    }
    for (var m = 0; m < tight.length; m++) tight[m].classList.add('is-tight');

    syncTopbarHeight();
  }

  function closeTab(id) {
    if (id === 'work') return;
    var wasActive = activeTabId === id;
    openTabs = openTabs.filter(function (t) { return t.id !== id; });
    if (wasActive) {
      if (els.body.classList.contains('is-char-full')) setCharFull(false);
      if (els.body.classList.contains('is-tl-full')) setTlFull(false);
      activeTabId = 'work';
    }
    renderTopTabs();
  }

  function activateTab(id) {
    if (id !== 'work') enterPage();   // 先记住主页的样子，再切页面
    if (id === 'work') {
      if (els.body.classList.contains('is-char-full')) setCharFull(false);
      if (els.body.classList.contains('is-tl-full')) setTlFull(false);
      activeTabId = 'work';
      renderTopTabs();
      return;
    }
    if (id === 'timeline') {
      if (els.body.classList.contains('is-char-full')) setCharFull(false);
      setTlFull(true);
      return;
    }
    if (id === 'characters') {
      if (els.body.classList.contains('is-tl-full')) setTlFull(false);
      openedCharId = null;
      renderCharacters();
      setCharFull(true);
      return;
    }
    if (id.indexOf('char:') === 0) {
      if (els.body.classList.contains('is-tl-full')) setTlFull(false);
      openedCharId = id.slice(5);
      renderCharacters();
      setCharFull(true);
      return;
    }
  }

  /* ---------------- 标签拖拽换顺序 ---------------- */

  var dragTabId = null;

  function clearDropMarks() {
    var items = els.topTabs.querySelectorAll('.topnav-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.remove('drop-before', 'drop-after');
    }
  }

  // 把 dragId 挪到 targetId 的前面或后面；主页永远留在第 0 位
  function moveTab(dragId, targetId, after) {
    if (dragId === targetId || dragId === 'work') return;
    var from = -1, to = -1;
    for (var i = 0; i < openTabs.length; i++) {
      if (openTabs[i].id === dragId) from = i;
      if (openTabs[i].id === targetId) to = i;
    }
    if (from < 0 || to < 0) return;

    var moved = openTabs.splice(from, 1)[0];
    var at = to + (after ? 1 : 0);
    if (from < at) at--;
    if (at < 1) at = 1;                 // 不许插到主页前面
    openTabs.splice(at, 0, moved);
    renderTopTabs();
  }

  if (els.topTabs) {
    els.topTabs.addEventListener('dragstart', function (e) {
      var item = e.target.closest ? e.target.closest('.topnav-item') : null;
      if (!item || item.getAttribute('data-tab') === 'work') {
        e.preventDefault();
        return;
      }
      dragTabId = item.getAttribute('data-tab');
      item.classList.add('is-dragging');
      if (e.dataTransfer) {
        try {
          e.dataTransfer.effectAllowed = 'move';
          // 用私有类型而不是 text/plain：否则浏览器会以为你在拖一段文字，弹出「松开鼠标以搜索」
          e.dataTransfer.setData('application/x-mengshi-tab', dragTabId);
        } catch (err) { /* 忽略 */ }
      }
    });

    // 算落点：落在某个标签的左/右半边，或者落在标签条两端的空白处
    function resolveDrop(e) {
      var item = e.target.closest ? e.target.closest('.topnav-item') : null;
      if (item) {
        if (item.getAttribute('data-tab') === dragTabId) return null;
        var rect = item.getBoundingClientRect();
        var isHome = item.getAttribute('data-tab') === 'work';
        var after = isHome ? true : (e.clientX - rect.left) > rect.width / 2;
        return { item: item, after: after };
      }
      // 落在标签之间的空白 / 最后一个标签右边的空白
      var items = [].slice.call(els.topTabs.querySelectorAll('.topnav-item'));
      if (items.length < 2) return null;
      var last = items[items.length - 1];
      if (last.getAttribute('data-tab') === dragTabId && items.length > 1) {
        last = items[items.length - 2];
      }
      if (e.clientX > last.getBoundingClientRect().right) {
        return { item: last, after: true };       // 拖到最右端
      }
      var second = items[1];
      if (second && e.clientX < second.getBoundingClientRect().left) {
        return { item: items[0], after: true };   // 拖到主页右边
      }
      return null;
    }

    els.topTabs.addEventListener('dragover', function (e) {
      if (!dragTabId) return;
      var target = resolveDrop(e);
      if (!target) return;
      e.preventDefault();
      if (e.dataTransfer) { try { e.dataTransfer.dropEffect = 'move'; } catch (err) {} }
      clearDropMarks();
      target.item.classList.add(target.after ? 'drop-after' : 'drop-before');
    });

    els.topTabs.addEventListener('drop', function (e) {
      if (!dragTabId) return;
      var target = resolveDrop(e);
      if (!target) return;
      e.preventDefault();
      moveTab(dragTabId, target.item.getAttribute('data-tab'), target.after);
      clearDropMarks();
    });

    els.topTabs.addEventListener('dragend', function () {
      dragTabId = null;
      clearDropMarks();
      var dragging = els.topTabs.querySelectorAll('.is-dragging');
      for (var i = 0; i < dragging.length; i++) dragging[i].classList.remove('is-dragging');
    });
  }

  if (els.topTabs) {
    els.topTabs.addEventListener('click', function (e) {
      var closeBtn = e.target.closest('[data-close]');
      if (closeBtn) {
        closeTab(closeBtn.getAttribute('data-close'));
        return;
      }
      var tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) activateTab(tabBtn.getAttribute('data-tab'));
    });
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (isNarrow()) {
        if (els.body.classList.contains('is-char-full')) setCharFull(false);
        if (els.body.classList.contains('is-tl-full')) setTlFull(false);
      }
      if (els.body.getAttribute('data-screen') === 'work') renderTopTabs();
      else syncTopbarHeight();
    }, 140);
  });

  // 进出「页面」时，先把主页的布局和内容存下来，回来时一模一样地还原
  var pageSnapshot = null;

  // 手机上没有「全屏」这个概念：三栏变单栏，全屏会把底部导航一起藏掉，出不来
  function isNarrow() {
    try { return window.matchMedia('(max-width: 899px)').matches; } catch (e) { return false; }
  }

  function anyFull() {
    return els.body.classList.contains('is-char-full') || els.body.classList.contains('is-tl-full');
  }

  function enterPage() {
    if (pageSnapshot) return;          // 已经在页面里了，不要覆盖快照
    pageSnapshot = {
      openedCharId: openedCharId,
      tlCollapsed: els.body.classList.contains('is-tl-collapsed'),
      charCollapsed: els.body.classList.contains('is-char-collapsed')
    };
    // 页面要铺满，先临时展开两侧（不会写回主页）
    els.body.classList.remove('is-tl-collapsed');
    els.body.classList.remove('is-char-collapsed');
  }

  function exitPage() {
    if (!pageSnapshot) return;
    var s = pageSnapshot;
    pageSnapshot = null;
    openedCharId = s.openedCharId;   // 原样还原：离开主页前看的是谁，回来还是谁
    els.body.classList.toggle('is-tl-collapsed', s.tlCollapsed);
    els.body.classList.toggle('is-char-collapsed', s.charCollapsed);
    renderCharacters();
  }

  function setTlFull(on) {
    if (on && isNarrow()) return;
    if (on) enterPage();
    els.body.classList.toggle('is-tl-full', on);
    if (on) {
      setCharFull(false);
      ensureTab('timeline');
      activeTabId = 'timeline';
    } else if (activeTabId === 'timeline') {
      activeTabId = 'work';
    }
    if (!on && !anyFull()) exitPage();
    renderTopTabs();
    if (els.tlFull) {
      els.tlFull.textContent = on ? '退出全屏' : '全屏';
      els.tlFull.setAttribute('aria-label', on ? '退出全屏' : '全屏查看时间轴');
    }
  }

  function setCharFull(on) {
    if (on && isNarrow()) return;
    if (on) enterPage();
    els.body.classList.toggle('is-char-full', on);
    if (on) {
      setTlFull(false);
      ensureCharPage(openedCharId);
    }
    else if (activeTabId.indexOf('char:') === 0) activeTabId = 'work';
    if (!on && !anyFull()) exitPage();
    renderTopTabs();
    if (els.charFull) {
      els.charFull.textContent = on ? '退出全屏' : '全屏';
      els.charFull.setAttribute('aria-label', on ? '退出全屏' : '全屏查看人物档案');
    }
  }

  function setCharCollapsed(v) {
    if (v) setCharFull(false);
    els.body.classList.toggle('is-char-collapsed', v);
  }

  // 面板头里的「‹ 全部人物」（列表/详情的点击委托收不到这里）
  if (els.charBackTop) {
    els.charBackTop.addEventListener('click', function () {
      openedCharId = null;
      charEditingCardId = null;
      renderCharacters();
      els.charScroll.scrollTop = 0;
    });
  }

  if (els.charCollapse) {
    els.charCollapse.addEventListener('click', function () { setCharCollapsed(true); });
  }
  if (els.charExpand) {
    els.charExpand.addEventListener('click', function () { setCharCollapsed(false); });
  }

  if (els.tlFull) {
    els.tlFull.addEventListener('click', function () {
      setTlFull(!els.body.classList.contains('is-tl-full'));
    });
  }

  if (els.charFull) {
    els.charFull.addEventListener('click', function () {
      setCharFull(!els.body.classList.contains('is-char-full'));
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (els.body.classList.contains('is-tl-full')) setTlFull(false);
    if (els.body.classList.contains('is-char-full')) setCharFull(false);
  });

  els.cardSearch.addEventListener('input', function () {
    cardQuery = els.cardSearch.value.trim();
    els.cardSearchClear.hidden = !cardQuery;
    renderCards();
  });

  els.tlSearch.addEventListener('input', function () {
    tlQuery = els.tlSearch.value.trim();
    els.tlSearchClear.hidden = !tlQuery;
    renderTimeline();
  });

  els.charSearch.addEventListener('input', function () {
    charQuery = els.charSearch.value;
    els.charSearchClear.hidden = !charQuery.trim();
    renderCharacters();
  });

  els.charSearchClear.addEventListener('click', function () {
    charQuery = '';
    syncSearchUI();
    renderCharacters();
    els.charSearch.focus();
  });

  els.cardSearchClear.addEventListener('click', function () {
    cardQuery = '';
    syncSearchUI();
    renderCards();
    els.cardSearch.focus();
  });

  els.tlSearchClear.addEventListener('click', function () {
    tlQuery = '';
    syncSearchUI();
    renderTimeline();
    els.tlSearch.focus();
  });

  [els.cardSearch, els.tlSearch].forEach(function (input) {
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (input === els.cardSearch) { cardQuery = ''; renderCards(); }
      else { tlQuery = ''; renderTimeline(); }
      syncSearchUI();
    });
  });

  // 空状态里的「清空搜索」与「显示全部」
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;

    var reset = e.target.closest('[data-action="reset-cards"]');
    if (reset) {
      cardQuery = '';
      kindFilter = 'all';
      syncSearchUI();
      syncFilterUI();
      renderCards();
      return;
    }

    var btn = e.target.closest('[data-action="clear-search"]');
    if (!btn) return;
    var scope = btn.getAttribute('data-scope');
    if (scope === 'cards') {
      cardQuery = ''; syncSearchUI(); renderCards();
    } else if (scope === 'timeline') {
      tlQuery = ''; syncSearchUI(); renderTimeline();
    } else if (scope === 'characters') {
      charQuery = ''; syncSearchUI(); renderCharacters();
    }
  });

  /* ---------------- 捕获事件 ---------------- */

  els.form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (addCard(els.input.value)) {
      els.input.value = '';
      els.input.style.height = 'auto';
      els.input.focus();
      toast('记下了');
    }
  });

  els.input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      els.form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  });

  els.input.addEventListener('input', function () {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 160) + 'px';
  });

  /* ---------------- 卡片区事件 ---------------- */

  els.cardList.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');

    if (action === 'to-timeline') addToTimeline(id);
    else if (action === 'toggle-kind') toggleKind(id);
    else if (action === 'add-tag') { addingTagFor = id; renderCards(); focusTagInput(); }
    else if (action === 'cancel-tag') { addingTagFor = null; renderCards(); }
    else if (action === 'del-tag') removeTag(id, btn.getAttribute('data-tag'));
    else if (action === 'filter-tag') {
      cardQuery = btn.getAttribute('data-tag') || '';
      syncSearchUI();
      renderCards();
    }
    else if (action === 'edit') { editingCardId = id; renderCards(); focusEditBox(); }
    else if (action === 'cancel-edit') { editingCardId = null; renderCards(); }
    else if (action === 'save-edit') saveCardEdit(id);
    else if (action === 'del-card') deleteCard(id);
  });

  els.cardList.addEventListener('keydown', function (e) {
    if (e.target.getAttribute && e.target.getAttribute('data-role') === 'edit-input') {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        var card = e.target.closest('.card');
        if (card) saveCardEdit(card.getAttribute('data-id'));
      } else if (e.key === 'Escape') {
        editingCardId = null;
        renderCards();
      }
    }
  });

  /* ---------------- 标签：收集与联想 ---------------- */

  // 当前作品里的已有标签，按使用次数排序；exclude 里的排除掉
  // 标签属于作品，不跨作品共享
  function allTags(exclude) {
    var counts = {};
    if (state && state.cards) {
      state.cards.forEach(function (c) {
        (c.tags || []).forEach(function (t) {
          if (!t) return;
          counts[t] = (counts[t] || 0) + 1;
        });
      });
    }

    // 人物档案的名字本身就是标签：建了人物卡，这个标签就存在了，
    // 哪怕还没有任何碎片用上它。这样新建人物后能立刻给碎片打标。
    if (state && state.story) {
      (state.story.characters || []).forEach(function (ch) {
        if (ch && ch.name && !counts[ch.name]) counts[ch.name] = 1;
      });
    }

    (exclude || []).forEach(function (t) { delete counts[t]; });
    return Object.keys(counts).sort(function (a, b) {
      return (counts[b] - counts[a]) || a.localeCompare(b, 'zh');
    });
  }

  function updateSuggest(box, query, exclude) {
    if (!box) return;
    var q = String(query || '').trim();
    var list = allTags(exclude).filter(function (t) {
      return !q || matches(t, q);
    }).slice(0, 8);

    if (list.length === 0) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    box.innerHTML = list.map(function (t) {
      return '<button class="tag-suggest-item" data-action="pick-tag" data-tag="' + esc(t) + '" type="button">' +
        esc(t) + '</button>';
    }).join('');
    box.hidden = false;
  }

  function suggestExcludeFor(box) {
    if (box.classList.contains('capture-tags')) return captureTags;
    var card = findCard(addingTagFor);
    return card ? (card.tags || []) : [];
  }

  function renderCaptureTags() {
    var html = captureTags.map(function (t) {
      return '<span class="tag-chip">' +
        '<span class="tag-chip-text">' + esc(t) + '</span>' +
        '<button class="tag-x" data-action="del-capture-tag" data-tag="' + esc(t) + '"' +
          ' type="button" aria-label="移除标签">×</button>' +
      '</span>';
    }).join('');

    html += '<input class="tag-input tag-input-capture" data-role="tag-input" data-context="capture"' +
      ' type="text" maxlength="12" placeholder="＋ 标签" autocomplete="off">' +
      '<div class="tag-suggest" hidden></div>';

    els.captureTags.innerHTML = html;
  }

  function addCaptureTag(raw) {
    var t = String(raw).trim().replace(/^#+/, '');
    if (!t) return;
    if (captureTags.indexOf(t) === -1) captureTags.push(t);
    renderCaptureTags();
    var input = els.captureTags.querySelector('[data-role="tag-input"]');
    if (input) input.focus();
  }

  function focusTagInput() {
    var box = els.cardList.querySelector('[data-role="tag-input"]');
    if (box) box.focus();
  }

  function addTag(id, raw) {
    var card = findCard(id);
    if (!card) return false;
    var t = String(raw).trim().replace(/^#+/, '');
    if (!t) return false;
    if (!Array.isArray(card.tags)) card.tags = [];
    if (card.tags.indexOf(t) === -1) {
      card.tags.push(t);
      saveState();
    }
    return true;
  }

  function removeTag(id, tag) {
    var card = findCard(id);
    if (!card) return;
    card.tags = (card.tags || []).filter(function (t) { return t !== tag; });
    saveState();
    renderCards();
  }

  // 焦点离开这张卡就自动收起输入框
  els.cardList.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el.getAttribute || el.getAttribute('data-role') !== 'tag-input') return;

    setTimeout(function () {
      if (addingTagFor == null) return;
      var cardEl = els.cardList.querySelector('.card[data-id="' + addingTagFor + '"]');
      if (cardEl && cardEl.contains(document.activeElement)) return;
      addingTagFor = null;
      renderCards();
    }, 150);
  });

  els.cardList.addEventListener('keydown', function (e) {
    var role = e.target.getAttribute && e.target.getAttribute('data-role');
    if (role !== 'tag-input') return;

    var id = e.target.getAttribute('data-id');

    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      if (addTag(id, e.target.value)) {
        e.target.value = '';
        addingTagFor = id;
        renderCards();
        focusTagInput();
      }
    } else if (e.key === 'Escape') {
      addingTagFor = null;
      renderCards();
    }
  });

  /* ---------------- 书架事件 ---------------- */

  els.btnNewWork.addEventListener('click', newWork);

  if (els.sortBtn) {
    els.sortBtn.addEventListener('click', function () {
      shelfSort = shelfSort === 'created' ? 'updated' : 'created';
      renderShelf();
    });
  }

  if (els.dirBtn) {
    els.dirBtn.addEventListener('click', function () {
      shelfDir = shelfDir === 'asc' ? 'desc' : 'asc';
      renderShelf();
    });
  }

  if (els.shelfSearch) {
    els.shelfSearch.addEventListener('input', function () {
      shelfQuery = els.shelfSearch.value;
      els.shelfSearchClear.hidden = !shelfQuery;
      renderShelf();
    });

    els.shelfSearch.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        shelfQuery = '';
        renderShelf();
      }
    });
  }

  if (els.shelfSearchClear) {
    els.shelfSearchClear.addEventListener('click', function () {
      shelfQuery = '';
      renderShelf();
      els.shelfSearch.focus();
    });
  }

  // 「书架」按钮走浏览器历史，保持前后退一致
  els.btnBackArrow.addEventListener('click', function () {
    if (history.state && history.state.screen === 'work') {
      history.back();
    } else {
      showShelf();
    }
  });

  // 浏览器返回键
  window.addEventListener('popstate', function (e) {
    var st = e.state || {};
    if (st.screen === 'work' && st.workId) {
      openWork(st.workId, true);
    } else {
      showShelf();
    }
  });

  els.shelfList.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    if (action === 'open-work') openWork(id);
    else if (action === 'del-work') deleteWork(id);
    else if (action === 'pin-work') {
      for (var pi = 0; pi < root.works.length; pi++) {
        if (root.works[pi].id === id) {
          root.works[pi].pinned = !root.works[pi].pinned;
        }
      }
      saveRoot();
      renderShelf();
    }
    else if (action === 'add-work') newWork();
    else if (action === 'clear-shelf-search') {
      shelfQuery = '';
      renderShelf();
      if (els.shelfSearch) els.shelfSearch.focus();
    }
  });

  /* ---------------- 捕获区的标签与折叠 ---------------- */

  els.captureTags.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action="del-capture-tag"]');
    if (!btn) return;
    var t = btn.getAttribute('data-tag');
    captureTags = captureTags.filter(function (x) { return x !== t; });
    renderCaptureTags();
  });

  els.captureTags.addEventListener('keydown', function (e) {
    var el = e.target;
    if (!el.getAttribute || el.getAttribute('data-role') !== 'tag-input') return;

    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (el.value.trim()) addCaptureTag(el.value);
    } else if (e.key === 'Escape') {
      el.value = '';
      var sug = els.captureTags.querySelector('.tag-suggest');
      if (sug) { sug.hidden = true; sug.innerHTML = ''; }
      el.blur();
    }
  });

  // 输入时给联想
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el.getAttribute || el.getAttribute('data-role') !== 'tag-input') return;
    var box = el.closest('.capture-tags') || el.closest('.card-tags');
    if (!box) return;
    updateSuggest(box.querySelector('.tag-suggest'), el.value, suggestExcludeFor(box));
  });

  // 聚焦时先把已有标签列出来（方便挑）
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el.getAttribute || el.getAttribute('data-role') !== 'tag-input') return;
    var box = el.closest('.capture-tags') || el.closest('.card-tags');
    if (!box) return;
    updateSuggest(box.querySelector('.tag-suggest'), el.value, suggestExcludeFor(box));
  });

  // 点联想项
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-action="pick-tag"]');
    if (!btn) return;
    var tag = btn.getAttribute('data-tag');
    var box = btn.closest('.capture-tags');

    if (box) {
      addCaptureTag(tag);
      return;
    }

    var id = addingTagFor;
    if (id && addTag(id, tag)) {
      renderCards();
      var input = els.cardList.querySelector('[data-role="tag-input"]');
      if (input) input.focus();
    }
  });

  // 折叠 / 展开
  function setCaptureCollapsed(v) {
    els.form.classList.toggle('is-collapsed', v);
    if (!v) els.input.focus();
  }

  els.captureToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    setCaptureCollapsed(!els.form.classList.contains('is-collapsed'));
  });

  // 收起状态下，点框内任何位置都能展开
  els.form.addEventListener('click', function (e) {
    if (!els.form.classList.contains('is-collapsed')) return;
    if (e.target.closest('.capture-toggle')) return;
    setCaptureCollapsed(false);
  });

  // 展开状态下，点框外任何位置就收起。
  // 用捕获阶段：先于卡片重渲染执行，否则点击目标会先从 DOM 里消失。
  var workspaceEl = document.querySelector('.workspace');
  if (workspaceEl) {
    workspaceEl.addEventListener('click', function (e) {
      if (els.form.classList.contains('is-collapsed')) return;
      if (els.form.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.fab-stack')) return;
      setCaptureCollapsed(true);
    }, true);
  }

  /* ---------------- 右下角悬浮快捷键 ---------------- */

  function scrollPanelTop() {
    els.cardScroll.scrollTop = 0;
    updateFabVisibility();
  }

  els.fabTop.addEventListener('click', function () {
    scrollPanelTop();
  });

  els.fabNew.addEventListener('click', function () {
    setCaptureCollapsed(false);
    scrollPanelTop();
    setTimeout(function () { els.input.focus(); }, 60);
  });

  // 输入框滚出视野后才显示这两个快捷键
  function updateFabVisibility() {
    if (els.body.getAttribute('data-screen') !== 'work') {
      els.fabStack.hidden = true;
      return;
    }
    var panelTop = els.cardScroll.getBoundingClientRect().top;
    var formBottom = els.form.getBoundingClientRect().bottom;
    els.fabStack.hidden = formBottom > panelTop + 8;
  }

  els.cardScroll.addEventListener('scroll', updateFabVisibility, { passive: true });
  window.addEventListener('resize', updateFabVisibility);

  function focusEditBox() {
    var box = els.cardList.querySelector('[data-role="edit-input"]');
    if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
  }

  /* ---------------- 时间轴区事件 ---------------- */

  els.tlList.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');

    // 点碎片正文直接进入编辑（不用先点「编辑」）
    if (!btn) {
      var body = e.target.closest('.tl-body');
      var item = e.target.closest('.tl-item');
      if (!body || !item) return;
      // 点输入框、按钮、拖动把手的都不要抢
      if (e.target.closest('input, textarea, button, [data-role="tl-handle"]')) return;
      // 正在编辑的那条不重复进入
      if (item.classList.contains('is-editing')) return;
      var editId = item.getAttribute('data-tid');
      if (!editId) return;
      editingTlId = editId;
      renderTimeline();
      focusTlEditBox();
      return;
    }

    var action = btn.getAttribute('data-action');
    var tid = btn.getAttribute('data-tid');

    if (action === 'del-tl') removeEntry(tid);
    else if (action === 'edit-tl') { editingTlId = tid; renderTimeline(); focusTlEditBox(); }
    else if (action === 'cancel-tl-edit') { editingTlId = null; renderTimeline(); }
    else if (action === 'save-tl-edit') saveTlEdit(tid);
    else if (action === 'insert') {
      insertAfterIndex = parseInt(btn.getAttribute('data-index'), 10);
      editingTlId = null;
      renderTimeline();
      focusInsertBox();
    }
    else if (action === 'cancel-insert') { insertAfterIndex = null; renderTimeline(); }
    else if (action === 'save-insert') {
      var idx = parseInt(btn.getAttribute('data-index'), 10);
      var box = els.tlList.querySelector('[data-role="insert-input"]');
      if (!box) return;
      if (addTimelineAt(box.value, idx + 1)) {
        insertAfterIndex = null;
        renderTimeline();
        toast('已插入');
      }
    }
  });

  function focusInsertBox() {
    var box = els.tlList.querySelector('[data-role="insert-input"]');
    if (box) { box.focus(); box.style.height = 'auto'; }
  }

  els.tlList.addEventListener('keydown', function (e) {
    var role = e.target.getAttribute && e.target.getAttribute('data-role');

    if (role === 'tl-edit-input') {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        var item = e.target.closest('.tl-item');
        if (item) saveTlEdit(item.getAttribute('data-tid'));
      } else if (e.key === 'Escape') {
        editingTlId = null;
        renderTimeline();
      }
      return;
    }

    if (role === 'insert-input') {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        var btn = els.tlList.querySelector('[data-action="save-insert"]');
        if (btn) btn.click();
      } else if (e.key === 'Escape') {
        insertAfterIndex = null;
        renderTimeline();
      }
    }
  });

  els.tlList.addEventListener('input', function (e) {
    if (e.target.getAttribute && e.target.getAttribute('data-role') === 'insert-input') {
      autoGrow(e.target, 52, 180);
    }
  });

  function focusTlEditBox() {
    var box = els.tlList.querySelector('[data-role="tl-edit-input"]');
    if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
  }

  els.tlList.addEventListener('input', function (e) {
    var target = e.target;
    if (!target.getAttribute || target.getAttribute('data-role') !== 'tl-label') return;
    var i = findTimelineEntry(target.getAttribute('data-tid'));
    if (i < 0) return;
    state.timeline[i].label = target.value;
    saveState();
  });

  // 改完标注（失焦/回车）后，让碎片卡片上的标注跟着更新
  els.tlList.addEventListener('change', function (e) {
    var target = e.target;
    if (!target.getAttribute || target.getAttribute('data-role') !== 'tl-label') return;
    renderCards();
  });

  /* ---------------- 时间轴直接添加 ---------------- */

  function openTlAdd() {
    els.tlAddBtn.hidden = true;
    els.tlAddForm.hidden = false;
    els.tlNewText.value = '';
    els.tlNewText.focus();
    els.tlNewText.style.height = 'auto';
  }

  function closeTlAdd() {
    els.tlAddForm.hidden = true;
    els.tlAddBtn.hidden = false;
    els.tlNewText.value = '';
  }

  els.tlAddBtn.addEventListener('click', openTlAdd);
  els.tlCancel.addEventListener('click', closeTlAdd);

  els.tlAddSave.addEventListener('click', function () {
    if (addTimelineDirect(els.tlNewText.value)) {
      closeTlAdd();
      toast('已加入时间轴');
      els.tlScroll.scrollTop = els.tlScroll.scrollHeight;
    }
  });

  els.tlNewText.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      els.tlAddSave.click();
    } else if (e.key === 'Escape') {
      closeTlAdd();
    }
  });

  els.tlNewText.addEventListener('input', function () {
    els.tlNewText.style.height = 'auto';
    els.tlNewText.style.height = Math.min(els.tlNewText.scrollHeight, 180) + 'px';
  });

  /* ---------------- 移动端标签 ---------------- */

  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var view = tab.getAttribute('data-tab');
      els.body.setAttribute('data-view', view);
      document.querySelectorAll('.tab').forEach(function (t) {
        t.classList.toggle('is-active', t === tab);
      });
    });
  });

  /* ---------------- 顶栏「⋯」菜单 ---------------- */

  function setMoreOpen(open) {
    els.moreMenu.hidden = !open;
    els.btnMore.setAttribute('aria-expanded', open ? 'true' : 'false');
    els.btnMore.classList.toggle('is-open', open);
  }

  els.btnMore.addEventListener('click', function (e) {
    e.stopPropagation();
    setMoreOpen(els.moreMenu.hidden);
  });

  els.moreMenu.addEventListener('click', function (e) {
    if (e.target.closest('.more-item')) setMoreOpen(false);
  });

  document.addEventListener('click', function (e) {
    if (els.moreMenu.hidden) return;
    if (e.target.closest('.more-wrap')) return;
    setMoreOpen(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !els.moreMenu.hidden) setMoreOpen(false);
  });

  /* ---------------- 导出 / 导入 ---------------- */

  els.btnExport.addEventListener('click', function () {
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var name = '梦食书架备份-'
      + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '.json';

    var payload = {
      app: 'mengshi',
      version: 3,
      exportedAt: new Date().toISOString(),
      currentWorkId: root.currentWorkId,
      works: root.works
    };

    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出 ' + root.works.length + ' 个作品');
  });

  els.btnImport.addEventListener('click', function () {
    els.fileImport.click();
  });

  els.fileImport.addEventListener('change', function () {
    var file = els.fileImport.files && els.fileImport.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      var incoming = null;
      try {
        var data = JSON.parse(String(reader.result));
        incoming = migrate(data);
        if (!incoming || !Array.isArray(incoming.works) || incoming.works.length === 0) {
          throw new Error('格式不对');
        }
      } catch (err) {
        toast('导入失败：文件格式不正确');
        els.fileImport.value = '';
        return;
      }

      els.fileImport.value = '';

      askConfirm({
        title: '导入会覆盖当前书架',
        message: '导入文件里的作品会替换掉现在的内容，现在这些会消失。',
        facts: [
          { label: '现在书架上', value: root.works.length + ' 个作品' },
          { label: '即将导入', value: incoming.works.length + ' 个作品' }
        ],
        confirmText: '覆盖导入',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        root = incoming;
        primeFingerprints();   // 导入进来的作品保留原本的修改时间
        saveRoot();
        bindState();
        showShelf();
        toast('已导入 ' + root.works.length + ' 个作品');
      });
    };
    reader.readAsText(file);
  });

  /* ---------------- 启动 ---------------- */

  // 先给现有作品打一次内容指纹：之后「只是打开看看」不会改动修改时间
  primeFingerprints();

  els.input.placeholder = kindPlaceholder(captureKind);
  renderCaptureTags();
  renderCaptureKinds();
  renderFilterBar();

  // 第一次打开：给一个示例作品，免得书架空空如也（只做一次）
  if (root.works.length === 0 && !root.seeded) {
    seedFirstWork();
    saveRoot();
  }

  try { history.replaceState({ screen: 'shelf' }, ''); } catch (e) { /* 忽略 */ }
  showShelf();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 静默失败 */ });
    });
  }
})();
