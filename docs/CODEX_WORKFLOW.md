# Codex Workflow

## Project

- Project name: 医手记 / clinical-quick-notes
- Desktop project: `/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes`
- Skill backup in project: `/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/codex-skills/clinical-miniapp-mysql`
- Active Codex skill location: `~/.codex/skills/clinical-miniapp-mysql`

## Backend

- API base URL: `http://127.0.0.1:3008/api`
- Backend folder: `server`
- Start: `npm start`
- Health check: `curl -s http://127.0.0.1:3008/api/health`
- Database name: `clinical_quick_notes`
- SQL backup/schema file: `clinical_quick_notes.sql`

## Core Tables

- `users`
- `clinical_patients`
- `clinical_todos`

## Core Rules

- The mini program frontend must not connect to MySQL directly.
- Data flow is Mini Program -> `wx.request` -> Node Express API -> `mysql2` -> MySQL.
- Preserve existing UI patterns unless the user explicitly asks for redesign.
- Do not reintroduce demo seed data unless the user requests it.
- Custom tabBar uses `cover-view`; hide the tabBar while bottom sheets are open.
- For destructive database work, migrate and verify data first. Do not drop tables casually.

## UI Rules Learned

- Keep buttons compact and text-sized.
- Keep priority chips and add buttons visually separated.
- Keep item actions right-aligned inside cards.
- Use icon-only round edit/check buttons where requested.
- Put priority badges above todo content when requested.
- Drag reorder should make neighboring cards visibly give way.
- Custom tabBar tabs should be equal width with `flex: 1`.

## Common Files

- `app.json`
- `app.wxss`
- `custom-tab-bar/index.{js,json,wxml,wxss}`
- `pages/home/home.{js,json,wxml,wxss}`
- `pages/patient/patient.{js,json,wxml,wxss}`
- `pages/datecalc/datecalc.{js,json,wxml,wxss}`
- `utils/store.js`
- `server/index.js`
- `server/package.json`

## Verification

Run focused checks after changes:

```sh
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/home/home.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/patient/patient.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/server/index.js
curl -s http://127.0.0.1:3008/api/health
```

## Migration To A New Computer

Copy the whole project folder. Then restore the skill:

```sh
mkdir -p ~/.codex/skills
cp -R clinical-quick-notes/codex-skills/clinical-miniapp-mysql ~/.codex/skills/
```

Then open or reload Codex so the skill can be discovered.
