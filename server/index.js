const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const https = require("https");

const PORT = Number(process.env.PORT || 3008);
const WECHAT_APPID = process.env.WECHAT_APPID || "wxfdbfa5c1ae695906";
const WECHAT_APP_SECRET = process.env.WECHAT_APP_SECRET || process.env.WECHAT_SECRET || "";
const DB_CONFIG = {
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER || "clinical_app",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "clinical_quick_notes",
  waitForConnections: true,
  connectionLimit: 10
};

const app = express();
const pool = mysql.createPool(DB_CONFIG);
let schemaReady = false;

app.use(cors());
app.use(express.json());

function createId(prefix) {
  return prefix + "-" + Date.now() + "-" + Math.floor(Math.random() * 10000);
}

function getUserId(req) {
  return String(req.headers["x-user-id"] || req.query.userId || "").trim();
}

function requestJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      let raw = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { raw += chunk; });
      response.on("end", () => {
        try {
          const data = JSON.parse(raw || "{}");
          if (response.statusCode >= 200 && response.statusCode < 300) {
            resolve(data);
            return;
          }
          reject(new Error(data.errmsg || "HTTP " + response.statusCode));
        } catch (error) {
          reject(error);
        }
      });
    }).on("error", reject);
  });
}

async function getWechatSession(code) {
  if (!WECHAT_APP_SECRET) {
    const error = new Error("WECHAT_APP_SECRET is not configured");
    error.statusCode = 500;
    throw error;
  }
  const url = "https://api.weixin.qq.com/sns/jscode2session" +
    "?appid=" + encodeURIComponent(WECHAT_APPID) +
    "&secret=" + encodeURIComponent(WECHAT_APP_SECRET) +
    "&js_code=" + encodeURIComponent(code) +
    "&grant_type=authorization_code";
  const data = await requestJson(url);
  if (!data.openid) {
    const error = new Error(data.errmsg || "failed to get wechat openid");
    error.statusCode = 502;
    throw error;
  }
  return data;
}

function requireUser(req, res, next) {
  if (req.path === "/health") {
    next();
    return;
  }
  if (!getUserId(req)) {
    res.status(401).json({ message: "missing user id" });
    return;
  }
  next();
}

async function addColumnIfMissing(table, columnSql) {
  try {
    await pool.query("ALTER TABLE " + table + " ADD COLUMN " + columnSql);
  } catch (error) {
    if (!error || error.code !== "ER_DUP_FIELDNAME") {
      throw error;
    }
  }
}

function mapPatient(row, todos = []) {
  return {
    id: row.id,
    bedNo: row.bed_no,
    name: row.patient_name,
    diagnosis: row.diagnosis || "",
    status: row.status || "in_hospital",
    dischargedAt: row.discharged_at ? Number(row.discharged_at) : null,
    updatedAt: Number(row.updated_at),
    todos
  };
}

function mapTodo(row) {
  return {
    id: row.id,
    patientId: row.patient_id || "",
    bedNo: row.bed_no || "",
    patientName: row.patient_name || "",
    title: row.title,
    priority: row.priority,
    done: Boolean(row.done),
    dueTime: row.due_time || "",
    createdAt: Number(row.created_at)
  };
}

