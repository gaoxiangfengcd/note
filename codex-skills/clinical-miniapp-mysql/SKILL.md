---
name: clinical-miniapp-mysql
description: Maintain the clinical quick notes (医手记) WeChat Mini Program and its local MySQL-backed Node API. Use when working on /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes or similar clinical bedside/todo miniapps, especially for page UI fixes, custom tabBar issues, patient/todo flows, local MySQL setup, table schema changes, data migration, API connectivity, SQL export/import, and troubleshooting http://127.0.0.1:3008/api endpoints.
---

# Clinical Miniapp MySQL

Use this skill for the `clinical-quick-notes` WeChat Mini Program and its local database/API workflow. The Chinese project name/alias "医手记" refers to this same project; when the user says "医手记" or "这个项目", use the default project path below.

## Project Shape

Default project path:

```bash
/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes
```

Main miniapp files:

```text
app.json
app.wxss
custom-tab-bar/index.{js,json,wxml,wxss}
pages/home/home.{js,json,wxml,wxss}
pages/patient/patient.{js,json,wxml,wxss}
pages/datecalc/datecalc.{js,json,wxml,wxss}
utils/store.js
server/index.js
server/package.json
```

Local API:

```text
http://127.0.0.1:3008/api
```

MySQL database:

```text
clinical_quick_notes
```

Current core tables:

```text
users
clinical_patients
clinical_todos
```

Read only the reference needed for the task:

- `references/schema.md`: database schema, migration SQL, API SQL, export/import.
- `references/local-dev.md`: local MySQL/Node startup, true-device debugging, API base switching, common request failures.
- `references/server-deploy.md`: Alibaba Cloud ECS, PM2, Nginx, domain, HTTPS, health checks.
- `references/wechat-release.md`: WeChat Mini Program release rules, legal domains, ICP filing, plugins, enterprise/service-account notes.
- `references/workflows.md`: legacy local troubleshooting notes; prefer the newer focused references above when available.

## Development Workflow

1. Inspect existing code with `rg`, `sed`, and narrow file reads before editing.
2. Preserve existing UI patterns unless the user explicitly asks for redesign.
3. For the desktop project path, writes may need escalation because it is outside the current workspace root.
4. Keep miniapp page edits scoped to the target page and matching WXSS/WXML/JS.
5. Run syntax checks after JS edits:

```bash
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/home/home.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/patient/patient.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/server/index.js
```

## UI Rules Learned From This Project

- Avoid putting controls inside text input/textarea areas when the user asks for cleaner layout.
- Keep buttons compact and text-sized; do not make priority chips fill the row.
- Use two groups for the add-todo row: priority chips on the left and add button on the right.
- Keep item actions right-aligned inside each card, not floating near the card center.
- Use icon-only round edit/check buttons where requested.
- Put priority badges above todo content when requested.
- Dragging should reorder a vertical list and feel like other cards make room.
- For custom tabBar, make tabs equal width with `flex: 1`.
- Custom tabBar uses `cover-view`; normal `view` popups can be covered by it. Hide the tabBar while bottom sheets are open instead of relying only on `z-index`.

## Custom TabBar Pattern

Use `custom-tab-bar/index.js` data like:

```js
data: {
  selected: 0,
  hidden: false,
  list: [
    { pagePath: "/pages/home/home", text: "随手记", icon: "✚" },
    { pagePath: "/pages/datecalc/datecalc", text: "时间计算", icon: "⌁" }
  ]
}
```

Use `wx:if="{{!hidden}}"` on the root `cover-view`.

On tab pages, set selected state in `onShow`:

```js
if (typeof this.getTabBar === "function" && this.getTabBar()) {
  this.getTabBar().setData({ selected: 0, hidden: false });
}
```

When opening a bottom sheet:

```js
if (typeof this.getTabBar === "function" && this.getTabBar()) {
  this.getTabBar().setData({ hidden: true });
}
```

When closing/saving/canceling the sheet:

```js
if (typeof this.getTabBar === "function" && this.getTabBar()) {
  this.getTabBar().setData({ hidden: false });
}
```

## Data Access Pattern

Miniapp frontend must not connect directly to MySQL. Use:

```text
Mini Program -> wx.request -> Node Express API -> mysql2 -> MySQL
```

`utils/store.js` may cache successful responses in `wxStorage` as fallback. Do not reintroduce demo seed data unless the user requests it; keep `seedPatients = []` for production-like testing.

## Safety

- Do not drop tables until data has been migrated and API has been verified against the new tables.
- When deleting demo data, remove it from both MySQL and `utils/store.js`, then regenerate SQL backup if present.
- Use `DELETE FROM clinical_patients WHERE id IN (...)` for patient deletion; `clinical_todos` cascades via foreign key.
