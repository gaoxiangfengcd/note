const share = require("../../utils/share");
const auth = require("../../utils/auth");
const store = require("../../utils/store");

const POSTER_DESIGN_WIDTH = 640;
const HANDOFF_QRCODE_PATH = "/assets/qrcode/yihaoji-qrcode.jpg";
const DEFAULT_HANDOFF_MESSAGES = [
  "每一个被你温柔对待的瞬间，都在时光里发光。",
  "你曾照亮过谁的路，那光也会照回你身上。",
  "生命因你的存在，而多了一份从容。",
  "那些你付出的善意，终会以另一种方式回来。",
  "所有的等待，都会等来春暖花开。",
  "你听过的心跳，都是这个世界最真实的旋律。",
  "愿你的眼里永远有光，心里永远有爱。",
  "每一份认真，都让世界变得更好一点。",
  "你握着的不只是听诊器，还有希望。",
  "那些默默守护的时光，终将被岁月温柔以待。"
];

function appendFlower(content) {
  const text = String(content || "").trim();
  if (!text) return "🌺";
  return /🌺$/.test(text) ? text : `${text} 🌺`;
}

function getFallbackHandoffMessage() {
  return appendFlower(DEFAULT_HANDOFF_MESSAGES[Math.floor(Math.random() * DEFAULT_HANDOFF_MESSAGES.length)]);
}

