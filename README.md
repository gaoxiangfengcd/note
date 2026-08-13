# 临床随手记

给临床医生在微信小程序里快速记录床位待办的 MVP。

## 当前功能

- 按床号管理患者
- 新增、编辑、删除患者床位记录
- 新增、编辑待办事项
- 设置待办优先级：普通、重要、紧急
- 标记完成/未完成
- 拖动床位和待办来调整顺序
- 时间计算：开始日期 + 天数 = 目标日期
- 通过本地 Node API 连接本机 MySQL 保存数据

## 本地 MySQL

已安装 MySQL，并创建数据库：

```bash
clinical_quick_notes
```

包含两张表：

```bash
patients
todos
```

MySQL 本地 root 当前无密码，连接方式：

```bash
mysql -u root clinical_quick_notes
```

## 启动本地 API

小程序不能直接连接 MySQL，需要先启动本地 API：

```bash
cd /Users/gaoxiangfeng/Desktop/clinical-quick-notes/server
npm start
```

服务地址：

```bash
http://127.0.0.1:3008
```

健康检查：

```bash
curl -s http://127.0.0.1:3008/api/health
```

## 打开方式

1. 先确认 MySQL 已启动：`brew services start mysql`
2. 启动本地 API：`cd /Users/gaoxiangfeng/Desktop/clinical-quick-notes/server && npm start`
3. 打开微信开发者工具
4. 导入 `/Users/gaoxiangfeng/Desktop/clinical-quick-notes`
5. 编译预览

本地开发已在 `project.config.json` 里关闭域名校验，方便请求 `127.0.0.1:3008`。