function mapHandoffMessage(row) {
  return {
    id: row.id,
    content: appendFlower(row.content),
    sortOrder: Number(row.sort_order || 0),
    enabled: Boolean(row.enabled),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

function appendFlower(content) {
  const text = String(content || "").trim();
  if (!text) return "🌺";
  return /🌺$/.test(text) ? text : `${text} 🌺`;
}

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
  "那些默默守护的时光，终将被岁月温柔以待。",
  "愿你走过的每一步，都算数。",
  "你给过的安慰，总有人记在心底。",
  "生命是一场远行，而你是最好的同行者。",
  "愿所有等待，都不被辜负。",
  "你是别人故事里的光，也是自己故事里的主角。",
  "静默的付出，总有回响。",
  "愿你的每一天，都值得被珍藏。",
  "你守护的，不只是健康，还有笑容。",
  "岁月漫长，但你的坚持值得。",
  "每一滴汗水，都会开出一朵花。",
  "你听过的每一次呼吸，都是生命的诗歌。",
  "愿你的善良，被世界温柔相拥。",
  "你并不孤单，因为爱从未离开。",
  "所有的努力，都会在某个时刻闪闪发光。",
  "你曾紧握过的双手，都记得你的温度。",
  "愿时光善待每一个认真的人。",
  "你是人间的一缕暖风，吹过便留下春天。",
  "那些你默默承受的重量，终将化作力量。",
  "生命因你而更完整。",
  "愿你所有的付出，都能在岁月里安放。",
  "你给世界以温柔，世界报你以微笑。",
  "每一个生命都值得被认真对待，而你做到了。",
  "愿你的世界，永远有光。",
  "你走过的路，都变成了光。",
  "那些你给予的耐心，是世间最珍贵的礼物。",
  "愿所有的坚持，都能抵达心中的远方。",
  "你守护过的每一个夜晚，都曾星光灿烂。",
  "愿你拥有一整片星空，也拥有温暖的梦。",
  "你是别人眼中的希望，也是自己的英雄。",
  "所有的美好，都在悄悄靠近你。",
  "你用心对待的每一刻，都不会被遗忘。",
  "愿你的善良，配得上世间所有的美好。",
  "你曾给过的勇气，总有人用来继续前行。",
  "生命是一场接力，而你跑好了自己的那一棒。",
  "愿你所有的等待，都恰逢花开。",
  "你握紧的每一个今天，都会变成明天的答案。",
  "你的认真，让这个世界多了一份靠谱。",
  "愿时光不老，愿你安然无恙。",
  "你给过的每一份温暖，都在悄悄生长。",
  "无论何时，你都值得被这个世界温柔拥抱。",
  "你种下的善意，总会在某个角落悄悄发芽。",
  "愿你所遇皆温柔，所行皆坦途。",
  "你认真生活的样子，本身就是一道光。",
  "那些你熬过的夜，都会变成黎明前的星光。",
  "你是别人世界里的一盏灯，明亮而温暖。",
  "愿你所有的付出，都能被时间温柔记录。",
  "你的存在，本身就是一种治愈。",
  "愿世间所有的美好，都与你环环相扣。",
  "你曾守护过的梦想，终会开花结果。",
  "每一次坚持，都是对生命最深情的告白。",
  "愿你心中有爱，眼里有光，脚下有路。",
  "那些你给过的笑容，总有人珍藏。",
  "你走过的每一步，都在为这个世界铺路。",
  "愿你的善良，被岁月温柔以待。",
  "你握紧的每一双手，都曾感受到你的温度。",
  "所有的坚持，都会在时光里留下痕迹。",
  "你是这世间最柔软的铠甲。",
  "愿你所有的等待，都不负初心。",
  "你给过的每一份关怀，都在悄悄流转。",
  "愿你的世界，永远晴朗。",
  "你是别人生命里的一束光，温暖而坚定。",
  "愿时光缓慢，愿你从容不迫。",
  "那些你付出的温柔，终会回到你身边。",
  "你值得这世间所有的美好与偏爱。",
  "愿你的每一步，都踏在春天的土地上。",
  "你是人间温柔本身。",
  "愿所有的努力，都能被看见。",
  "你曾守护过的那些夜晚，都变成了星星。",
  "愿你所有的坚持，都通往热爱的方向。",
  "你的存在，让这个世界多了一分柔软。",
  "愿时光知味，岁月沉香。",
  "你给过的温暖，总有人替你记得。",
  "愿你所爱皆所得，所行皆坦荡。",
  "你是别人故事里的光，也是自己人生里的诗。",
  "所有的等待，都是为了更好的相遇。",
  "愿你眼中有星辰，心中有山海。",
  "那些你默默付出的日子，都在闪闪发光。",
  "愿你的善良，被这个世界温柔回应。",
  "你是这世间最温暖的存在。",
  "愿所有的美好，都在你身边停留。",
  "你走过的每一段路，都成了别人的风景。",
  "愿时光不弃，愿你我皆安。",
  "你给过的每一份信任，都值得被珍藏。",
  "愿你的世界，永远春暖花开。",
  "你是别人眼中最亮的星。",
  "愿所有的不容易，都变成未来的故事。",
  "你守护过的每一个生命，都在替你发光。",
  "愿时光温柔，愿你被爱包围。",
  "你是这世间最动人的风景。",
  "愿你永远相信，爱会治愈一切。"
];

function mapUser(row) {
  if (!row) return null;
  return {
    userId: row.id,
    openid: row.openid || "",
    nickName: row.name || "可修改昵称",
    avatarText: row.avatar_text || "医",
    avatarColor: row.avatar_color || "#2384c9",
    avatarUrl: row.avatar_url || ""
  };
}

async function loadUser(userId) {
  const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [userId]);
  return mapUser(rows[0]);
}