function formatDateTime(timestamp) {
  const date = new Date(timestamp || Date.now());
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateOnly(timestamp) {
  const date = new Date(timestamp || Date.now());
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getBedSortValue(bedNo) {
  const text = String(bedNo || "").trim();
  const match = text.match(/\d+/);
  return { number: match ? Number(match[0]) : Number.MAX_SAFE_INTEGER, text };
}

function compareTodo(left, right) {
  const leftBed = getBedSortValue(left.bedNo);
  const rightBed = getBedSortValue(right.bedNo);
  if (leftBed.number !== rightBed.number) return leftBed.number - rightBed.number;
  if (leftBed.text !== rightBed.text) return leftBed.text.localeCompare(rightBed.text, "zh-Hans-CN");
  return Number(right.createdAt || 0) - Number(left.createdAt || 0);
}

function normalizeTodo(todo) {
  const bedNo = String(todo.bedNo || "").trim();
  return {
    ...todo,
    idText: String(todo.id),
    bedNo,
    bedText: bedNo ? `${bedNo}床` : "未分床"
  };
}

function buildTodoGroups(todos, collapsedGroupMap = {}) {
  const groups = [];
  const groupMap = {};
  todos.forEach((todo) => {
    const key = todo.bedNo || "__none__";
    if (!groupMap[key]) {
      groupMap[key] = {
        key,
        bedText: todo.bedText,
        collapsed: Boolean(collapsedGroupMap[key]),
        items: [],
        count: 0,
        selectedCount: 0
      };
      groups.push(groupMap[key]);
    }
    groupMap[key].items.push(todo);
    groupMap[key].count += 1;
  });
  return groups.map((group) => ({
    ...group,
    visibleItems: group.collapsed ? group.items.slice(0, 1) : group.items
  }));
}

Page({
  data: {
    todos: [],
    todoGroups: [],
    collapsedGroupMap: {},
    selectedMap: {},
    selectedCount: 0,
    posterVisible: false,
    posterPath: "",
    posterDateText: formatDateOnly(Date.now()),
    posterWidth: 320,
    posterHeight: 490,
    posterDesignHeight: 980,
    generating: false
  },

  onShow() {
    share.showShareMenu();
    this.setTabBarHidden(this.data.posterVisible, 2);
    this.setData({ posterDateText: formatDateOnly(Date.now()) });
    if (!auth.isLoggedIn()) {
      this.setData({ todos: [], todoGroups: [], selectedMap: {}, selectedCount: 0 });
      return;
    }
    this.refreshTodos().catch((error) => {
      wx.showToast({ title: "数据库连接失败", icon: "none" });
      console.error("刷新交班待办失败", error);
    });
  },

  setTabBarHidden(hidden, selected = 2) {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected, hidden });
    }
  },

  async refreshTodos() {
    const sourceTodos = await store.getTodos();
    const todos = sourceTodos.filter((todo) => !todo.done).map(normalizeTodo).sort(compareTodo);
    const selectedMap = {};
    todos.forEach((todo) => {
      if (this.data.selectedMap[todo.idText]) selectedMap[todo.idText] = true;
    });
    this.setData({
      todos,
      selectedMap,
      selectedCount: Object.keys(selectedMap).length,
      todoGroups: this.buildGroups(todos, selectedMap, this.data.collapsedGroupMap)
    });
  },

  buildGroups(todos, selectedMap, collapsedGroupMap) {
    return buildTodoGroups(todos, collapsedGroupMap).map((group) => ({
      ...group,
      selectedCount: group.items.filter((todo) => selectedMap[todo.idText]).length
    }));
  },

  toggleTodo(event) {
    const id = String(event.currentTarget.dataset.id || "");
    if (!id) return;
    const selectedMap = { ...this.data.selectedMap };
    if (selectedMap[id]) delete selectedMap[id];
    else selectedMap[id] = true;
    this.setData({
      selectedMap,
      selectedCount: Object.keys(selectedMap).length,
      todoGroups: this.buildGroups(this.data.todos, selectedMap, this.data.collapsedGroupMap)
    });
  },

  selectAll() {
    const selectedMap = {};
    this.data.todos.forEach((todo) => {
      selectedMap[todo.idText] = true;
    });
    this.setData({
      selectedMap,
      selectedCount: this.data.todos.length,
      todoGroups: this.buildGroups(this.data.todos, selectedMap, this.data.collapsedGroupMap)
    });
  },

  clearSelected() {
    this.setData({
      selectedMap: {},
      selectedCount: 0,
      todoGroups: this.buildGroups(this.data.todos, {}, this.data.collapsedGroupMap)
    });
  },

  toggleGroup(event) {
    const key = String(event.currentTarget.dataset.key || "");
    if (!key) return;
    const collapsedGroupMap = {
      ...this.data.collapsedGroupMap,
      [key]: !this.data.collapsedGroupMap[key]
    };
    this.setData({
      collapsedGroupMap,
      todoGroups: this.buildGroups(this.data.todos, this.data.selectedMap, collapsedGroupMap)
    });
  },

  getSelectedTodos() {
    return this.data.todos.filter((todo) => this.data.selectedMap[todo.idText]);
  },

  async generatePoster() {
    if (!auth.ensureLoggedIn()) return;
    if (this.data.generating) return;
    const selectedTodos = this.getSelectedTodos();
    if (!selectedTodos.length) {
      wx.showToast({ title: "请选择待办事项", icon: "none" });
      return;
    }
    let handoffMessage = getFallbackHandoffMessage();
    try {
      const message = await store.getRandomHandoffMessage();
      if (message && message.content) {
        handoffMessage = appendFlower(message.content);
      }
    } catch (error) {
      console.warn("读取交班话术失败，使用默认话术", error);
    }
    const posterDesignHeight = this.calculatePosterHeight(selectedTodos);
    const posterSize = this.getPosterSize(posterDesignHeight);
    this.setData({ generating: true, posterPath: "" }, () => {
      setTimeout(() => {
        this.setTabBarHidden(true, 2);
        this.setData({
          posterVisible: true,
          posterWidth: posterSize.width,
          posterHeight: posterSize.height,
          posterDesignHeight,
          posterDateText: formatDateOnly(Date.now())
        }, () => {
          setTimeout(() => this.drawPoster(selectedTodos, handoffMessage), 220);
        });
      }, 180);
    });
  },

  getPosterSize(designHeight) {
    let windowWidth = 375;
    try {
      const systemInfo = wx.getSystemInfoSync();
      windowWidth = systemInfo.windowWidth || windowWidth;
    } catch (error) {}
    const width = Math.max(280, Math.min(windowWidth - 24, windowWidth * 0.9));
    const scale = width / POSTER_DESIGN_WIDTH;
    return {
      width,
      height: Math.ceil(designHeight * scale),
      scale
    };
  },

  estimateTextLines(text, maxCharsPerLine = 18) {
    const length = String(text || "").length;
    return Math.max(1, Math.ceil(length / maxCharsPerLine));
  },

  calculatePosterHeight(selectedTodos) {
    let y = 248;
    let currentBed = "";
    selectedTodos.forEach((todo) => {
      if (todo.bedText !== currentBed) {
        currentBed = todo.bedText;
        y += 42;
      }
      y += this.estimateTextLines(todo.title, 16) * 34 + 14;
    });
    return Math.max(680, y + 260);
  },

  drawRoundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  },

  drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = String(text || "").split("");
    let line = "";
    let count = 0;
    for (let index = 0; index < chars.length; index += 1) {
      const next = line + chars[index];
      if (ctx.measureText(next).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
        count += 1;
        line = chars[index];
        if (count >= maxLines - 1) {
          let finalLine = chars.slice(index).join("");
          while (ctx.measureText(finalLine + "...").width > maxWidth && finalLine.length) {
            finalLine = finalLine.slice(0, -1);
          }
          ctx.fillText(finalLine + "...", x, y);
          return y + lineHeight;
        }
      } else {
        line = next;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  },

  drawPoster(selectedTodos, handoffMessage = getFallbackHandoffMessage()) {
    const width = POSTER_DESIGN_WIDTH;
    const height = this.data.posterDesignHeight;
    const canvasWidth = this.data.posterWidth;
    const canvasHeight = this.data.posterHeight;
    const scale = canvasWidth / POSTER_DESIGN_WIDTH;
    const side = 44;
    const ctx = wx.createCanvasContext("handoffPoster", this);
    ctx.scale(scale, scale);
    ctx.setFillStyle("#fbf8ef");
    ctx.fillRect(0, 0, width, height);
    ctx.setFillStyle("#ffffff");
    this.drawRoundRect(ctx, 20, 20, width - 40, height - 40, 26);
    ctx.fill();
    ctx.setStrokeStyle("#efe3cf");
    ctx.setLineWidth(2);
    ctx.stroke();

    ctx.setFillStyle("#14243a");
    ctx.setFontSize(36);
    ctx.setTextAlign("center");
    ctx.fillText("交班记录", width / 2, 92);
    ctx.setFontSize(21);
    ctx.setFillStyle("#7b8794");
    ctx.fillText(formatDateTime(Date.now()), width / 2, 132);

    ctx.setTextAlign("left");
    ctx.setFillStyle("#eaf5fc");
    this.drawRoundRect(ctx, side, 164, 160, 46, 23);
    ctx.fill();
    ctx.setFillStyle("#2384c9");
    ctx.setFontSize(24);
    ctx.fillText(`待办 ${selectedTodos.length} 项`, side + 24, 196);

    let y = 248;
    let currentBed = "";
    selectedTodos.forEach((todo) => {
      if (todo.bedText !== currentBed) {
        currentBed = todo.bedText;
        ctx.setFillStyle("#eaf5fc");
        this.drawRoundRect(ctx, side + 6, y - 28, 92, 38, 19);
        ctx.fill();
        ctx.setFillStyle("#2384c9");
        ctx.setFontSize(23);
        ctx.fillText(currentBed, side + 28, y - 1);
        y += 42;
      }
      ctx.setFillStyle("#2384c9");
      ctx.setFontSize(26);
      ctx.fillText("✓", side + 18, y);
      ctx.setFillStyle("#263445");
      ctx.setFontSize(24);
      y = this.drawWrappedText(ctx, todo.title, side + 64, y, width - side * 2 - 84, 34, 6) + 14;
    });

    const footerY = Math.min(y + 36, height - 228);
    ctx.setStrokeStyle("#e2d6c2");
    ctx.setLineWidth(3);
    ctx.setLineDash([8, 8], 0);
    ctx.beginPath();
    ctx.moveTo(side, footerY);
    ctx.lineTo(width - side, footerY);
    ctx.stroke();
    ctx.setLineDash([], 0);

    ctx.setFillStyle("#ffffff");
    this.drawRoundRect(ctx, side + 14, footerY + 34, 112, 112, 14);
    ctx.fill();
    ctx.drawImage(HANDOFF_QRCODE_PATH, side + 20, footerY + 40, 100, 100);
    ctx.setTextAlign("left");
    ctx.setFillStyle("#263445");
    ctx.setFontSize(24);
    ctx.fillText("医好记交班记录", side + 146, footerY + 78);
    ctx.setFillStyle("#7b8794");
    ctx.setFontSize(22);
    ctx.fillText("由医好记小程序生成", side + 146, footerY + 110);
    ctx.setFillStyle("#9aa4ae");
    ctx.setFontSize(20);
    ctx.fillText(appendFlower(handoffMessage || getFallbackHandoffMessage()), side + 146, footerY + 152);

    ctx.draw(false, () => {
      setTimeout(() => {
        wx.canvasToTempFilePath({
        canvasId: "handoffPoster",
        width: canvasWidth,
        height: canvasHeight,
        destWidth: width * 2,
        destHeight: height * 2,
        success: (res) => this.setData({ posterPath: res.tempFilePath, generating: false }),
        fail: () => {
          this.setData({ generating: false });
          wx.showToast({ title: "生成失败", icon: "none" });
        }
        }, this);
      }, 120);
    });
  },

  savePoster() {
    if (!this.data.posterPath) {
      wx.showToast({ title: "图片生成中", icon: "none" });
      return;
    }
    wx.saveImageToPhotosAlbum({
      filePath: this.data.posterPath,
      success: () => wx.showToast({ title: "已保存", icon: "success" }),
      fail: () => wx.showToast({ title: "保存失败", icon: "none" })
    });
  },

  sharePoster() {
    if (!this.data.posterPath) {
      wx.showToast({ title: "图片生成中", icon: "none" });
      return;
    }
    if (wx.showShareImageMenu) wx.showShareImageMenu({ path: this.data.posterPath });
    else wx.showToast({ title: "请长按图片分享", icon: "none" });
  },

  closePoster() {
    this.setData({ posterVisible: false });
    this.setTabBarHidden(false, 2);
  },

  goHome() {
    this.setTabBarHidden(false, 0);
    wx.switchTab({ url: "/pages/home/home" });
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
