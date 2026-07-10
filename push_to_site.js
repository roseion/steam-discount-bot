'use strict';
// 由 GitHub Action 调用：抓取最新史低，并把 data.js / data.json 推回 steam-discount 的 gh-pages 分支
const https = require('https');
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GH_TOKEN;
const SITE_REPO = 'roseion/steam-discount';
const SITE_BRANCH = 'gh-pages';
const FILES = ['data.js', 'data.json'];

function req(method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'steam-bot', Accept: 'application/vnd.github+json' };
    if (data) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(data); }
    const r = https.request({ hostname: 'api.github.com', path: '/repos/' + SITE_REPO + apiPath, method, headers }, (res) => {
      let buf = ''; res.on('data', c => buf += c); res.on('end', () => { let b; try { b = JSON.parse(buf); } catch { b = buf; } resolve({ status: res.statusCode, body: b }); });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  if (!TOKEN) { console.error('GH_TOKEN 未设置'); process.exit(1); }
  // 抓取由 workflow 先执行 node run_scrape.js（同目录生成 data.js/data.json）
  for (const f of FILES) {
    const local = path.join(__dirname, f);
    if (!fs.existsSync(local)) { console.log('skip', f); continue; }
    const content = fs.readFileSync(local).toString('base64');
    const apiPath = '/contents/' + f;
    const existing = await req('GET', apiPath + '?ref=' + SITE_BRANCH);
    const body = { message: 'daily: 更新史低数据 ' + new Date().toISOString().slice(0,10), content, branch: SITE_BRANCH };
    if (existing.status === 200 && existing.body.sha) body.sha = existing.body.sha;
    const put = await req('PUT', apiPath, body);
    console.log(f, '->', put.status, put.body && put.body.content ? put.body.content.sha.slice(0,7) : JSON.stringify(put.body).slice(0,100));
  }
})();
