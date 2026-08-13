const share = require("../../utils/share");
const auth = require("../../utils/auth");
const store = require("../../utils/store");
const FEEDBACK_KEY = "clinical_user_feedbacks";

function getUserStorageKey(key) {
  return key + "_" + auth.getUserId();
}

Page({
  data: {
    userName: "可修改昵称",
    avatarInitial: "医",
    avatarUrl: "",
    avatarColor: "#2384c9",
    feedbackVisible: false,
    feedbackText: "",
    shortcutVisible: false,
    profileVisible: false,
    editNickName: "",
    editAvatarColor: "#2384c9",
    editAvatarText: "医",
    editAvatarUrl: "",
    selectedAvatarTemplate: "",
    avatarTemplates: [
      { id: "mazi", name: "麻子", avatarColor: "#f59e0b", avatarText: "😵‍💫" },
      { id: "liuyedao", name: "柳叶刀", avatarColor: "#334155", avatarText: "🔪" },
      { id: "neijuanxia", name: "内卷侠", avatarColor: "#2384c9", avatarText: "🌀" },
      { id: "baogan", name: "爆肝", avatarColor: "#ef4444", avatarText: "💥" },
      { id: "jixianfeng", name: "急先锋", avatarColor: "#dc2626", avatarText: "🚑" },
      { id: "yemaozi", name: "夜猫子", avatarColor: "#92400e", avatarText: "🦉" },
      { id: "haiziwang", name: "孩子王", avatarColor: "#f59e0b", avatarText: "👱" },
      { id: "yanjiusheng", name: "研究生", avatarColor: "#111827", avatarText: "🎓" },
      { id: "luosidao", name: "螺丝刀", avatarColor: "#64748b", avatarText: "🔧" },
      { id: "naodongdakai", name: "脑洞大开", avatarColor: "#ec4899", avatarText: "🧠" },
      { id: "paipianwang", name: "拍片王", avatarColor: "#0f766e", avatarText: "📸" },
      { id: "jiyinlieren", name: "基因猎人", avatarColor: "#7c3aed", avatarText: "🧬" },
      { id: "yingyangdashi", name: "营养大师", avatarColor: "#16a34a", avatarText: "🥗" },
      { id: "huxiji", name: "呼吸机", avatarColor: "#ef4444", avatarText: "🫁" },
      { id: "shouwangzhe", name: "守望者", avatarColor: "#475569", avatarText: "🛡️" },
      { id: "wuyingdeng", name: "无影灯", avatarColor: "#f59e0b", avatarText: "💡" },
      { id: "xiaolvren", name: "小绿人", avatarColor: "#22c55e", avatarText: "👨‍⚕️" },
      { id: "wofocibei", name: "我佛慈悲", avatarColor: "#f59e0b", avatarText: "🙏" },
      { id: "kangfuxia", name: "康复侠", avatarColor: "#db2777", avatarText: "🦸" },
      { id: "xiaokouchangkai", name: "笑口常开", avatarColor: "#f59e0b", avatarText: "😁" },
      { id: "jingshenmeili", name: "精神美丽", avatarColor: "#eab308", avatarText: "✨" },
      { id: "mopidashi", name: "磨皮大师", avatarColor: "#eab308", avatarText: "🧑‍⚕️" },
      { id: "shijianjingzhi", name: "时间静止大师", avatarColor: "#64748b", avatarText: "⏸️" },
      { id: "juyudao", name: "菊与刀", avatarColor: "#475569", avatarText: "🗡️" }
    ]
  },

  onShow() {
    share.showShareMenu();
    this.setTabBarHidden(this.data.feedbackVisible || this.data.profileVisible || this.data.shortcutVisible);
    this.refreshUser();
  },

  setTabBarHidden(hidden) {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3, hidden });
    }
  },

  async refreshUser() {
    const localUser = auth.getUser() || {};
    this.applyUserProfile(localUser);
    if (!localUser.userId) {
      return;
    }
    try {
      const remoteUser = await store.getUserProfile();
      if (remoteUser && remoteUser.userId) {
        const user = auth.saveUser(remoteUser);
        this.applyUserProfile(user);
      }
    } catch (error) {
      console.error("获取用户资料失败", error);
    }
  },

  applyUserProfile(user) {
    user = user || {};
    const userName = user.nickName || "可修改昵称";
    this.setData({
      userName,
      avatarInitial: user.avatarText || "医",
      avatarUrl: user.avatarUrl || "",
      avatarColor: user.avatarColor || "#2384c9"
    });
  },

  openDateCalculator() {
    wx.navigateTo({ url: "/pages/datecalc/datecalc" });
  },

  callContact() {
    wx.makePhoneCall({ phoneNumber: "17331230002" });
  },

  showDesktopGuide() {
    this.setData({ shortcutVisible: true });
    this.setTabBarHidden(true);
  },

  hideDesktopGuide() {
    this.setData({ shortcutVisible: false });
    this.setTabBarHidden(this.data.feedbackVisible || this.data.profileVisible);
  },

  showProfileEditor() {
    if (!auth.ensureLoggedIn()) return;
    const user = auth.getUser() || {};
    this.setData({
      profileVisible: true,
      editNickName: user.nickName || this.data.userName,
      editAvatarColor: user.avatarColor || this.data.avatarColor,
      editAvatarText: user.avatarText || (user.nickName || this.data.userName || "医").slice(0, 1),
      editAvatarUrl: user.avatarUrl || "",
      selectedAvatarTemplate: ""
    });
    this.setTabBarHidden(true);
  },

  hideProfileEditor() {
    this.setData({ profileVisible: false });
    this.setTabBarHidden(this.data.feedbackVisible || this.data.shortcutVisible);
  },

  onEditNickNameInput(event) {
    const nickName = event.detail.value;
    this.setData({ editNickName: nickName });
  },

  chooseAvatarTemplate(event) {
    const templateId = event.currentTarget.dataset.id;
    const template = this.data.avatarTemplates.find((item) => item.id === templateId);
    if (!template) {
      return;
    }
    this.setData({
      selectedAvatarTemplate: template.id,
      editNickName: template.name,
      editAvatarUrl: "",
      editAvatarColor: template.avatarColor,
      editAvatarText: template.avatarText
    });
  },

  async saveProfile() {
    if (!auth.ensureLoggedIn()) return;
    const nickName = String(this.data.editNickName || "").trim();
    if (!nickName) {
      wx.showToast({ title: "请输入昵称", icon: "none" });
      return;
    }
    wx.showLoading({ title: "保存中" });
    try {
      const remoteUser = await store.updateUserProfile({
        nickName,
        avatarUrl: this.data.editAvatarUrl || "",
        avatarColor: this.data.editAvatarColor,
        avatarText: this.data.editAvatarText || String(nickName || "医").slice(0, 1)
      });
      const user = auth.saveUser(remoteUser || {
        nickName,
        avatarUrl: this.data.editAvatarUrl || "",
        avatarColor: this.data.editAvatarColor,
        avatarText: this.data.editAvatarText || String(nickName || "医").slice(0, 1)
      });
      this.applyUserProfile(user);
      this.hideProfileEditor();
      wx.showToast({ title: "已保存", icon: "success" });
    } catch (error) {
      console.error("保存用户资料失败", error);
      wx.showToast({ title: "保存失败", icon: "none" });
    } finally {
      wx.hideLoading();
    }
  },

  showFeedback() {
    if (!auth.ensureLoggedIn()) return;
    this.setData({ feedbackVisible: true, feedbackText: "" });
    this.setTabBarHidden(true);
  },

  hideFeedback() {
    this.setData({ feedbackVisible: false, feedbackText: "" });
    this.setTabBarHidden(this.data.profileVisible || this.data.shortcutVisible);
  },

  noop() {},

  onFeedbackInput(event) {
    this.setData({ feedbackText: event.detail.value });
  },

  submitFeedback() {
    if (!auth.ensureLoggedIn()) return;
    const content = String(this.data.feedbackText || "").trim();
    if (!content) {
      wx.showToast({ title: "请输入反馈内容", icon: "none" });
      return;
    }
    const stored = wx.getStorageSync(getUserStorageKey(FEEDBACK_KEY));
    const feedbacks = Array.isArray(stored) ? stored : [];
    feedbacks.unshift({ content, createdAt: Date.now(), userName: this.data.userName });
    wx.setStorageSync(getUserStorageKey(FEEDBACK_KEY), feedbacks);
    wx.showToast({ title: "已提交反馈", icon: "success" });
    this.hideFeedback();
  },

  logout() {
    if (!auth.isLoggedIn()) {
      wx.showToast({ title: "当前未登录", icon: "none" });
      return;
    }
    wx.showModal({
      title: "确认登出",
      content: "登出后需要重新登录才能使用功能。",
      confirmText: "登出",
      success: (res) => {
        if (!res.confirm) return;
        auth.clearUser();
        wx.reLaunch({ url: "/pages/login/login" });
      }
    });
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
