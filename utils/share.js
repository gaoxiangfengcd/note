const DEFAULT_TITLE = "医好记｜语音记待办，交班不遗漏";
const DEFAULT_PATH = "/pages/home/home";

function showShareMenu() {
  if (!wx.showShareMenu) return;
  wx.showShareMenu({
    withShareTicket: true,
    menus: ["shareAppMessage", "shareTimeline"]
  });
}

function appMessage() {
  return {
    title: DEFAULT_TITLE,
    path: DEFAULT_PATH
  };
}

function timeline() {
  return {
    title: DEFAULT_TITLE,
    query: ""
  };
}

module.exports = {
  showShareMenu,
  appMessage,
  timeline
};
