const share = require("../../../../utils/share");
const auth = require("../../../../utils/auth");
const formulasStore = require("../../../../utils/formulas");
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

function saveCommonItems(items) {
  const key = getCommonKey();
  if (key) wx.setStorageSync(key, items);
}

function isFormulaCommon(id) {
  return getCommonItems().some((item) => item.id === id);
}

function buildFormulaExplanation(formula) {
  const inputText = (formula.inputs || [])
    .map((input) => {
      if (input.type === "select") {
        const options = (input.options || []).map((option) => option.label).join("、");
        return `${input.label}: ${options}`;
      }
      return `${input.label}${input.unit ? `(${input.unit})` : ""}`;
    })
    .join("; ");
  return {
    purpose: formula.summary || "用于临床计算和辅助判断。",
    params: inputText || "无需额外参数。",
    method: "填写完整参数后,系统会自动根据该公式的计算逻辑输出数值、单位和分层提示。",
    result: "结果区域会显示计算值;如公式有分层标准,会同步展示风险/严重度/分级解释。",
    caution: "计算结果仅供临床辅助参考,不能替代医生对病史、体征、检查结果和指南适用性的综合判断。"
  };
}

Page({
  data: {
    formulaId: "",
    name: "",
    summary: "",
    category: "",
    isCommon: false,
    inputs: [],
    values: {},
    // 用于 select 展示文本(WXML picker 需要 index)
    selectIndex: {},
    result: null,
    error: "",
    explanation: null,
    explainVisible: false,
    // 自定义选项弹层
    optionPickerVisible: false,
    optionPickerKey: "",
    optionPickerLabel: "",
    optionPickerOptions: [],
    optionPickerIndex: [0],
    keyboardVisible: false
  },

  onLoad(query) {
    share.showShareMenu();
    if (!auth.ensureLoggedIn()) {
      return;
    }
    const id = query.id;
    const formula = formulasStore.getFormulaById(id);
    if (!formula) {
      wx.showToast({ title: "公式不存在", icon: "none" });
      return;
    }
    // 深拷贝可展示字段(去掉 compute 函数)
    const inputs = formula.inputs.map((it) => ({
      key: it.key,
      label: it.label,
      unit: it.unit || "",
      type: it.type,
      options: it.options || []
    }));
    wx.setNavigationBarTitle({ title: formula.name });
    const selectIndex = {};
    inputs.forEach((it) => {
      if (it.type === "select") selectIndex[it.key] = -1;
    });
    this.setData({
      formulaId: id,
      name: formula.name,
      summary: formula.summary,
      category: formula.category,
      isCommon: isFormulaCommon(id),
      inputs,
      values: {},
      selectIndex,
      result: null,
      error: "",
      explanation: buildFormulaExplanation(formula),
      explainVisible: false
    });
  },

  onShow() {
    share.showShareMenu();
    if (!auth.ensureLoggedIn()) {
      return;
    }
    if (!this.data.formulaId) {
      return;
    }
    this.setData({ isCommon: isFormulaCommon(this.data.formulaId) });
  },

  onNumberInput(e) {
    const key = e.currentTarget.dataset.key;
    const values = { ...this.data.values,[key]: e.detail.value };
    this.setData({ values }, () => this.computeIfReady());
  },

  onInputFocus() {
    this.setData({ keyboardVisible: true });
  },

  onInputBlur() {
    this.setData({ keyboardVisible: false });
  },

  onSelectChange(e) {
    const key = e.currentTarget.dataset.key;
    const index = Number(e.detail.value);
    const input = this.data.inputs.find((it) => it.key === key);
    const option = input && input.options[index];
    const values = { ...this.data.values, [key]: option ? option.value : "" };
    const selectIndex = { ...this.data.selectIndex, [key]: index };
    this.setData({ values, selectIndex }, () => this.computeIfReady());
  },

  // ==================== 自定义选项弹层 ====================
  openOptionPicker(e) {
    const key = e.currentTarget.dataset.key;
    const input = this.data.inputs.find((it) => it.key === key);
    if (!input || !input.options || !input.options.length) return;
    const current = this.data.selectIndex[key];
    const idx = current == null || current < 0 ? 0 : current;
    this.setData({
      optionPickerVisible: true,
      optionPickerKey: key,
      optionPickerLabel: input.label,
      optionPickerOptions: input.options,
      optionPickerIndex: [idx]
    });
  },

  onOptionPickerChange(e) {
    this.setData({ optionPickerIndex: e.detail.value });
  },

  cancelOptionPicker() {
    this.setData({ optionPickerVisible: false });
  },

  confirmOptionPicker() {
    const key = this.data.optionPickerKey;
    const idx = (this.data.optionPickerIndex && this.data.optionPickerIndex[0]) || 0;
    const options = this.data.optionPickerOptions || [];
    const option = options[idx];
    if (!key || !option) {
      this.setData({ optionPickerVisible: false });
      return;
    }
    const values = { ...this.data.values, [key]: option.value };
    const selectIndex = { ...this.data.selectIndex, [key]: idx };
    this.setData({
      values,
      selectIndex,
      optionPickerVisible: false
    }, () => this.computeIfReady());
  },

  isReadyToCompute() {
    return this.data.inputs.every((input) => {
      const value = this.data.values[input.key];
      return value !== undefined && value !== null && String(value).trim() !== "";
    });
  },

  computeIfReady() {
    if (!this.isReadyToCompute()) {
      this.setData({ result: null, error: "" });
      return;
    }
    this.compute();
  },

  compute() {
    const formula = formulasStore.getFormulaById(this.data.formulaId);
    if (!formula) return;
    const result = formula.compute(this.data.values || {});
    if (result && result.error) {
      this.setData({ result: null, error: result.error });
      return;
    }
    this.setData({ result, error: "" });
  },

  toggleCommon() {
    if (!auth.ensureLoggedIn()) return;
    const formula = formulasStore.getFormulaById(this.data.formulaId);
    if (!formula) return;
    const current = getCommonItems();
    const exists = current.some((item) => item.id === formula.id);
    const next = exists
      ? current.filter((item) => item.id !== formula.id)
      : [{ id: formula.id, name: formula.name, category: formula.category, summary: formula.summary }, ...current.filter((item) => item.id !== formula.id)];
    saveCommonItems(next);
    this.setData({ isCommon: !exists });
    wx.showToast({ title: exists ? "已从常用移除" : "已加入常用", icon: "none" });
  },

  reset() {
    const selectIndex = {};
    this.data.inputs.forEach((it) => {
      if (it.type === "select") selectIndex[it.key] = -1;
    });
    this.setData({ values: {}, selectIndex, result: null, error: "" });
  },

  copyResult() {
    if (!this.data.result) return;
    const r = this.data.result;
    const text = `${this.data.name}\n结果:${r.value} ${r.unit || ""}${r.level ? " (" + r.level + ")" : ""}`;
    wx.setClipboardData({ data: text });
  },

  showFormulaExplanation() {
    this.setData({ explainVisible: true });
  },

  hideFormulaExplanation() {
    this.setData({ explainVisible: false });
  },

  noop() {},

  // 获取 select 当前显示的 label(为模板方便,提前计算)
  // 在 onSelectChange / onLoad 时通过 selectIndex 计算
  getOptionLabel(key) {
    const input = this.data.inputs.find((it) => it.key === key);
    const index = this.data.selectIndex[key];
    if (!input || index == null || index < 0) return "请选择";
    return input.options[index] ? input.options[index].label : "请选择";
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
