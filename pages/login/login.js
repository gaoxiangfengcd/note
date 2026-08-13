const auth = require("../../utils/auth");
const store = require("../../utils/store");

function isTabPage(url) {
  return ["/pages/home/home", "/pages/tools/tools", "/pages/handoff/handoff", "/pages/my/my"].includes(String(url || "").split("?")[0]);
}

Page({
  data: {
    loading: false,
    redirect: "/pages/home/home",
    agreed: false
  },

  onLoad(options) {
    const redirect = options && options.redirect ? decodeURIComponent(options.redirect) : "/pages/home/home";
    this.setData({ redirect });
  },

  onShow() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }
    if (auth.isLoggedIn()) {
      this.goNext();
    }
  },

  toggleAgreement() {
    this.setData({ agreed: !this.data.agreed });
  },

  openPrivacy() {
    wx.navigateTo({ url: "/pages/agreement/privacy/privacy" });
  },

  openDisclaimer() {
    wx.navigateTo({ url: "/pages/agreement/disclaimer/disclaimer" });
  },

  beforePhoneLogin() {
    if (this.data.agreed) return;
    wx.showToast({ title: "请先勾选并同意协议", icon: "none" });
  },

  onGetPhoneNumber(event) {
    if (this.data.loading) return;
    if (!this.data.agreed) {
      wx.showToast({ title: "请先勾选并同意协议", icon: "none" });
      return;
    }
    const detail = event.detail || {};
    if (detail.errMsg && detail.errMsg.indexOf("ok") === -1) {
      wx.showToast({ title: "需要授权手机号后登录", icon: "none" });
      return;
    }
    this.setData({ loading: true });
    this.loginWithWechatProfile({
      phoneCode: detail.code || "",
      phoneNumber: "",
      loginType: "phone"
    });
  },

  loginWithWechatProfile(phoneProfile) {
    if (typeof wx.getUserProfile !== "function") {
      this.loginWithWechat(phoneProfile);
      return;
    }
    wx.getUserProfile({
      desc: "用于展示你的微信头像和昵称",
      success: (res) => {
        this.loginWithWechat(Object.assign({}, phoneProfile, res.userInfo || {}));
      },
      fail: () => {
        this.loginWithWechat(phoneProfile);
      }
    });
  },

  loginWithWechat(profile) {
    profile = profile || {};
    wx.login({
      success: async (res) => {
        const code = res.code || "";
        if (!code) {
          wx.showToast({ title: "微信登录失败", icon: "none" });
          this.setData({ loading: false });
          return;
        }
        try {
          const storedUser = auth.getStoredUser() || {};
          const loginResult = await store.loginWithWechatCode({
            code,
            previousUserId: storedUser.userId || "",
            phoneCode: profile.phoneCode || ""
          });
          auth.saveUser(Object.assign({}, profile || {}, loginResult.user || {}, {
            userId: loginResult.userId,
            openid: loginResult.openid,
            wxCode: code,
            loginType: profile.loginType || "wechat"
          }));
          wx.showToast({ title: "登录成功", icon: "success" });
          setTimeout(() => this.goNext(), 300);
        } catch (error) {
          console.error("微信登录换取 openid 失败", error);
          wx.showToast({ title: "登录服务异常", icon: "none" });
        } finally {
          this.setData({ loading: false });
        }
      },
      fail: () => {
        wx.showToast({ title: "微信登录失败", icon: "none" });
        this.setData({ loading: false });
      }
    });
  },

  goNext() {
    const url = this.data.redirect || "/pages/home/home";
    if (isTabPage(url)) {
      wx.switchTab({ url: url.split("?")[0] });
      return;
    }
    wx.reLaunch({ url });
  }
});
