const share = require("../../utils/share");
const auth = require("../../utils/auth");
const formulasStore = require("../../utils/formulas");
const COMMON_KEY = "clinical_common_formulas";

function getCommonKey() {
  const userId = auth.getUserId();
  return userId ? COMMON_KEY + "_" + userId : "";
}

function getCommonItems() {
  const key = getCommonKey();
  if (!key) return [];
  const value = wx.getStorageSync(key);
  return Array.isArray(value) ? value : [];
}

function getStoredCommonItems() {
  const key = getCommonKey();
  if (!key) return [];
  const value = wx.getStorageSync(key);
  return Array.isArray(value) ? value : [];
}

function saveCommonItems(items) {
  const key = getCommonKey();
  if (key) wx.setStorageSync(key, items);
}

function toCard(formula, commonIds = []) {
  return {
    id: formula.id,
    name: formula.name,
    category: formula.category,
    summary: formula.summary,
    isCommon: commonIds.includes(formula.id)
  };
}

Page({
  data: {
    activeTab: "common",
    commonItems: [],
    searchKeyword: "",
    categories: [],
    activeCategory: "全部",
    libraryItems: []
  },

  onLoad() {
    share.showShareMenu();
    this.rebuildLibrary();
  },

  onShow() {
    share.showShareMenu();
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1, hidden: false });
    }
    this.setData({ commonItems: auth.isLoggedIn() ? getCommonItems() : [] }, () => this.rebuildLibrary());
  },

  switchTab(event) {
    const tab = event.currentTarget.dataset.tab;
    if (!tab || tab === this.data.activeTab) return;
    this.setData({ activeTab: tab });
  },

  onSearchInput(event) {
    this.setData({ searchKeyword: event.detail.value || "" }, () => this.rebuildLibrary());
  },

  clearSearch() {
    this.setData({ searchKeyword: "" }, () => this.rebuildLibrary());
  },

  selectCategory(event) {
    const name = event.currentTarget.dataset.name;
    const nextCategory = name === this.data.activeCategory ? "全部" : name;
    this.setData({ activeCategory: nextCategory }, () => this.rebuildLibrary());
  },

  rebuildLibrary() {
    const storedCommonItems = getStoredCommonItems();
    const commonItems = storedCommonItems;
    const commonIds = storedCommonItems.map((item) => item.id);
    const categories = ["全部", ...formulasStore.getAllCategories()];
    const keyword = String(this.data.searchKeyword || "").trim().toLowerCase();
    const activeCategory = this.data.activeCategory || "全部";
    const libraryItems = (formulasStore.FORMULAS || [])
      .filter((formula) => Array.isArray(formula.inputs) && formula.inputs.length > 0)
      .filter((formula) => activeCategory === "全部" || formula.category === activeCategory)
      .filter((formula) => {
        if (!keyword) return true;
        return (
          String(formula.name || "").toLowerCase().includes(keyword) ||
          String(formula.category || "").toLowerCase().includes(keyword) ||
          String(formula.summary || "").toLowerCase().includes(keyword) ||
          String(formula.pinyinInitial || "").toLowerCase() === keyword
        );
      })
      .slice(0, 120)
      .map((formula) => toCard(formula, commonIds));
    this.setData({ categories, libraryItems, commonItems });
  },

  toggleCommon(event) {
    if (!auth.ensureLoggedIn()) return;
    const id = event.currentTarget.dataset.id;
    const formula = formulasStore.getFormulaById(id);
    if (!formula) return;
    const current = getStoredCommonItems();
    const exists = current.some((item) => item.id === id);
    const next = exists
      ? current.filter((item) => item.id !== id)
      : [{ id: formula.id, name: formula.name, category: formula.category, summary: formula.summary }, ...current.filter((item) => item.id !== id)];
    saveCommonItems(next);
    this.setData({ commonItems: next }, () => this.rebuildLibrary());
    wx.showToast({ title: exists ? "已取消常用" : "已添加常用", icon: "none" });
  },

  openFormula(event) {
    if (!auth.ensureLoggedIn()) {
      return;
    }
    const id = event.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/packages/formula/pages/formula/formula?id=${id}`
    });
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