async function upsertUserProfile(userId, openid, profile = {}) {
  const now = Date.now();
  const nickName = String(profile.nickName || profile.name || "可修改昵称").trim() || "可修改昵称";
  const avatarText = String(profile.avatarText || "医").trim() || "医";
  const avatarColor = String(profile.avatarColor || "#2384c9").trim() || "#2384c9";
  const avatarUrl = String(profile.avatarUrl || "").trim();
  await pool.query(
    "INSERT INTO users (id, openid, name, phone, avatar_text, avatar_color, avatar_url, created_at, updated_at) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?) " +
      "ON DUPLICATE KEY UPDATE openid = VALUES(openid), name = VALUES(name), avatar_text = VALUES(avatar_text), avatar_color = VALUES(avatar_color), avatar_url = VALUES(avatar_url), updated_at = VALUES(updated_at)",
    [userId, openid, nickName, avatarText, avatarColor, avatarUrl, now, now]
  );
  return loadUser(userId);
}

async function ensureSchema() {
  if (schemaReady) {
    return;
  }
  await pool.query(
    "CREATE TABLE IF NOT EXISTS users (" +
      "id VARCHAR(64) PRIMARY KEY, " +
      "openid VARCHAR(128) NULL, " +
      "name VARCHAR(80) NOT NULL, " +
      "phone VARCHAR(32) NULL, " +
      "avatar_text VARCHAR(16) NOT NULL DEFAULT '医', " +
      "avatar_color VARCHAR(32) NOT NULL DEFAULT '#2384c9', " +
      "avatar_url VARCHAR(255) NOT NULL DEFAULT '', " +
      "created_at BIGINT NOT NULL, " +
      "updated_at BIGINT NOT NULL, " +
      "UNIQUE KEY uk_users_openid (openid), " +
      "UNIQUE KEY uk_users_phone (phone)" +
    ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
  );
  await addColumnIfMissing("users", "openid VARCHAR(128) NULL AFTER id");
  await addColumnIfMissing("users", "avatar_text VARCHAR(16) NOT NULL DEFAULT '医' AFTER phone");
  await addColumnIfMissing("users", "avatar_color VARCHAR(32) NOT NULL DEFAULT '#2384c9' AFTER avatar_text");
  await addColumnIfMissing("users", "avatar_url VARCHAR(255) NOT NULL DEFAULT '' AFTER avatar_color");
  await pool.query("ALTER TABLE users MODIFY phone VARCHAR(32) NULL");
  try {
    await pool.query("ALTER TABLE users ADD UNIQUE KEY uk_users_openid (openid)");
  } catch (error) {
    if (!error || error.code !== "ER_DUP_KEYNAME") throw error;
  }
  await pool.query(
    "CREATE TABLE IF NOT EXISTS handoff_messages (" +
      "id VARCHAR(64) PRIMARY KEY, " +
      "content VARCHAR(255) NOT NULL, " +
      "enabled TINYINT(1) NOT NULL DEFAULT 1, " +
      "sort_order INT NOT NULL DEFAULT 0, " +
      "created_at BIGINT NOT NULL, " +
      "updated_at BIGINT NOT NULL, " +
      "INDEX idx_handoff_messages_enabled_sort (enabled, sort_order)" +
    ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
  );
  await addColumnIfMissing("clinical_patients", "user_id VARCHAR(64) NOT NULL DEFAULT 'legacy-user' AFTER id");
  await addColumnIfMissing("clinical_todos", "user_id VARCHAR(64) NOT NULL DEFAULT 'legacy-user' AFTER id");
  await addColumnIfMissing("clinical_todos", "due_time VARCHAR(32) NOT NULL DEFAULT '' AFTER priority");
  await addColumnIfMissing("clinical_todos", "bed_no VARCHAR(32) NOT NULL DEFAULT '' AFTER patient_id");
  await pool.query("ALTER TABLE clinical_todos MODIFY patient_id VARCHAR(64) NULL");
  await pool.query(
    "UPDATE clinical_todos t JOIN clinical_patients p ON t.patient_id = p.id AND p.user_id = t.user_id SET t.bed_no = p.bed_no WHERE t.bed_no = ''"
  );
  await pool.query("DELETE FROM handoff_messages WHERE id = ?", ["hm-default-flower"]);
  await pool.query("UPDATE handoff_messages SET content = CONCAT(TRIM(content), ' 🌺') WHERE content NOT LIKE '%🌺'");
  const now = Date.now();
  const values = DEFAULT_HANDOFF_MESSAGES.map((content, index) => [
    `hm-default-${String(index + 1).padStart(3, "0")}`,
    appendFlower(content),
    1,
    index,
    now,
    now
  ]);
  await pool.query(
    "INSERT INTO handoff_messages (id, content, enabled, sort_order, created_at, updated_at) VALUES ? " +
      "ON DUPLICATE KEY UPDATE content = VALUES(content), enabled = VALUES(enabled), sort_order = VALUES(sort_order), updated_at = VALUES(updated_at)",
    [values]
  );
  schemaReady = true;
}

