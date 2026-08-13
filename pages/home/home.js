const share = require("../../utils/share");
const auth = require("../../utils/auth");
const store = require("../../utils/store");
const speech = require("../../utils/speech");
const sound = require("../../utils/sound");

const VOICE_TODO_FLAG = "clinical_open_voice_todo";
const VOICE_TODO_STOP_FLAG = "clinical_stop_voice_todo";

const PRIORITIES = [
  { value: "normal", label: "普通" },
  { value: "high", label: "重要" },
  { value: "urgent", label: "紧急" }
];

const PRIORITY_TEXT = {
  normal: "普通",
  high: "重要",
  urgent: "紧急"
};

const CHINESE_DIGIT_MAP = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9
};

function padDatePart(value) {
  return String(value).padStart(2, "0");
}

function formatDateValue(date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function parseChineseNumber(text) {
  const raw = String(text || "").trim();
  if (!raw) {
    return "";
  }
  if (raw === "十") {
    return "10";
  }
  const tenIndex = raw.indexOf("十");
  if (tenIndex >= 0) {
    const left = raw.slice(0, tenIndex);
    const right = raw.slice(tenIndex + 1);
    const tens = left ? CHINESE_DIGIT_MAP[left] || 0 : 1;
    const ones = right ? CHINESE_DIGIT_MAP[right] || 0 : 0;
    return String(tens * 10 + ones);
  }
  const digits = raw
    .split("")
    .map((char) => CHINESE_DIGIT_MAP[char])
    .filter((value) => value !== undefined);
  return digits.length ? digits.join("") : "";
}

function addDaysToDate(baseDate, offset) {
  const date = new Date(baseDate);
  date.setDate(baseDate.getDate() + offset);
  return date;
}

function resolveWeekdayDate(targetDay, forceNextWeek = false) {
  const now = new Date();
  const currentDay = now.getDay();
  let diff = targetDay - currentDay;
  if (forceNextWeek) {
    diff += diff <= 0 ? 7 : 7;
  } else if (diff < 0) {
    diff += 7;
  }
  return formatDateValue(addDaysToDate(now, diff));
}

function parseDayNumber(value) {
  const text = String(value || "").trim();
  if (/^\d+$/.test(text)) {
    return Number(text);
  }
  const parsed = parseChineseNumber(text);
  return parsed ? Number(parsed) : 0;
}

function parseVoiceDate(text) {
  const raw = String(text || "");
  const now = new Date();
  const relativeMap = [
    { pattern: /(今天|今日|今晚|今早|今晨|上午|中午|下午)/, offset: 0 },
    { pattern: /(明天|明日|明早|明晨|明晚)/, offset: 1 },
    { pattern: /大后天/, offset: 3 },
    { pattern: /后天/, offset: 2 },
    { pattern: /(昨天|昨日)/, offset: -1 }
  ];
  for (const item of relativeMap) {
    if (item.pattern.test(raw)) {
      return formatDateValue(addDaysToDate(now, item.offset));
    }
  }

  const daysLaterMatch = raw.match(/([0-9一二两三四五六七八九十]{1,3})\s*天后/);
  if (daysLaterMatch) {
    const offset = parseDayNumber(daysLaterMatch[1]);
    if (offset > 0) {
      return formatDateValue(addDaysToDate(now, offset));
    }
  }

  const fullDateMatch = raw.match(/(20\d{2})\s*[年\/-]\s*(\d{1,2})\s*[月\/-]\s*(\d{1,2})\s*(?:日|号)?/);
  if (fullDateMatch) {
    return `${fullDateMatch[1]}-${padDatePart(fullDateMatch[2])}-${padDatePart(fullDateMatch[3])}`;
  }

  const monthDayMatch = raw.match(/(\d{1,2})\s*[月\/-]\s*(\d{1,2})\s*(?:日|号)?/);
  if (monthDayMatch) {
    const month = Number(monthDayMatch[1]);
    const day = Number(monthDayMatch[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(now.getFullYear(), month - 1, day);
      if (date.getTime() < getDayStart(now.getTime())) {
        date.setFullYear(now.getFullYear() + 1);
      }
      return formatDateValue(date);
    }
  }

  const dayOnlyMatch = raw.match(/(?:^|[，,。；;、\s床])([0-9一二两三四五六七八九十]{1,3})\s*(?:日|号)(?!床|病人|楼|室|房)/);
  if (dayOnlyMatch) {
    const day = parseDayNumber(dayOnlyMatch[1]);
    if (day >= 1 && day <= 31) {
      let date = new Date(now.getFullYear(), now.getMonth(), day);
      if (date.getTime() < getDayStart(now.getTime())) {
        date = new Date(now.getFullYear(), now.getMonth() + 1, day);
      }
      return formatDateValue(date);
    }
  }

  const weekdayMap = {
    日: 0,
    天: 0,
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6
  };
  const weekdayMatch = raw.match(/(下周|下星期|下礼拜|本周|这周|本星期|这星期|本礼拜|这礼拜|周|星期|礼拜)\s*([日天一二三四五六])/);
  if (weekdayMatch) {
    return resolveWeekdayDate(weekdayMap[weekdayMatch[2]], /^(下周|下星期|下礼拜)$/.test(weekdayMatch[1]));
  }

  return "";
}

function normalizeBedNo(value) {
  return String(value || "").trim().replace(/[－—_]/g, "-");
}

function parseVoiceBedNo(text) {
  const raw = String(text || "").trim();

  const leadingBedMatch = raw.match(/^(?:第\s*)?(\d{1,3}|[一二两三四五六七八九十]{1,4})\s*(?:床|号床|床位|床病人|号病人|常床|常|长)(?!\s*(?:点|时|:|：))/);
  if (leadingBedMatch) {
    return /^\d+$/.test(leadingBedMatch[1]) ? normalizeBedNo(leadingBedMatch[1]) : parseChineseNumber(leadingBedMatch[1]);
  }

  if (/^起床/.test(raw)) {
    return "7";
  }
  if (/^四川/.test(raw)) {
    return "4";
  }
  const explicitNoBedMatch = raw.match(/(?:第\s*)?(\d{1,3}|[一二两三四五六七八九十]{1,4})\s*号床/);
  if (explicitNoBedMatch) {
    return /^\d+$/.test(explicitNoBedMatch[1]) ? normalizeBedNo(explicitNoBedMatch[1]) : parseChineseNumber(explicitNoBedMatch[1]);
  }

  const timePoint = "(?:[0-9一二两三四五六七八九十]{1,2})\\s*(?:点|时|:|：)";
  const actionAfterBed = "(?=\\s*(?:做|查|复查|测|输|打|开|吃|换|抽|采|送|拍|出院|检查|化验|心电图|B超|CT|核磁|彩超|起床|吃饭|输液|加压药|开药|打针|检测))";
  const numericPatterns = [
    /(?:第\s*)?(\d{1,3}(?:[-－—_]\d{1,2})?)\s*(?:床|号床|床位|床病人|号病人|常床|常)/,
    /(?:床号|床位|病床|床|常)\s*(\d{1,3}(?:[-－—_]\d{1,2})?)/,
    /(?:第\s*)?(\d{1,3}(?:[-－—_]\d{1,2})?)\s*号(?!楼|室|房|月|日)/,
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?(\\d{1,3})\\s*[×xX*]\\s*" + timePoint),
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?(\\d{1,3})\\s*(?=" + timePoint + ")"),
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?(\\d{1,3})\\s*" + actionAfterBed)
  ];
  for (const pattern of numericPatterns) {
    const match = raw.match(pattern);
    if (match) {
      return normalizeBedNo(match[1]);
    }
  }

  const chinesePatterns = [
    /(?:第\s*)?([一二两三四五六七八九十]{1,4})\s*(?:床|号床|床位|床病人|号病人|常床|常)/,
    /(?:床号|床位|病床|床|常)\s*([一二两三四五六七八九十]{1,4})/,
    /(?:第\s*)?([一二两三四五六七八九十]{1,4})\s*号(?!楼|室|房)/,
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?([一二两三四五六七八九十]{1,4})\\s*[×xX*]\\s*" + timePoint),
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?([一二两三四五六七八九十]{1,4})\\s*(?=" + timePoint + ")"),
    new RegExp("(?:^|[，,。；;、\\s])(?:第\\s*)?([一二两三四五六七八九十]{1,4})\\s*" + actionAfterBed)
  ];
  for (const pattern of chinesePatterns) {
    const match = raw.match(pattern);
    if (match) {
      return parseChineseNumber(match[1]);
    }
  }

  return "";
}
function normalizeVoiceTodoTitle(rawText) {
  const title = String(rawText || "").trim().replace(/[A-Z]+/g, (value) => value.toLowerCase());
  if (/^起床/.test(title)) {
    return title.replace(/^起床/, "7床");
  }
  if (/^四川/.test(title)) {
    return title.replace(/^四川/, "4床");
  }
  return title;
}

function parseVoiceTodoText(rawText) {
  const title = normalizeVoiceTodoTitle(rawText);
  return {
    title,
    bedNo: parseVoiceBedNo(title),
    dueDate: parseVoiceDate(title) || formatDateValue(new Date())
  };
}

function getBedSortValue(bedNo) {
  const text = String(bedNo || "").trim();
  const match = text.match(/\d+/);
  return {
    number: match ? Number(match[0]) : Number.MAX_SAFE_INTEGER,
    text
  };
}

function compareBed(left, right) {
  const leftBed = getBedSortValue(left.bedNo);
  const rightBed = getBedSortValue(right.bedNo);
  if (leftBed.number !== rightBed.number) {
    return leftBed.number - rightBed.number;
  }
  return leftBed.text.localeCompare(rightBed.text, "zh-Hans-CN");
}

function sortPatientsByBedNo(patients) {
  return [...patients].sort(compareBed);
}

function buildTodoItems(todos, filter) {
  const items = [];
  const dateFilters = new Set(["past", "today", "future"]);
  todos.forEach((todo) => {
    if (filter === "urgent" && todo.priority !== "urgent") {
      return;
    }
    if (dateFilters.has(filter)) {
      const bucket = resolveTodoBucket(todo);
      if (bucket.key !== filter) {
        return;
      }
    }
    const bedNo = todo.bedNo || "";
    const patientName = todo.patientName || "";
    items.push({
      ...todo,
      idText: String(todo.id),
      patientId: todo.patientId || "",
      bedNo,
      patientName,
      bedText: bedNo || patientName ? `${bedNo ? `床 ${bedNo}` : "未分床"}${patientName ? ` · ${patientName}` : ""}` : "",
      priority: todo.priority || "normal",
      priorityText: PRIORITY_TEXT[todo.priority] || "普通"
    });
  });

  return items.sort((left, right) => {
    const bedDiff = compareBed(left, right);
    if (bedDiff !== 0) {
      return bedDiff;
    }
    if (left.done !== right.done) {
      return left.done ? 1 : -1;
    }
    const priorityOrder = { urgent: 0, high: 1, normal: 2 };
    const priorityDiff = priorityOrder[left.priority] - priorityOrder[right.priority];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    return Number(right.createdAt || 0) - Number(left.createdAt || 0);
  });
}

function getDayStart(timestamp) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

// 从 todo.dueTime 字符串（形如 "YYYY-MM-DD HH:mm" / "YYYY-MM-DD" / "HH:mm"）中拆出日期与时间
function splitDueString(raw) {
  const text = String(raw || "").trim();
  if (!text) {
    return { date: "", time: "" };
  }
  const dateMatch = text.match(/(\d{4}-\d{2}-\d{2})/);
  const timeMatch = text.match(/(\d{1,2}:\d{2})/);
  return {
    date: dateMatch ? dateMatch[1] : "",
    time: timeMatch ? timeMatch[1] : ""
  };
}

// 依据待办的到期日期把它们分组：历史 / 今天 / 未来
function resolveTodoBucket(todo) {
  const { date } = splitDueString(todo.dueDate || todo.dueTime);
  let dueDayStart = null;
  if (date) {
    const [y, m, d] = date.split("-").map(Number);
    dueDayStart = new Date(y, m - 1, d).getTime();
  }

  const todayStart = getDayStart(Date.now());
  if (dueDayStart === null) {
    return { key: "today", label: "今天", order: 0 };
  }
  if (dueDayStart < todayStart) {
    return { key: "past", label: "历史", order: 1 };
  }
  if (dueDayStart === todayStart) {
    return { key: "today", label: "今天", order: 0 };
  }
  return { key: "future", label: "未来", order: 2 };
}

// 把排序后的待办按到期日期归入分组，供时间轴样式渲染
function buildTodoGroups(items, collapsedBedMap = {}) {
  const map = {};
  items.forEach((item) => {
    const bucket = resolveTodoBucket(item);
    if (!map[bucket.key]) {
      map[bucket.key] = {
        key: bucket.key,
        label: bucket.label,
        order: bucket.order,
        items: []
      };
    }
    map[bucket.key].items.push(item);
  });

  return Object.keys(map)
    .map((key) => {
      const group = map[key];
      const bedCounts = {};
      group.items.forEach((item) => {
        const bedNo = String(item.bedNo || "").trim();
        if (bedNo) {
          bedCounts[bedNo] = (bedCounts[bedNo] || 0) + 1;
        }
      });
      let previousBedNo = "";
      const displayItems = group.items.map((item, index) => {
        const bedNo = String(item.bedNo || "").trim();
        const repeatedBed = Boolean(bedNo && bedNo === previousBedNo);
        const nextBedNo = String((group.items[index + 1] || {}).bedNo || "").trim();
        const bedGroupKey = bedNo ? group.key + "__" + bedNo : "";
        const collapsed = Boolean(bedGroupKey && collapsedBedMap[bedGroupKey]);
        previousBedNo = bedNo;
        return {
          ...item,
          showBed: Boolean(bedNo && !repeatedBed),
          bedChild: Boolean(repeatedBed),
          bedGroupLast: Boolean(bedNo && (collapsed || nextBedNo !== bedNo)),
          bedGroupKey,
          bedGroupCount: bedNo ? bedCounts[bedNo] || 0 : 0,
          canToggleBed: Boolean(bedNo && !repeatedBed && bedCounts[bedNo] > 1),
          collapsed,
          hiddenByBedCollapse: Boolean(repeatedBed && collapsed)
        };
      });
      return {
        ...group,
        items: displayItems,
        count: displayItems.length
      };
    })
    .sort((left, right) => left.order - right.order);
}

Page({
  data: {
    patients: [],
    allTodos: [],
    todoItems: [],
    todoGroups: [],
    patientOptions: [],
    activeFilter: "open",
    stats: {
      patientCount: 0,
      openCount: 0,
      urgentCount: 0,
      dischargedCount: 0,
      todayCount: 0,
      pastCount: 0,
      futureCount: 0
    },
    priorities: PRIORITIES,
    addingPatient: false,
    todoSheetVisible: false,
    editingPatientId: "",
    editingTodoId: "",
    editingTodoPatientId: "",
    voiceListening: false,
    voiceRecognizedText: "",
    voiceStatusText: "按住说话",
    highlightedTodoId: "",
    collapsedBedMap: {},
    draft: {
      bedNo: "",
      name: "",
      diagnosis: ""
    },
    todoDraft: {
      patientId: "",
      bedNo: "",
      title: "",
      dueDate: "",
      dueDateText: "日期，可选",
      dueTime: "",
      dueTimeText: "时间，可选",
      priority: "normal"
    },
    // ===== 自定义日期选择弹层 =====
    datePickerVisible: false,
    datePickerYears: [],
    datePickerMonths: [],
    datePickerDays: [],
    datePickerIndex: [0, 0, 0],
    // ===== 自定义时间选择弹层 =====
    timePickerVisible: false,
    timePickerHours: [],
    timePickerMinutes: [],
    timePickerIndex: [0, 0]
  },

  onShow() {
    share.showShareMenu();
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0, hidden: false });
    }
    if (!auth.isLoggedIn()) {
      this.setData({
        patients: [],
        allTodos: [],
        todoItems: [],
        todoGroups: [],
        patientOptions: [],
        stats: { patientCount: 0, openCount: 0, urgentCount: 0, dischargedCount: 0, todayCount: 0, pastCount: 0, futureCount: 0 }
      });
      return;
    }
    this.refresh().then(() => {
      if (wx.getStorageSync(VOICE_TODO_FLAG)) {
        wx.removeStorageSync(VOICE_TODO_FLAG);
        this.startVoiceTodoPress();
        if (wx.getStorageSync(VOICE_TODO_STOP_FLAG)) {
          wx.removeStorageSync(VOICE_TODO_STOP_FLAG);
          setTimeout(() => this.stopVoiceTodoPress(), 300);
        }
      }
    }).catch((error) => {
      wx.showToast({ title: "数据库连接失败", icon: "none" });
      console.error("刷新待办失败", error);
    });
  },

  async refresh() {
    const [sourcePatients, sourceTodos] = await Promise.all([store.getPatients(), store.getTodos()]);
    const allPatients = sourcePatients.map((patient) => {
      const openTodos = patient.todos.filter((todo) => !todo.done);
      return {
        ...patient,
        status: patient.status || "in_hospital",
        openCount: openTodos.length,
        normalOpenCount: openTodos.filter((todo) => !todo.priority || todo.priority === "normal").length,
        importantOpenCount: openTodos.filter((todo) => todo.priority === "high").length,
        urgentOpenCount: openTodos.filter((todo) => todo.priority === "urgent").length
      };
    });

    const stats = allPatients.reduce(
      (result, patient) => {
        const isDischarged = patient.status === "discharged";
        if (isDischarged) {
          result.dischargedCount += 1;
          return result;
        }

        result.patientCount += 1;
        return result;
      },
      { patientCount: 0, openCount: 0, urgentCount: 0, dischargedCount: 0 }
    );
    stats.openCount = sourceTodos.filter((todo) => !todo.done).length;
    stats.urgentCount = sourceTodos.filter((todo) => !todo.done && todo.priority === "urgent").length;

    // 按到期分组统计(仅未完成待办),用于顶部 3 色玻璃卡片
    const openTodos = sourceTodos.filter((todo) => !todo.done);
    const bucketCounts = { past: 0, today: 0, future: 0 };
    openTodos.forEach((todo) => {
      const bucket = resolveTodoBucket(todo);
      bucketCounts[bucket.key] = (bucketCounts[bucket.key] || 0) + 1;
    });
    stats.pastCount = bucketCounts.past;
    stats.todayCount = bucketCounts.today;
    stats.futureCount = bucketCounts.future;

    const patientOptions = sortPatientsByBedNo(allPatients.filter((patient) => patient.status !== "discharged"));
    const todoItems = buildTodoItems(sourceTodos, this.data.activeFilter);
    this.setData({
      patients: allPatients,
      allTodos: sourceTodos,
      patientOptions,
      todoItems,
      todoGroups: buildTodoGroups(todoItems, this.data.collapsedBedMap),
      stats
    });
  },

  selectFilter(event) {
    const tapped = event.currentTarget.dataset.filter;
    // 再次点击当前已激活的日期卡片 → 取消筛选,恢复到默认 "open"(显示全部)
    const nextFilter = this.data.activeFilter === tapped ? "open" : tapped;
    const todoItems = buildTodoItems(this.data.allTodos, nextFilter);
    this.setData({
      activeFilter: nextFilter,
      todoItems,
      todoGroups: buildTodoGroups(todoItems, this.data.collapsedBedMap)
    });
  },

  toggleBedTodos(event) {
    const bedKey = event.currentTarget.dataset.bedKey;
    if (!bedKey) {
      return;
    }
    const collapsedBedMap = {
      ...this.data.collapsedBedMap,
      [bedKey]: !this.data.collapsedBedMap[bedKey]
    };
    this.setData({
      collapsedBedMap,
      todoGroups: buildTodoGroups(this.data.todoItems, collapsedBedMap)
    });
  },

  openPatient(event) {
    if (!auth.ensureLoggedIn()) return;
    wx.navigateTo({
      url: `/pages/patient/patient?id=${event.currentTarget.dataset.id}`
    });
  },

  openTodoSheet(todo) {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }

    const parsed = todo ? splitDueString(todo.dueDate || todo.dueTime) : { date: "", time: "" };
    this.setData({
      todoSheetVisible: true,
      editingTodoId: todo ? todo.id : "",
      editingTodoPatientId: todo ? todo.patientId : "",
      todoDraft: {
        patientId: todo ? todo.patientId : "",
        bedNo: todo ? todo.bedNo : "",
        title: todo ? todo.title : "",
        dueDate: parsed.date,
        dueDateText: parsed.date || "日期，可选",
        dueTime: parsed.time,
        dueTimeText: parsed.time || "时间，可选",
        priority: todo ? todo.priority || "normal" : "normal"
      }
    });
  },

  showAddTodo() {
    this.openTodoSheet();
  },

  startEditTodo(event) {
    const todoId = event.currentTarget.dataset.id;
    const todo = this.data.todoItems.find((item) => item.id === todoId);
    if (todo) {
      this.openTodoSheet(todo);
    }
  },

  hideTodoSheet() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
    this.setData({
      todoSheetVisible: false,
      editingTodoId: "",
      editingTodoPatientId: "",
      todoDraft: {
        patientId: "",
        bedNo: "",
        title: "",
        dueDate: "",
        dueDateText: "日期，可选",
        dueTime: "",
        dueTimeText: "时间，可选",
        priority: "normal"
      }
    });
  },

  onTodoDraftInput(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      [`todoDraft.${key}`]: event.detail.value
    });
  },

  onTodoDateChange(event) {
    // 微信 picker(mode=date) 点击确定后 e.detail.value 为 "YYYY-MM-DD" 字符串
    const detail = event && event.detail ? event.detail : {};
    const value = typeof detail.value === "string" ? detail.value : (detail.value || "");
    console.log("[home] onTodoDateChange", detail, "->", value);
    this.setData({
      "todoDraft.dueDate": value,
      "todoDraft.dueDateText": value || "日期，可选"
    });
  },

  clearTodoDate() {
    this.setData({
      "todoDraft.dueDate": "",
      "todoDraft.dueDateText": "日期，可选"
    });
  },

  onTodoTimeChange(event) {
    const value = event.detail && event.detail.value ? event.detail.value : "";
    if (!value) {
      return;
    }
    this.setData({
      "todoDraft.dueTime": value,
      "todoDraft.dueTimeText": value
    });
  },

  clearTodoTime() {
    this.setData({
      "todoDraft.dueTime": "",
      "todoDraft.dueTimeText": "时间，可选"
    });
  },

  // ===== 自定义日期选择弹层 =====
  openDatePicker() {
    const now = new Date();
    const curYear = now.getFullYear();
    const years = [];
    for (let y = curYear - 2; y <= curYear + 10; y += 1) {
      years.push(String(y));
    }
    const months = [];
    for (let m = 1; m <= 12; m += 1) {
      months.push(m < 10 ? `0${m}` : String(m));
    }

    let selYear = curYear;
    let selMonth = now.getMonth() + 1;
    let selDay = now.getDate();
    const cur = String(this.data.todoDraft.dueDate || "");
    const match = cur.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      selYear = Number(match[1]);
      selMonth = Number(match[2]);
      selDay = Number(match[3]);
    }

    const days = this._buildDays(selYear, selMonth);
    const yIndex = Math.max(0, years.indexOf(String(selYear)));
    const mIndex = Math.max(0, selMonth - 1);
    const dIndex = Math.max(0, Math.min(days.length - 1, selDay - 1));

    this.setData({
      datePickerVisible: true,
      datePickerYears: years,
      datePickerMonths: months,
      datePickerDays: days,
      datePickerIndex: [yIndex, mIndex, dIndex]
    });
  },

  _buildDays(year, month) {
    const dayCount = new Date(year, month, 0).getDate();
    const days = [];
    for (let d = 1; d <= dayCount; d += 1) {
      days.push(d < 10 ? `0${d}` : String(d));
    }
    return days;
  },

  onDatePickerChange(event) {
    const [yIndex, mIndex, dIndexRaw] = event.detail.value;
    const year = Number(this.data.datePickerYears[yIndex]);
    const month = Number(this.data.datePickerMonths[mIndex]);
    const days = this._buildDays(year, month);
    const dIndex = Math.min(dIndexRaw, days.length - 1);
    this.setData({
      datePickerDays: days,
      datePickerIndex: [yIndex, mIndex, dIndex]
    });
  },

  cancelDatePicker() {
    this.setData({ datePickerVisible: false });
  },

  confirmDatePicker() {
    const [yIndex, mIndex, dIndex] = this.data.datePickerIndex;
    const year = this.data.datePickerYears[yIndex];
    const month = this.data.datePickerMonths[mIndex];
    const day = this.data.datePickerDays[dIndex];
    const value = `${year}-${month}-${day}`;
    this.setData({
      datePickerVisible: false,
      "todoDraft.dueDate": value,
      "todoDraft.dueDateText": value
    });
  },

  // ===== 自定义时间选择弹层 =====
  openTimePicker() {
    const hours = [];
    for (let h = 0; h < 24; h += 1) {
      hours.push(h < 10 ? `0${h}` : String(h));
    }
    const minutes = [];
    for (let m = 0; m < 60; m += 1) {
      minutes.push(m < 10 ? `0${m}` : String(m));
    }

    let hIndex = 0;
    let mIndex = 0;
    const cur = String(this.data.todoDraft.dueTime || "");
    const match = cur.match(/^(\d{2}):(\d{2})$/);
    if (match) {
      hIndex = Number(match[1]);
      mIndex = Number(match[2]);
    } else {
      const now = new Date();
      hIndex = now.getHours();
      mIndex = now.getMinutes();
    }

    this.setData({
      timePickerVisible: true,
      timePickerHours: hours,
      timePickerMinutes: minutes,
      timePickerIndex: [hIndex, mIndex]
    });
  },

  onTimePickerChange(event) {
    this.setData({ timePickerIndex: event.detail.value });
  },

  cancelTimePicker() {
    this.setData({ timePickerVisible: false });
  },

  confirmTimePicker() {
    const [hIndex, mIndex] = this.data.timePickerIndex;
    const hour = this.data.timePickerHours[hIndex];
    const minute = this.data.timePickerMinutes[mIndex];
    const value = `${hour}:${minute}`;
    this.setData({
      timePickerVisible: false,
      "todoDraft.dueTime": value,
      "todoDraft.dueTimeText": value
    });
  },

  clearTodoDateTime() {
    this.setData({
      "todoDraft.dueDate": "",
      "todoDraft.dueDateText": "日期，可选",
      "todoDraft.dueTime": "",
      "todoDraft.dueTimeText": "时间，可选"
    });
  },

  selectTodoPriority(event) {
    this.setData({
      "todoDraft.priority": event.currentTarget.dataset.value
    });
  },

  async saveTodo() {
    if (!auth.ensureLoggedIn()) return;
    const draft = this.data.todoDraft;
    const title = draft.title.trim();
    const bedNo = draft.bedNo.trim();
    const patient = bedNo ? this.data.patientOptions.find((item) => String(item.bedNo).trim() === bedNo) : null;
    if (!title) {
      wx.showToast({
        title: "待办内容必填",
        icon: "none"
      });
      return;
    }

    wx.showLoading({ title: this.data.editingTodoId ? "保存中" : "添加中" });
    try {
      const dueDate = draft.dueDate.trim() || formatDateValue(new Date());
      const dueTime = draft.dueTime.trim();
      const merged = [dueDate, dueTime].filter(Boolean).join(" ");
      let freshTodoId = "";
      if (this.data.editingTodoId) {
        await store.updateTodoItem(this.data.editingTodoId, {
          patientId: patient ? patient.id : "",
          bedNo,
          title,
          dueDate,
          dueTime: merged,
          priority: draft.priority
        });
      } else {
        const beforeTodoIds = new Set((this.data.allTodos || []).map((item) => String(item.id)));
        const latestTodos = await store.addTodoItem({
          patientId: patient ? patient.id : "",
          bedNo,
          title,
          priority: draft.priority,
          dueDate,
          dueTime: merged
        });
        const freshTodo = (latestTodos || []).find((item) => !beforeTodoIds.has(String(item.id)));
        freshTodoId = freshTodo ? freshTodo.id : "";
      }
      this.hideTodoSheet();
      await this.refresh();
      if (freshTodoId) {
        this.playFreshTodoAnimation(freshTodoId);
      } else if (!this.data.editingTodoId) {
        const fallback = (this.data.allTodos || [])[0];
        this.playFreshTodoAnimation(fallback && fallback.id);
      }
    } catch (error) {
      wx.showToast({
        title: "本地服务未启动",
        icon: "none"
      });
      console.error("保存待办失败", error);
    } finally {
      wx.hideLoading();
    }
  },

  async toggleDone(event) {
    const todoId = event.currentTarget.dataset.id;
    const todo = this.data.todoItems.find((item) => item.id === todoId);
    if (!todo) {
      return;
    }

    const nextDone = !todo.done;
    // 从"未完成" -> "完成" 时播放刀斩音效
    if (nextDone) {
      sound.playSlash();
    }

    // 乐观更新:立即在本地把 done 改掉,避免等待网络导致的"没划掉"感
    const optimisticTodos = (this.data.allTodos || []).map((item) =>
      item.id === todoId ? { ...item, done: nextDone } : item
    );
    const optimisticItems = this.data.todoItems.map((item) =>
      item.id === todoId ? { ...item, done: nextDone } : item
    );
    this.setData({
      allTodos: optimisticTodos,
      todoItems: optimisticItems,
      todoGroups: buildTodoGroups(optimisticItems, this.data.collapsedBedMap)
    });

    try {
      await store.updateTodoItem(todoId, { done: nextDone });
      // 静默刷新一次以对齐后端数据(计数、排序等)
      this.refresh();
    } catch (error) {
      // 失败回滚
      const rollbackTodos = (this.data.allTodos || []).map((item) =>
        item.id === todoId ? { ...item, done: todo.done } : item
      );
      const rollbackItems = this.data.todoItems.map((item) =>
        item.id === todoId ? { ...item, done: todo.done } : item
      );
      this.setData({
        allTodos: rollbackTodos,
        todoItems: rollbackItems,
        todoGroups: buildTodoGroups(rollbackItems, this.data.collapsedBedMap)
      });
      wx.showToast({ title: "更新失败,请重试", icon: "none" });
      console.error("toggleDone 失败", error);
    }
  },

  deleteTodo(event) {
    if (!auth.ensureLoggedIn()) return;
    const todoId = event.currentTarget.dataset.id;
    const todo = this.data.todoItems.find((item) => item.id === todoId);
    if (!todo) {
      return;
    }

    wx.showModal({
      title: "删除待办",
      content: `确定删除「${todo.title}」吗？`,
      confirmText: "删除",
      confirmColor: "#d95532",
      success: async (result) => {
        if (!result.confirm) {
          return;
        }
        try {
          await store.deleteTodoItem(todoId);
          await this.refresh();
        } catch (error) {
          wx.showToast({
            title: "本地服务未启动",
            icon: "none"
          });
          console.error("删除待办失败", error);
        }
      }
    });
  },

  handleVoiceTouchStart() {
    this.voiceTouchStartAt = Date.now();
    this.voiceTouchStartedRecording = !this.data.voiceListening;
    if (this.voiceTouchStartedRecording) {
      this.startVoiceTodoPress();
    }
  },

  handleVoiceTouchEnd() {
    const duration = Date.now() - (this.voiceTouchStartAt || 0);
    const isTapLike = duration < 420;
    if (isTapLike) {
      return;
    }
    this.stopVoiceTodoPress();
  },

  handleVoiceTouchCancel() {
    this.stopVoiceTodoPress();
  },

  handleVoiceTap() {
    if (this.voiceTouchStartedRecording) {
      this.voiceTouchStartedRecording = false;
      return;
    }
    if (this.data.voiceListening) {
      this.stopVoiceTodoPress();
      return;
    }
    this.startVoiceTodoPress();
  },

  async startVoiceTodoPress() {
    if (!auth.ensureLoggedIn()) return;
    if (this.data.voiceListening) {
      return;
    }
    this.voiceRecognizedText = "";
    this.setData({
      voiceListening: true,
      voiceRecognizedText: "",
      voiceStatusText: "正在听..."
    });
    clearTimeout(this.voiceStopTimer);
    this.voiceStopTimer = setTimeout(() => {
      this.stopVoiceTodoPress();
    }, 12000);
    speech.start({
      field: "homeTodo",
      onStart: () => {
        this.setData({
          voiceListening: true,
          voiceRecognizedText: "",
          voiceStatusText: "正在听..."
        });
        if (typeof this.getTabBar === "function" && this.getTabBar()) {
          this.getTabBar().setData({ recording: true });
        }
        clearTimeout(this.voiceStopTimer);
        this.voiceStopTimer = setTimeout(() => {
          this.stopVoiceTodoPress();
        }, 12000);
      },
      onResult: (_field, text) => {
        this.voiceRecognizedText = text;
        this.setData({
          voiceRecognizedText: text,
          voiceStatusText: "松开后保存"
        });
      },
      onStop: () => {
        clearTimeout(this.voiceStopTimer);
        this.finishVoiceTodo();
      },
      onError: (_field, error) => {
        clearTimeout(this.voiceStopTimer);
        this.setData({
          voiceListening: false,
          voiceStatusText: "按住说话"
        });
        if (typeof this.getTabBar === "function" && this.getTabBar()) {
          this.getTabBar().setData({ recording: false });
        }
        const errMsg = String((error && error.errMsg) || "");
        if (errMsg.includes("permission") || errMsg.includes("auth") || errMsg.includes("denied")) {
          return;
        }
        if (errMsg.includes("unavailable")) {
          return;
        }
        wx.showToast({
          title: "语音识别失败",
          icon: "none"
        });
      }
    });
  },

  stopVoiceTodoPress() {
    if (!this.data.voiceListening) {
      return;
    }
    this.setData({ voiceStatusText: "识别中..." });
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ recording: false });
    }
    speech.stop();
  },

  async finishVoiceTodo() {
    const recognizedText = String(this.voiceRecognizedText || this.data.voiceRecognizedText || "").trim();
    const parsedTodo = parseVoiceTodoText(recognizedText);
    const title = parsedTodo.title;
    const patient = parsedTodo.bedNo
      ? this.data.patientOptions.find((item) => String(item.bedNo).trim() === parsedTodo.bedNo)
      : null;
    this.setData({
      voiceListening: false,
      voiceStatusText: "按住说话"
    });
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ recording: false });
    }

    if (!title) {
      wx.showToast({
        title: "没有识别到内容",
        icon: "none"
      });
      return;
    }

    try {
      wx.showLoading({ title: "添加中" });
      const beforeTodoIds = new Set((this.data.allTodos || []).map((item) => String(item.id)));
      const latestTodos = await Promise.race([
        store.addTodoItem({
          title,
          priority: "normal",
          dueDate: parsedTodo.dueDate,
          dueTime: parsedTodo.dueDate,
          bedNo: parsedTodo.bedNo,
          patientId: patient ? patient.id : ""
        }),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error("add todo timeout")), 9000);
        })
      ]);
      await this.refresh();
      const freshTodo = (latestTodos || []).find((item) => !beforeTodoIds.has(String(item.id))) ||
        (this.data.allTodos || []).find((item) => !beforeTodoIds.has(String(item.id)));
      this.playFreshTodoAnimation(freshTodo && freshTodo.id);
      wx.showToast({
        title: "已添加待办",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: "本地服务未启动",
        icon: "none"
      });
      console.error("语音添加待办失败", error);
    } finally {
      wx.hideLoading();
      this.voiceTargetPatientId = "";
      this.voiceRecognizedText = "";
    }
  },

  playFreshTodoAnimation(todoId) {
    if (!todoId) {
      return;
    }
    const idText = String(todoId);
    const targetTodo = (this.data.todoItems || []).find((item) => String(item.id) === idText);
    const visible = Boolean(targetTodo);
    if (targetTodo && targetTodo.bedChild && targetTodo.bedGroupKey && this.data.collapsedBedMap[targetTodo.bedGroupKey]) {
      const collapsedBedMap = {
        ...this.data.collapsedBedMap,
        [targetTodo.bedGroupKey]: false
      };
      this.setData({
        collapsedBedMap,
        todoGroups: buildTodoGroups(this.data.todoItems, collapsedBedMap)
      }, () => this.scrollAndPulseFreshTodo(idText));
      return;
    }
    if (!visible) {
      const todoItems = buildTodoItems(this.data.allTodos, "open");
      this.setData({
        activeFilter: "open",
        todoItems,
        todoGroups: buildTodoGroups(todoItems, this.data.collapsedBedMap)
      }, () => this.scrollAndPulseFreshTodo(idText));
      return;
    }
    this.scrollAndPulseFreshTodo(idText);
  },

  scrollAndPulseFreshTodo(idText) {
    clearTimeout(this.freshTodoTimer);
    clearTimeout(this.freshTodoStartTimer);
    this.setData({ highlightedTodoId: "" });
    wx.nextTick(() => {
      const selector = "#todo-" + idText;
      wx.createSelectorQuery()
        .selectViewport()
        .scrollOffset()
        .select(selector)
        .boundingClientRect()
        .exec((result) => {
          const viewport = result && result[0] ? result[0] : { scrollTop: 0 };
          const rect = result && result[1] ? result[1] : null;
          if (rect) {
            const targetTop = Math.max(0, viewport.scrollTop + rect.top - 220);
            wx.pageScrollTo({
              scrollTop: targetTop,
              duration: 260,
              fail: () => {}
            });
          }
          this.freshTodoStartTimer = setTimeout(() => {
            this.setData({ highlightedTodoId: idText });
            this.freshTodoTimer = setTimeout(() => {
              if (this.data.highlightedTodoId === idText) {
                this.setData({ highlightedTodoId: "" });
              }
            }, 1000);
          }, rect ? 300 : 0);
        });
    });
  },

  showAddPatient() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }
    this.setData({
      addingPatient: true,
      editingPatientId: "",
      draft: {
        bedNo: "",
        name: "",
        diagnosis: ""
      }
    });
  },

  startEditPatient(event) {
    const patientId = event.currentTarget.dataset.id;
    const patient = this.data.patients.find((item) => item.id === patientId);
    if (!patient) {
      return;
    }

    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }

    this.setData({
      addingPatient: true,
      editingPatientId: patient.id,
      draft: {
        bedNo: patient.bedNo,
        name: patient.name,
        diagnosis: patient.diagnosis || ""
      }
    });
  },

  hideAddPatient() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
    this.setData({
      addingPatient: false,
      editingPatientId: ""
    });
  },

  noop() {},

  onDraftInput(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      [`draft.${key}`]: event.detail.value
    });
  },

  dischargePatient(event) {
    if (!auth.ensureLoggedIn()) return;
    const patientId = event.currentTarget.dataset.id;
    const patient = this.data.patients.find((item) => item.id === patientId);
    if (!patient) {
      return;
    }

    wx.showModal({
      title: "患者出院",
      content: `确定将床 ${patient.bedNo} ${patient.name} 标记为已出院？`,
      confirmText: "出院",
      confirmColor: "#d95532",
      success: async (result) => {
        if (result.confirm) {
          await store.deletePatient(patientId);
          this.refresh();
        }
      }
    });
  },

  async confirmAddPatient() {
    if (!auth.ensureLoggedIn()) return;
    const draft = this.data.draft;
    if (!draft.bedNo.trim() || !draft.name.trim()) {
      wx.showToast({
        title: "床号和称呼必填",
        icon: "none"
      });
      return;
    }

    wx.showLoading({ title: this.data.editingPatientId ? "保存中" : "添加中" });
    try {
      if (this.data.editingPatientId) {
        const existing = this.data.patients.find((item) => item.id === this.data.editingPatientId);
        await store.upsertPatient({
          ...existing,
          bedNo: draft.bedNo.trim(),
          name: draft.name.trim(),
          diagnosis: draft.diagnosis.trim()
        });
        this.hideAddPatient();
        this.refresh();
        return;
      }

      const patient = await store.addPatient({
        bedNo: draft.bedNo.trim(),
        name: draft.name.trim(),
        diagnosis: draft.diagnosis.trim()
      });

      this.hideAddPatient();
      this.refresh();
      wx.navigateTo({
        url: `/pages/patient/patient?id=${patient.id}`
      });
    } catch (error) {
      wx.showToast({
        title: "本地服务未启动",
        icon: "none"
      });
      console.error("保存床位失败", error);
    } finally {
      wx.hideLoading();
    }
  },

  onShareAppMessage() {
    return share.appMessage();
  },

  onShareTimeline() {
    return share.timeline();
  }
});
