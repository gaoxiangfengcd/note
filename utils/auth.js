const AUTH_KEY = "clinical_auth_user";
const LOGIN_PAGE = "/pages/login/login";

const AVATAR_COLORS = ["#2384c9", "#2384c9", "#0f766e", "#7c3aed", "#be123c", "#b45309", "#047857", "#4338ca"];
const NAME_WORDS = ["青岚", "星河", "云舒", "知微", "清和", "南风"]; 

function getCurrentRouteWithQuery() {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1];
  if (!current || !current.route) {
    return "/pages/home/home";
  }
  const options = current.options || {};
  const query = Object.keys(options)
    .map((key) => encodeURIComponent(key) + "=" + encodeURIComponent(options[key]))
    .join("&");
  return "/" + current.route + (query ? "?" + query : "");
}

function makeRandomProfile() {
  const seed = Date.now() + Math.floor(Math.random() * 10000);
  return {
    nickName: "可修改昵称",
    avatarColor: AVATAR_COLORS[seed % AVATAR_COLORS.length]
  };
}

function getStoredUser() {
  return wx.getStorageSync(AUTH_KEY) || null;
}

function getUser() {
  const user = getStoredUser();
  return user && user.loggedIn ? user : null;
}

function isLoggedIn() {
  return Boolean(getUser());
}

function saveUser(profile) {
  const current = getUser() || {};
  const hasUsableName = current.nickName && current.nickName !== "微信用户" && String(current.nickName).length <= 8;
  const fallback = hasUsableName ? current : makeRandomProfile();
  const nickName = profile.nickName || fallback.nickName || "可修改昵称";
  const stableUserId = profile.userId || current.userId || "";
  const user = {
    loggedIn: Boolean(stableUserId),
    userId: stableUserId,
    openid: profile.openid || current.openid || "",
    nickName,
    avatarUrl: Object.prototype.hasOwnProperty.call(profile, "avatarUrl") ? profile.avatarUrl : (current.avatarUrl || ""),
    avatarColor: profile.avatarColor || current.avatarColor || fallback.avatarColor || "#2384c9",
    avatarText: Object.prototype.hasOwnProperty.call(profile, "avatarText") ? profile.avatarText : (current.avatarText || "医"),
    gender: profile.gender || current.gender || 0,
    loginType: profile.loginType || current.loginType || "wechat",
    phoneCode: profile.phoneCode || current.phoneCode || "",
    phoneNumber: profile.phoneNumber || current.phoneNumber || "",
    wxCode: profile.wxCode || current.wxCode || "",
    loginAt: current.loginAt || Date.now(),
    updatedAt: Date.now()
  };
  wx.setStorageSync(AUTH_KEY, user);
  return user;
}

function getUserId() {
  const user = getUser();
  return user && user.userId ? user.userId : "";
}

function clearUser() {
  wx.removeStorageSync(AUTH_KEY);
}

function buildLoginUrl(redirect) {
  return LOGIN_PAGE + "?redirect=" + encodeURIComponent(redirect || "/pages/home/home");
}

function ensureLoggedIn() {
  if (isLoggedIn()) {
    return true;
  }
  const redirect = getCurrentRouteWithQuery();
  wx.navigateTo({ url: buildLoginUrl(redirect) });
  return false;
}

module.exports = {
  AUTH_KEY,
  LOGIN_PAGE,
  buildLoginUrl,
  clearUser,
  ensureLoggedIn,
  getUser,
  getStoredUser,
  getUserId,
  isLoggedIn,
  saveUser
};
