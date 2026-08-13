const auth = require("../utils/auth");

Component({
  data: {
    selected: 0,
    hidden: false,
    recording: false,
    list: [
      {
        pagePath: "/pages/home/home",
        text: "语音记",
        icon: "todo"
      },
      {
        pagePath: "/pages/tools/tools",
        text: "医学计算",
        icon: "⚕"
      },
      {
        pagePath: "/pages/handoff/handoff",
        text: "交班",
        icon: "handoff"
      },
      {
        pagePath: "/pages/my/my",
        text: "我的",
        icon: "mine"
      }
    ]
  },

  methods: {
    switchTab(event) {
      const path = event.currentTarget.dataset.path;
      wx.switchTab({ url: path });
    },

    voiceTouchStart() {
      if (!auth.ensureLoggedIn()) {
        return;
      }
      const pages = getCurrentPages();
      const current = pages[pages.length - 1];
      if (current && typeof current.startVoiceTodoPress === "function") {
        this.setData({ recording: true });
        current.startVoiceTodoPress();
        return;
      }

      this.setData({ recording: true });
      wx.setStorageSync("clinical_open_voice_todo", Date.now());
      wx.switchTab({ url: "/pages/home/home" });
    },

    voiceTouchEnd() {
      this.setData({ recording: false });
      const pages = getCurrentPages();
      const current = pages[pages.length - 1];
      if (current && typeof current.stopVoiceTodoPress === "function") {
        current.stopVoiceTodoPress();
        return;
      }

      wx.setStorageSync("clinical_stop_voice_todo", Date.now());
    }
  }
});
