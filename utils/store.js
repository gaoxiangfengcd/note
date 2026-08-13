const auth = require("./auth");
const API_BASE = "https://api.notes.jiandengcun.com/api";

function request({ url, method = "GET", data, skipAuth = false }) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${API_BASE}${url}`,
      method,
      data,
      timeout: 8000,
      header: skipAuth ? {
        "content-type": "application/json"
      } : {
        "content-type": "application/json",
        "x-user-id": auth.getUserId()
      },
      success(response) {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data || {});
          return;
        }
        reject(new Error((response.data && response.data.message) || `请求失败：${response.statusCode}`));
      },
      fail: reject
    });
  });
}

async function loginWithWechatCode({ code, previousUserId = "", phoneCode = "" }) {
  return request({
    url: "/auth/wechat",
    method: "POST",
    data: { code, previousUserId, phoneCode },
    skipAuth: true
  });
}

async function getPatients() {
  const data = await request({ url: "/patients" });
  return data.patients || [];
}

async function getPatient(id) {
  const patients = await getPatients();
  return patients.find((patient) => patient.id === id);
}

async function getTodos() {
  const data = await request({ url: "/todos" });
  return data.todos || [];
}

async function getRandomHandoffMessage() {
  const data = await request({ url: "/handoff-message/random" });
  return data.message || null;
}

async function getUserProfile() {
  const data = await request({ url: "/me" });
  return data.user || null;
}

async function updateUserProfile(profile) {
  const data = await request({
    url: "/me",
    method: "PUT",
    data: profile
  });
  return data.user || null;
}

function updatePatientsFromResponse(data) {
  if (data && data.patients) {
    return data.patients;
  }
  if (data && data.patient) {
    return [data.patient];
  }
  return [];
}

async function addPatient({ bedNo, name, diagnosis }) {
  const data = await request({
    url: "/patients",
    method: "POST",
    data: { bedNo, name, diagnosis }
  });
  updatePatientsFromResponse(data);
  return data.patient;
}

async function upsertPatient(patient) {
  const data = await request({
    url: `/patients/${patient.id}`,
    method: "PUT",
    data: patient
  });
  updatePatientsFromResponse(data);
  return getPatient(patient.id);
}

async function deletePatient(patientId) {
  const data = await request({
    url: `/patients/${patientId}`,
    method: "DELETE"
  });
  return updatePatientsFromResponse(data);
}

async function reorderPatients(fromIndex, toIndex) {
  const data = await request({
    url: "/patients/reorder",
    method: "POST",
    data: { fromIndex, toIndex }
  });
  return updatePatientsFromResponse(data);
}

async function addTodo(patientId, title, priority = "normal", dueTime = "") {
  const data = await request({
    url: `/patients/${patientId}/todos`,
    method: "POST",
    data: { title, priority, dueTime }
  });
  return updatePatientsFromResponse(data);
}

async function addTodoItem({ title, priority = "normal", dueDate = "", dueTime = "", bedNo = "", patientId = "" }) {
  const data = await request({
    url: "/todos",
    method: "POST",
    data: { title, priority, dueDate, dueTime, bedNo, patientId }
  });
  return data.todos || [];
}

async function updateTodo(patientId, todoId, patch) {
  const data = await request({
    url: `/patients/${patientId}/todos/${todoId}`,
    method: "PUT",
    data: patch
  });
  return updatePatientsFromResponse(data);
}

async function updateTodoItem(todoId, patch) {
  const data = await request({
    url: `/todos/${todoId}`,
    method: "PUT",
    data: patch
  });
  return data.todos || [];
}

async function reorderTodos(patientId, fromIndex, toIndex) {
  const data = await request({
    url: `/patients/${patientId}/todos/reorder`,
    method: "POST",
    data: { fromIndex, toIndex }
  });
  return updatePatientsFromResponse(data);
}

async function deleteTodoItem(todoId) {
  const data = await request({
    url: `/todos/${todoId}`,
    method: "DELETE"
  });
  return data.todos || [];
}

module.exports = {
  addPatient,
  addTodo,
  addTodoItem,
  deletePatient,
  deleteTodoItem,
  getPatient,
  getPatients,
  getRandomHandoffMessage,
  getTodos,
  getUserProfile,
  loginWithWechatCode,
  reorderPatients,
  reorderTodos,
  updateTodo,
  updateTodoItem,
  updateUserProfile,
  upsertPatient
};
