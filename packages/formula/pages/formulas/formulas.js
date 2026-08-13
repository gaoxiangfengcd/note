const share = require("../../../../utils/share");
const auth = require("../../../../utils/auth");
const formulasStore = require("../../../../utils/formulas");

const FAVORITE_KEY = "clinical_formula_favorites";
const COMMON_KEY = "clinical_common_formulas";
const HOT_FORMULA_IDS = [
  "bmi",
  "bsa",
  "egfr-ckd-epi",
  "ccr-cockcroft",
  "gcs",
  "qsofa",
  "chads-vasc",
  "map",
  "pf-ratio",
  "curb65",
  "wells-pe",
  "anion-gap",
  "corrected-sodium",
  "corrected-calcium",
  "serum-osm",
  "child-pugh",
  "meld-na",
  "fib4",
  "anc",
  "maintenance-fluid",
  "bishop",
  "parkland",
  "carboplatin-calvert",
  "infusion-rate",
  "mcg-kg-min"
];

function getFavoriteKey() {
  return FAVORITE_KEY + "_" + auth.getUserId();
}

function getFavorites() {
  const value = wx.getStorageSync(getFavoriteKey());
  return Array.isArray(value) ? value : [];
}

function getCommonKey() {
  return COMMON_KEY + "_" + auth.getUserId();
}

function getCommonFormulas() {
  const value = wx.getStorageSync(getCommonKey());
  return Array.isArray(value) ? value : [];
}

function saveCommonFormulas(items) {
  wx.setStorageSync(getCommonKey(), items);
}

function toCommonItem(formula) {
  return {
    id: formula.id,
    name: formula.name,
    category: formula.category,
    summary: formula.summary
  };
}

