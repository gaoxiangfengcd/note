const auth = require("../../utils/auth");
const store = require("../../utils/store");
const sound = require("../../utils/sound");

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

const DRAG_STEP_PX = 96;
const DRAG_THRESHOLD_PX = 56;

Page({
  data: {
    patientId: "",
    patient: {
      todos: []
    },
    priorities: PRIORITIES,
    priorityDraft: "normal",
    todoDraft: "",
    dueTimeDraft: "",
    editingTodoId: "",
    editDraft: "",
    editDueTimeDraft: "",
    editPriorityDraft: "normal",
    draggingId: ""
  },

  onLoad(options) {
    if (!auth.ensureLoggedIn()) {
      return;
    }
    this.setData({ patientId: options.id });
    this.refresh().catch((error) => {
      wx.showToast({ title: "数据库连接失败", icon: "none" });
      console.error("刷新患者详情失败", error);
    });
  },

  async refresh() {
    const patient = await store.getPatient(this.data.patientId);
    if (!patient) {
      wx.navigateBack();
      return;
    }

    const todos = patient.todos.map((todo, index) => ({
      ...todo,
      index,
      priorityText: PRIORITY_TEXT[todo.priority] || "普通"
    }));

    this.setData({
      patient: {
        ...patient,
        todos
      }
    });
  },

  onTodoInput(event) {
    this.setData({ todoDraft: event.detail.value });
  },

  onDueTimeInput(event) {
    this.setData({ dueTimeDraft: event.detail.value });
  },

  selectPriority(event) {
    this.setData({
      priorityDraft: event.currentTarget.dataset.value
    });
  },

  noop() {},

  async addTodo() {
    const title = this.data.todoDraft.trim();
    if (!title) {
      wx.showToast({
        title: "先写一条待办",
        icon: "none"
      });
      return;
    }

    await store.addTodo(this.data.patientId, title, this.data.priorityDraft, this.data.dueTimeDraft.trim());
    this.setData({
      todoDraft: "",
      dueTimeDraft: "",
      priorityDraft: "normal"
    });
    this.refresh();
  },

  startEditTodo(event) {
    const todoId = event.currentTarget.dataset.id;
    const todo = this.data.patient.todos.find((item) => item.id === todoId);
    if (!todo) {
      return;
    }

    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }

    this.setData({
      editingTodoId: todo.id,
      editDraft: todo.title,
      editDueTimeDraft: todo.dueTime || "",
      editPriorityDraft: todo.priority
    });
  },

  onEditInput(event) {
    this.setData({ editDraft: event.detail.value });
  },

  onEditDueTimeInput(event) {
    this.setData({ editDueTimeDraft: event.detail.value });
  },

  selectEditPriority(event) {
    this.setData({
      editPriorityDraft: event.currentTarget.dataset.value
    });
  },

  cancelEditTodo() {
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
    this.setData({
      editingTodoId: "",
      editDraft: "",
      editDueTimeDraft: "",
      editPriorityDraft: "normal"
    });
  },

  async saveEditTodo() {
    const title = this.data.editDraft.trim();
    if (!title) {
      wx.showToast({
        title: "待办内容不能为空",
        icon: "none"
      });
      return;
    }

    await store.updateTodo(this.data.patientId, this.data.editingTodoId, {
      title,
      dueTime: this.data.editDueTimeDraft.trim(),
      priority: this.data.editPriorityDraft
    });
    this.cancelEditTodo();
    this.refresh();
  },

  dragStart(event) {
    const index = Number(event.currentTarget.dataset.index);
    const todo = this.data.patient.todos[index];
    if (!todo) {
      return;
    }

    this.dragStartY = event.touches && event.touches[0] ? event.touches[0].clientY : 0;
    this.dragFromIndex = index;
    this.setData({ draggingId: todo.id });
  },

  async dragMove(event) {
    if (this.dragFromIndex === undefined || this.dragFromIndex < 0) {
      return;
    }

    const currentY = event.touches && event.touches[0] ? event.touches[0].clientY : this.dragStartY;
    const deltaY = currentY - this.dragStartY;
    if (Math.abs(deltaY) < DRAG_THRESHOLD_PX) {
      return;
    }

    const direction = deltaY > 0 ? 1 : -1;
    const maxIndex = this.data.patient.todos.length - 1;
    const toIndex = Math.max(0, Math.min(maxIndex, this.dragFromIndex + direction));
    if (toIndex === this.dragFromIndex) {
      return;
    }

    await store.reorderTodos(this.data.patientId, this.dragFromIndex, toIndex);
    this.dragFromIndex = toIndex;
    this.dragStartY += direction * DRAG_STEP_PX;
    this.refresh();
  },

  dragEnd() {
    this.dragStartY = 0;
    this.dragFromIndex = -1;
    this.setData({ draggingId: "" });
  },

  async toggleDone(event) {
    const todoId = event.currentTarget.dataset.id;
    const todo = this.data.patient.todos.find((item) => item.id === todoId);
    if (!todo) {
      return;
    }

    const nextDone = !todo.done;
    if (nextDone) {
      sound.playSlash();
    }

    // 乐观更新:先本地翻转 done,再异步同步后端
    const nextTodos = this.data.patient.todos.map((item) =>
      item.id === todoId ? { ...item, done: nextDone } : item
    );
    this.setData({
      "patient.todos": nextTodos
    });

    try {
      await store.updateTodo(this.data.patientId, todoId, { done: nextDone });
      this.refresh();
    } catch (error) {
      const rollback = this.data.patient.todos.map((item) =>
        item.id === todoId ? { ...item, done: todo.done } : item
      );
      this.setData({ "patient.todos": rollback });
      wx.showToast({ title: "更新失败,请重试", icon: "none" });
      console.error("toggleDone 失败", error);
    }
  }
});