async function loadPatients(userId) {
  const [patients] = await pool.query("SELECT * FROM clinical_patients WHERE user_id = ? ORDER BY sort_order ASC, updated_at DESC", [userId]);
  const [todos] = await pool.query(
    "SELECT t.*, p.patient_name FROM clinical_todos t LEFT JOIN clinical_patients p ON t.patient_id = p.id AND p.user_id = t.user_id WHERE t.user_id = ? ORDER BY t.sort_order ASC, t.created_at DESC",
    [userId]
  );
  const todoMap = new Map();
  todos.forEach((todo) => {
    const list = todoMap.get(todo.patient_id) || [];
    list.push(mapTodo(todo));
    todoMap.set(todo.patient_id, list);
  });
  return patients.map((patient) => mapPatient(patient, todoMap.get(patient.id) || []));
}

async function loadTodos(userId) {
  const [todos] = await pool.query(
    "SELECT t.*, p.patient_name FROM clinical_todos t LEFT JOIN clinical_patients p ON t.patient_id = p.id AND p.user_id = t.user_id WHERE t.user_id = ? ORDER BY t.sort_order ASC, t.created_at DESC",
    [userId]
  );
  return todos.map(mapTodo);
}

async function resequencePatients(connection, userId) {
  const [rows] = await connection.query("SELECT id FROM clinical_patients WHERE user_id = ? ORDER BY sort_order ASC, updated_at DESC", [userId]);
  await Promise.all(rows.map((row, index) => connection.query("UPDATE clinical_patients SET sort_order = ? WHERE id = ? AND user_id = ?", [index, row.id, userId])));
}

async function resequenceTodos(connection, patientId, userId) {
  const [rows] = await connection.query("SELECT id FROM clinical_todos WHERE patient_id = ? AND user_id = ? ORDER BY sort_order ASC, created_at DESC", [patientId, userId]);
  await Promise.all(rows.map((row, index) => connection.query("UPDATE clinical_todos SET sort_order = ? WHERE id = ? AND user_id = ?", [index, row.id, userId])));
}

