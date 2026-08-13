const share = require("../../utils/share");
function pad(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDate(value) {
  const parts = value.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

Page({
  data: {
    startDate: formatDate(new Date()),
    days: "",
    resultDate: ""
  },

  onShow() {
    share.showShareMenu();
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1, hidden: false });
    }
  },

  onDateChange(event) {
    this.setData({
      startDate: event.detail.value,
      resultDate: ""
    });
  },

  onDaysInput(event) {
    this.setData({
      days: event.detail.value,
      resultDate: ""
    });
  },

  calculateDate() {
    const days = Number(this.data.days);
    if (!this.data.days || Number.isNaN(days)) {
      wx.showToast({
        title: "请输入天数",
        icon: "none"
      });
      return;
    }

    const result = parseDate(this.data.startDate);
    result.setDate(result.getDate() + days);
    this.setData({ resultDate: formatDate(result) });
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
