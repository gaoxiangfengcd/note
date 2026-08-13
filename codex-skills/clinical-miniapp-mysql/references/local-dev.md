# Local Development

Use this reference for local startup, true-device debugging, API base switching, and request failures.

## Paths

Project:

```text
/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes
```

Server:

```text
/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/server
```

Miniapp API wrapper:

```text
/Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/utils/store.js
```

## API Bases

Local simulator:

```js
const API_BASE = "http://127.0.0.1:3008/api";
```

True-device LAN debugging:

```js
const API_BASE = "http://<Mac LAN IP>:3008/api";
```

Temporary cloud testing before ICP/HTTPS:

```js
const API_BASE = "http://116.62.228.65:3008/api";
```

Production after ICP, Nginx, HTTPS, and WeChat legal-domain configuration:

```js
const API_BASE = "https://api.notes.jiandengcun.com/api";
```

## Start Local Services

Check MySQL:

```bash
brew services list
brew services start mysql
```

Start Node API:

```bash
cd /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/server
npm start
```

Verify:

```bash
curl -s http://127.0.0.1:3008/api/health
curl -s http://127.0.0.1:3008/api/patients
curl -s http://127.0.0.1:3008/api/todos
```

If port 3008 is occupied:

```bash
lsof -ti tcp:3008
```

## Common Failures

- `request:fail`: API base is unreachable from the current device, Node API is down, or WeChat domain/TLS checks are blocking the request.
- "本地服务未启动": first verify `/api/health`; then verify MySQL; then restart Node API.
- True-device cannot use `127.0.0.1` for the Mac server. Use the Mac LAN IP or the cloud IP/domain.
- Development tools can temporarily enable "不校验合法域名、web-view、TLS 版本以及 HTTPS 证书" for testing only.

## Editing Checks

Run syntax checks after JS edits:

```bash
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/home/home.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/pages/patient/patient.js
node --check /Users/gaoxiangfeng/Desktop/我的软件/clinical-quick-notes/server/index.js
```

