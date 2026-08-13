# Server Deploy

Use this reference for Alibaba Cloud ECS, PM2, Nginx, domain, HTTPS, and production health checks.

## Current Server

Alibaba Cloud ECS:

```text
Public IP: 116.62.228.65
Region: 华东1（杭州）
OS: Ubuntu 22.04
Backend path: /opt/clinical-quick-notes
Node API port: 3008
PM2 app: clinical-api
Database: clinical_quick_notes
Database user: clinical_app
```

Health checks:

```bash
curl -s http://116.62.228.65:3008/api/health
curl -s http://api.notes.jiandengcun.com:3008/api/health
curl -s http://api.notes.jiandengcun.com/api/health
curl -s https://api.notes.jiandengcun.com/api/health
```

Expected backend health body:

```json
{"ok":true}
```

## PM2

On the server:

```bash
pm2 list
pm2 logs clinical-api
pm2 restart clinical-api
```

## Domain

Backend domain:

```text
api.notes.jiandengcun.com
```

DNS should resolve to:

```text
116.62.228.65
```

Check locally:

```bash
nslookup api.notes.jiandengcun.com
```

## Nginx

Intended config:

```nginx
server {
    listen 80;
    server_name api.notes.jiandengcun.com;

    location /api/ {
        proxy_pass http://127.0.0.1:3008/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

After editing:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## HTTPS

After ICP filing passes and ports 80/443 are reachable:

```bash
sudo certbot --nginx -d api.notes.jiandengcun.com
```

Then verify:

```bash
curl -s https://api.notes.jiandengcun.com/api/health
```

## ICP Blocking

If `http://api.notes.jiandengcun.com/api/health` returns Alibaba `Non-compliance ICP Filing`, the backend may still be healthy but ports 80/443 for the domain are blocked until ICP filing passes.

Direct port testing may still work:

```bash
curl -s http://116.62.228.65:3008/api/health
```

WeChat Mini Program production requests still require a legal HTTPS domain, so direct IP/port is only for development/testing.

