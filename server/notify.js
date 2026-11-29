'use strict';

const http = require('http');
const https = require('https');

function payload(format, text) {
  if (format === 'feishu') return {msg_type:'text', content:{text}};
  if (format === 'wecom') return {msgtype:'text', text:{content:text}};
  return {text};
}

function send(url, format, text) {
  if (!url) return Promise.resolve(false);
  let parsed;
  try { parsed = new URL(url); }
  catch (e) {
    console.error('通知地址不正确');
    return Promise.resolve(false);
  }
  const body = Buffer.from(JSON.stringify(payload(format || 'json', text)));
  const lib = parsed.protocol === 'https:' ? https : http;
  return new Promise(resolve => {
    const req = lib.request({
      method:'POST',
      hostname:parsed.hostname,
      port:parsed.port || undefined,
      path:parsed.pathname + parsed.search,
      headers:{'Content-Type':'application/json', 'Content-Length':body.length},
      timeout:4000
    }, res => {
      res.resume();
      res.on('end', () => resolve(res.statusCode >= 200 && res.statusCode < 300));
    });
    req.on('error', err => {
      console.error('通知失败 ' + err.message);
      resolve(false);
    });
    req.on('timeout', () => {
      req.destroy();
      console.error('通知超时');
      resolve(false);
    });
    req.end(body);
  });
}

function inquiryText(row) {
  return [
    '英文询盘 ' + row.id,
    row.company,
    row.name,
    row.email,
    row.phone || '',
    row.product,
    row.volume || '',
    row.makerName || row.categorySlug || '',
    row.message || ''
  ].filter(Boolean).join('\n');
}

function leadText(lead) {
  return ['中文入驻 ' + lead.id, lead.company, lead.person, lead.phone, lead.cat, lead.area].filter(Boolean).join('\n');
}

module.exports = {send, inquiryText, leadText, payload};
