App({
  onShow() {
    if (typeof wx.hideTabBar === "function") {
      wx.hideTabBar({ animation: false, fail: () => {} });
    }
  },

  globalData: {
    appName: "临床随手记"
  }
});