app.get("/api/health", async (_req, res, next) => {
  try {
    await ensureSchema();
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/wechat", async (req, res, next) => {
  try {
    await ensureSchema();
    const code = String(req.body.code || "").trim();
    const previousUserId = String(req.body.previousUserId || "").trim();
    if (!code) {
      res.status(400).json({ message: "code is required" });
      return;
    }
    const session = await getWechatSession(code);
    const openid = String(session.openid || "").trim();
    const userId = "wx-" + openid;
    let previousUser = null;
    if (previousUserId && previousUserId !== userId) {
      previousUser = await loadUser(previousUserId);
      await pool.query("UPDATE clinical_patients SET user_id = ? WHERE user_id = ?", [userId, previousUserId]);
      await pool.query("UPDATE clinical_todos SET user_id = ? WHERE user_id = ?", [userId, previousUserId]);
    }
    let user = await loadUser(userId);
    if (!user) {
      user = await upsertUserProfile(userId, openid, previousUser || {});
    }
    res.json({ userId, openid, user, sessionKey: session.session_key ? "ok" : "" });
  } catch (error) {
    next(error);
  }
});

app.use("/api", requireUser);

app.get("/api/me", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    let user = await loadUser(userId);
    if (!user) {
      user = await upsertUserProfile(userId, "", {});
    }
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

app.put("/api/me", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const current = await loadUser(userId);
    const user = await upsertUserProfile(userId, current ? current.openid : "", {
      nickName: req.body.nickName,
      avatarText: req.body.avatarText,
      avatarColor: req.body.avatarColor,
      avatarUrl: req.body.avatarUrl
    });
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

app.get("/api/patients", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/todos", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    res.json({ todos: await loadTodos(userId) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/handoff-message/random", async (_req, res, next) => {
  try {
    await ensureSchema();
    const [rows] = await pool.query(
      "SELECT * FROM handoff_messages WHERE enabled = 1 ORDER BY RAND() LIMIT 1"
    );
    res.json({ message: rows[0] ? mapHandoffMessage(rows[0]) : null });
  } catch (error) {
    next(error);
  }
});

app.post("/api/todos", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const now = Date.now();
    const todo = {
      id: createId("t"),
      patientId: String(req.body.patientId || "").trim() || null,
      bedNo: String(req.body.bedNo || "").trim(),
      title: String(req.body.title || "").trim(),
      priority: req.body.priority || "normal",
      dueTime: String(req.body.dueTime || req.body.dueDate || "").trim()
    };
    if (!todo.title) {
      res.status(400).json({ message: "title is required" });
      return;
    }
    await pool.query(
      "INSERT INTO clinical_todos (id, user_id, patient_id, bed_no, title, priority, due_time, done, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)",
      [todo.id, userId, todo.patientId, todo.bedNo, todo.title, todo.priority, todo.dueTime, now, now]
    );
    await pool.query("UPDATE clinical_todos SET sort_order = sort_order + 1 WHERE user_id = ? AND id <> ?", [userId, todo.id]);
    res.json({ todos: await loadTodos(userId), patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.put("/api/todos/:todoId", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const fields = [];
    const values = [];
    ["title", "priority"].forEach((key) => {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    });
    if (req.body.dueTime !== undefined || req.body.dueDate !== undefined) {
      fields.push("due_time = ?");
      values.push(String(req.body.dueTime || req.body.dueDate || "").trim());
    }
    if (req.body.bedNo !== undefined) {
      fields.push("bed_no = ?");
      values.push(String(req.body.bedNo || "").trim());
    }
    if (req.body.patientId !== undefined) {
      fields.push("patient_id = ?");
      values.push(String(req.body.patientId || "").trim() || null);
    }
    if (req.body.done !== undefined) {
      fields.push("done = ?");
      values.push(req.body.done ? 1 : 0);
    }
    if (fields.length) {
      fields.push("updated_at = ?");
      values.push(Date.now(), req.params.todoId, userId);
      await pool.query("UPDATE clinical_todos SET " + fields.join(", ") + " WHERE id = ? AND user_id = ?", values);
    }
    res.json({ todos: await loadTodos(userId), patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/todos/:todoId", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    await pool.query("DELETE FROM clinical_todos WHERE id = ? AND user_id = ?", [req.params.todoId, userId]);
    res.json({ todos: await loadTodos(userId), patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/patients", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const now = Date.now();
    const patient = {
      id: createId("p"),
      bedNo: String(req.body.bedNo || "").trim(),
      name: String(req.body.name || "").trim(),
      diagnosis: String(req.body.diagnosis || "").trim()
    };
    if (!patient.bedNo || !patient.name) {
      res.status(400).json({ message: "bedNo and name are required" });
      return;
    }
    await pool.query(
      "INSERT INTO clinical_patients (id, user_id, bed_no, patient_name, diagnosis, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'in_hospital', 0, ?, ?)",
      [patient.id, userId, patient.bedNo, patient.name, patient.diagnosis, now, now]
    );
    await pool.query("UPDATE clinical_patients SET sort_order = sort_order + 1 WHERE user_id = ? AND id <> ?", [userId, patient.id]);
    res.json({ patient: mapPatient({ id: patient.id, bed_no: patient.bedNo, patient_name: patient.name, diagnosis: patient.diagnosis, status: "in_hospital", discharged_at: null, updated_at: now }, []) });
  } catch (error) {
    next(error);
  }
});

app.put("/api/patients/:id", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    await pool.query(
      "UPDATE clinical_patients SET bed_no = ?, patient_name = ?, diagnosis = ?, status = 'in_hospital', discharged_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?",
      [String(req.body.bedNo || "").trim(), String(req.body.name || "").trim(), String(req.body.diagnosis || "").trim(), Date.now(), req.params.id, userId]
    );
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/patients/:id", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    await pool.query("UPDATE clinical_patients SET status = 'discharged', discharged_at = ?, updated_at = ? WHERE id = ? AND user_id = ?", [Date.now(), Date.now(), req.params.id, userId]);
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/patients/reorder", async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const fromIndex = Number(req.body.fromIndex);
    const toIndex = Number(req.body.toIndex);
    const [rows] = await connection.query("SELECT id FROM clinical_patients WHERE user_id = ? ORDER BY sort_order ASC, updated_at DESC", [userId]);
    const list = rows.map((row) => row.id);
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    await Promise.all(list.map((id, index) => connection.query("UPDATE clinical_patients SET sort_order = ? WHERE id = ? AND user_id = ?", [index, id, userId])));
    await resequencePatients(connection, userId);
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  } finally {
    connection.release();
  }
});

app.post("/api/patients/:patientId/todos", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const [[patient]] = await pool.query("SELECT bed_no FROM clinical_patients WHERE id = ? AND user_id = ?", [req.params.patientId, userId]);
    const todo = {
      id: createId("t"),
      title: String(req.body.title || "").trim(),
      priority: req.body.priority || "normal",
      dueTime: String(req.body.dueTime || "").trim(),
      bedNo: String(req.body.bedNo || (patient && patient.bed_no) || "").trim()
    };
    if (!todo.title) {
      res.status(400).json({ message: "title is required" });
      return;
    }
    await pool.query(
      "INSERT INTO clinical_todos (id, user_id, patient_id, bed_no, title, priority, due_time, done, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)",
      [todo.id, userId, req.params.patientId, todo.bedNo, todo.title, todo.priority, todo.dueTime, Date.now(), Date.now()]
    );
    await pool.query("UPDATE clinical_todos SET sort_order = sort_order + 1 WHERE patient_id = ? AND user_id = ? AND id <> ?", [req.params.patientId, userId, todo.id]);
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.put("/api/patients/:patientId/todos/:todoId", async (req, res, next) => {
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const fields = [];
    const values = [];
    ["title", "priority"].forEach((key) => {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    });
    if (req.body.dueTime !== undefined) {
      fields.push("due_time = ?");
      values.push(String(req.body.dueTime || "").trim());
    }
    if (req.body.bedNo !== undefined) {
      fields.push("bed_no = ?");
      values.push(String(req.body.bedNo || "").trim());
    }
    if (req.body.patientId !== undefined) {
      fields.push("patient_id = ?");
      values.push(String(req.body.patientId || "").trim());
    }
    if (req.body.done !== undefined) {
      fields.push("done = ?");
      values.push(req.body.done ? 1 : 0);
    }
    if (fields.length) {
      values.push(req.params.todoId, req.params.patientId, userId);
      await pool.query("UPDATE clinical_todos SET " + fields.join(", ") + " WHERE id = ? AND patient_id = ? AND user_id = ?", values);
    }
    await pool.query("UPDATE clinical_patients SET updated_at = ? WHERE id = ? AND user_id = ?", [Date.now(), req.params.patientId, userId]);
    if (req.body.patientId && req.body.patientId !== req.params.patientId) {
      await pool.query("UPDATE clinical_patients SET updated_at = ? WHERE id = ? AND user_id = ?", [Date.now(), req.body.patientId, userId]);
    }
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/patients/:patientId/todos/reorder", async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await ensureSchema();
    const userId = getUserId(req);
    const fromIndex = Number(req.body.fromIndex);
    const toIndex = Number(req.body.toIndex);
    const [rows] = await connection.query("SELECT id FROM clinical_todos WHERE patient_id = ? AND user_id = ? ORDER BY sort_order ASC, created_at DESC", [req.params.patientId, userId]);
    const list = rows.map((row) => row.id);
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    await Promise.all(list.map((id, index) => connection.query("UPDATE clinical_todos SET sort_order = ? WHERE id = ? AND user_id = ?", [index, id, userId])));
    await resequenceTodos(connection, req.params.patientId, userId);
    res.json({ patients: await loadPatients(userId) });
  } catch (error) {
    next(error);
  } finally {
    connection.release();
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: error.message || "Internal Server Error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Clinical Quick Notes API running at http://0.0.0.0:${PORT}`);
});
