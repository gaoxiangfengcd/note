let activeField = "";
let activeCallbacks = null;
let manager = null;
let managerReady = false;
let stopping = false;
let stopFallbackTimer = null;
let unavailableShown = false;

function showUnavailable(message) {
  if (unavailableShown) {
    return;
  }
  unavailableShown = true;
  wx.showModal({
    title: "语音暂不可用",
    content: message || "微信同声传译插件暂不可用，请确认小程序后台已添加并授权 WechatSI 插件。",
    showCancel: false,
    complete() {
      unavailableShown = false;
    }
  });
}

function getRecognizedText(result) {
  if (!result) {
    return "";
  }
  if (typeof result === "string") {
    return result;
  }
  return result.result || result.text || result.transcript || result.value || "";
}

function emitResult(result, interim) {
  const text = getRecognizedText(result);
  if (text && activeCallbacks && activeCallbacks.onResult) {
    activeCallbacks.onResult(activeField, text, interim);
  }
}

function clearActive() {
  activeField = "";
  activeCallbacks = null;
  stopping = false;
  clearTimeout(stopFallbackTimer);
  stopFallbackTimer = null;
}

function finishActive(result) {
  clearTimeout(stopFallbackTimer);
  emitResult(result, false);
  if (activeCallbacks && activeCallbacks.onStop) {
    activeCallbacks.onStop(activeField);
  }
  clearActive();
}

function resetActive(error) {
  clearTimeout(stopFallbackTimer);
  if (activeCallbacks && activeCallbacks.onError) {
    activeCallbacks.onError(activeField, error);
  }
  clearActive();
}

function getManager() {
  if (manager) {
    return manager;
  }

  let plugin = null;
  try {
    plugin = requirePlugin("WechatSI");
  } catch (error) {
    showUnavailable("微信同声传译插件未加载成功，请确认 app.json 已声明插件，并且小程序后台已添加该插件。");
    return null;
  }

  if (!plugin || typeof plugin.getRecordRecognitionManager !== "function") {
    showUnavailable("微信同声传译插件版本不支持语音识别，请在小程序后台确认插件版本。 ");
    return null;
  }

  manager = plugin.getRecordRecognitionManager();
  if (!managerReady) {
    managerReady = true;
    manager.onStart = function () {
      if (activeCallbacks && activeCallbacks.onStart) {
        activeCallbacks.onStart(activeField);
      }
    };
    manager.onRecognize = function (result) {
      emitResult(result, true);
    };
    manager.onStop = function (result) {
      finishActive(result);
    };
    manager.onError = function (error) {
      resetActive(error);
    };
  }

  return manager;
}

function startWechatSIRecognition() {
  const recorder = getManager();
  if (!recorder) {
    resetActive({ errMsg: "WechatSI unavailable" });
    return;
  }

  try {
    recorder.start({
      lang: "zh_CN",
      duration: 60000
    });
  } catch (error) {
    resetActive(error);
  }
}

function start({ field, onStart, onResult, onStop, onError }) {
  clearTimeout(stopFallbackTimer);
  stopping = false;
  activeField = field;
  activeCallbacks = { onStart, onResult, onStop, onError };

  wx.authorize({
    scope: "scope.record",
    success() {
      startWechatSIRecognition();
    },
    fail() {
      wx.showModal({
        title: "需要录音权限",
        content: "开启录音权限后，可以把口述内容转成文字。",
        confirmText: "去设置",
        success(result) {
          if (result.confirm) {
            wx.openSetting();
          }
        }
      });
      resetActive({ errMsg: "record permission denied" });
    }
  });
}

function stop() {
  if (!activeCallbacks || stopping) {
    return;
  }
  stopping = true;

  const recorder = getManager();
  if (!recorder || typeof recorder.stop !== "function") {
    finishActive();
    return;
  }

  try {
    recorder.stop();
    stopFallbackTimer = setTimeout(() => {
      finishActive();
    }, 1400);
  } catch (error) {
    resetActive(error);
  }
}

module.exports = {
  start,
  stop
};
