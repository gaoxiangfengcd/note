// 通用音效播放工具
// 使用 wx.createInnerAudioContext 播放本地短音效
// 说明:音效文件位于 /assets/sound/dao.wav,勾选完成时播放

let slashCtx = null;

function ensureSlashCtx() {
  if (slashCtx) {
    return slashCtx;
  }
  try {
    const ctx = wx.createInnerAudioContext();
    ctx.src = "/assets/sound/dao.wav";
    ctx.volume = 1;
    ctx.obeyMuteSwitch = false; // 静音模式下仍可播放
    ctx.onError((err) => {
      // 音频缺失或播放失败时打印日志,不影响业务流程
      console.warn("[sound] slash 音效播放失败,请确认 /assets/sound/dao.wav 存在", err);
    });
    slashCtx = ctx;
  } catch (error) {
    console.warn("[sound] 创建 InnerAudioContext 失败", error);
    slashCtx = null;
  }
  return slashCtx;
}

/**
 * 播放"刀斩"完成音效
 */
function playSlash() {
  const ctx = ensureSlashCtx();
  if (ctx) {
    try {
      ctx.stop();
      ctx.seek(0);
    } catch (e) {
      // ignore
    }
    ctx.play();
  }
}

/**
 * 页面卸载时可调用,释放资源
 */
function disposeSlash() {
  if (slashCtx) {
    try {
      slashCtx.destroy();
    } catch (e) {
      // ignore
    }
    slashCtx = null;
  }
}

module.exports = {
  playSlash,
  disposeSlash
};