Page({
  data: {
    // 分类 + 列表(默认视图)
    categories: [],
    activeCategory: "",
    groups: [],
    letters: [],
    activeLetter: "",
    scrollIntoLetter: "",
    specialMode: "",
    specialTitle: "",
    specialItems: [],
    favoriteCount: 0,
    commonIds: [],

    // 搜索态
    searchMode: false,   // 是否进入全局搜索
    keyword: "",         // 当前关键词
    searchResults: []    // [{ id, name, summary, nameHtml, summaryHtml }]
  },

  onLoad(query) {
    share.showShareMenu();
    if (!auth.ensureLoggedIn()) {
      return;
    }
    const cats = ["全部", ...formulasStore.getAllCategories()];
    this.setData({
      categories: cats,
      activeCategory: cats[0]
    });
    this.refreshCommon();
    this.rebuild();
    if (query && query.mode === "favorites") {
      this.showFavorites();
    }
    if (query && query.keyword) {
      const keyword = decodeURIComponent(query.keyword);
      this.setData({ searchMode: true, keyword });
      this.onSearchInput({ detail: { value: keyword } });
    }
  },

  onShow() {
    share.showShareMenu();
    if (!auth.ensureLoggedIn()) {
      return;
    }
    this.refreshCommon();
    this.setData({ favoriteCount: getFavorites().length });
    if (this.data.specialMode === "favorites") {
      this.showFavorites();
    }
  },

  // ==================== 分类列表构建 ====================
  rebuild() {
    const filter = this.data.activeCategory === "全部" ? "" : this.data.activeCategory;
    const commonSet = new Set(this.data.commonIds);
    const groups = formulasStore.getFormulasGroupedByLetter(filter).map((group) => ({
      ...group,
      items: group.items.map((item) => ({ ...item, isCommon: commonSet.has(item.id) }))
    }));
    const letters = groups.map((g) => g.letter);
    this.setData({
      groups,
      letters,
      activeLetter: letters[0] || "",
      specialMode: "",
      specialTitle: "",
      specialItems: []
    });
  },

  selectCategory(e) {
    const name = e.currentTarget.dataset.name;
    const nextCategory = name === this.data.activeCategory ? "全部" : name;
    this.setData({ activeCategory: nextCategory });
    this.rebuild();
  },

  showHot() {
    const commonSet = new Set(this.data.commonIds);
    const items = HOT_FORMULA_IDS
      .map((id) => formulasStore.getFormulaById(id))
      .filter(Boolean)
      .map((item) => ({ ...item, isCommon: commonSet.has(item.id) }));
    this.setData({
      specialMode: "hot",
      specialTitle: "热门公式",
      specialItems: items
    });
  },

  showFavorites() {
    const commonSet = new Set(this.data.commonIds);
    const items = getFavorites()
      .map((id) => formulasStore.getFormulaById(id))
      .filter(Boolean)
      .map((item) => ({ ...item, isCommon: commonSet.has(item.id) }));
    this.setData({
      favoriteCount: items.length,
      specialMode: "favorites",
      specialTitle: "我的收藏",
      specialItems: items
    });
  },

  showAllFormulas() {
    this.rebuild();
  },

  jumpToLetter(e) {
    const letter = e.currentTarget.dataset.letter;
    this.setData({
      activeLetter: letter,
      scrollIntoLetter: "letter-" + letter
    });
  },

  // ==================== 搜索态 ====================
  enterSearch() {
    this.setData({ searchMode: true, keyword: "", searchResults: [] });
  },

  cancelSearch() {
    this.setData({ searchMode: false, keyword: "", searchResults: [] });
  },

  clearKeyword() {
    this.setData({ keyword: "", searchResults: [] });
  },

  onSearchInput(e) {
    const kw = (e.detail.value || "").trim();
    this.setData({ keyword: e.detail.value });
    if (!kw) {
      this.setData({ searchResults: [] });
      return;
    }
    const all = formulasStore.FORMULAS || this._collectAll();
    const kwLower = kw.toLowerCase();
    const commonSet = new Set(this.data.commonIds);
    const results = [];
    all.forEach((f) => {
      const hitName = (f.name || "").toLowerCase().indexOf(kwLower) >= 0;
      const hitSummary = (f.summary || "").toLowerCase().indexOf(kwLower) >= 0;
      const hitCat = (f.category || "").toLowerCase().indexOf(kwLower) >= 0;
      const hitInitial = (f.pinyinInitial || "").toLowerCase() === kwLower;
      if (hitName || hitSummary || hitCat || hitInitial) {
        results.push({
          id: f.id,
          name: f.name,
          summary: f.summary,
          category: f.category,
          isCommon: commonSet.has(f.id),
          nameParts: this._split(f.name, kw),
          summaryParts: this._split(f.summary || "", kw)
        });
      }
    });
    this.setData({ searchResults: results });
  },

  // 将字符串拆成 [{text, hit:boolean}, ...] 用于关键词高亮
  _split(text, kw) {
    if (!text) return [];
    if (!kw) return [{ text, hit: false }];
    const parts = [];
    const lower = text.toLowerCase();
    const kwLower = kw.toLowerCase();
    let i = 0;
    while (i < text.length) {
      const idx = lower.indexOf(kwLower, i);
      if (idx < 0) {
        parts.push({ text: text.slice(i), hit: false });
        break;
      }
      if (idx > i) parts.push({ text: text.slice(i, idx), hit: false });
      parts.push({ text: text.slice(idx, idx + kw.length), hit: true });
      i = idx + kw.length;
    }
    return parts;
  },

  // 兜底:若数据源未暴露 getAllFormulas,通过全字母分组拼接
  _collectAll() {
    const groups = formulasStore.getFormulasGroupedByLetter("");
    const list = [];
    groups.forEach((g) => g.items.forEach((it) => list.push(it)));
    return list;
  },

  // ==================== 通用 ====================
  openFormula(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/packages/formula/pages/formula/formula?id=${id}`
    });
  },

  refreshCommon() {
    this.setData({ commonIds: getCommonFormulas().map((item) => item.id) });
  },

  toggleCommon(e) {
    const id = e.currentTarget.dataset.id;
    const formula = formulasStore.getFormulaById(id);
    if (!formula) return;
    const current = getCommonFormulas();
    const exists = current.some((item) => item.id === id);
    const next = exists ? current.filter((item) => item.id !== id) : [toCommonItem(formula), ...current.filter((item) => item.id !== id)];
    saveCommonFormulas(next);
    this.setData({ commonIds: next.map((item) => item.id) }, () => {
      if (this.data.searchMode && this.data.keyword) {
        this.onSearchInput({ detail: { value: this.data.keyword } });
      } else if (this.data.specialMode === "hot") {
        this.showHot();
      } else if (this.data.specialMode === "favorites") {
        this.showFavorites();
      } else {
        this.rebuild();
      }
    });
    wx.showToast({ title: exists ? "已取消常用" : "已添加常用", icon: "none" });
  },

  showComingSoon() {
    wx.showToast({ title: "敬请期待", icon: "none" });
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
