'use strict';

const fs = require('fs');
const path = require('path');

const SEED = path.join(__dirname, '..', 'data', 'en-site.json');

function line(s, n) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
}

function block(s, n) {
  return String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, n);
}

function loadSeed() {
  return JSON.parse(fs.readFileSync(SEED, 'utf8'));
}

function assertShape(raw) {
  if (!raw || typeof raw.brand !== 'string' || !raw.home || !Array.isArray(raw.steps) || !Array.isArray(raw.categories) || !Array.isArray(raw.makers)) {
    throw new Error('英文站内容格式不正确');
  }
  return raw;
}

function normMaker(body, catalog) {
  body = body || {};
  const slug = line(body.slug, 40).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 2 || slug.length > 40) return {error:'英文网址用小写字母、数字和短横线'};
  const supplierId = Number(body.supplierId);
  if (!Number.isInteger(supplierId) || supplierId < 1 || supplierId > 999999) return {error:'请选择对应的中文厂家'};
  const legalName = line(body.legalName, 80);
  if (legalName.length < 4) return {error:'请填写中文法定名称'};
  const enName = line(body.enName, 160);
  if (enName.length < 2) return {error:'请填写英文名称'};
  const category = line(body.category, 40);
  if (!catalog.categories.some(c => c.slug === category)) return {error:'请选择英文栏目'};
  const intro = block(body.intro, 1200);
  if (intro.length < 2) return {error:'请填写英文介绍'};
  const products = (Array.isArray(body.products) ? body.products : []).map(p => {
    const name = line(p && p.name, 200);
    if (!name) return null;
    return {name, spec:line(p && p.spec, 300)};
  }).filter(Boolean).slice(0, 8);
  return {value:{
    slug,
    supplierId,
    legalName,
    enName,
    nameNote:line(body.nameNote, 160),
    category,
    city:line(body.city, 80),
    address:line(body.address, 500),
    intro,
    products
  }};
}

function normPages(body, catalog) {
  body = body || {};
  const next = JSON.parse(JSON.stringify(catalog));
  const home = body.home || {};
  const title = line(home.title, 240);
  const description = line(home.description, 300);
  const h1 = line(home.h1, 180);
  const lede = line(home.lede, 280);
  if (title.length < 2 || description.length < 2 || h1.length < 2 || lede.length < 2) return {error:'首页标题和说明都要填写'};
  next.home = {title, description, h1, lede};
  const steps = Array.isArray(body.steps) ? body.steps : [];
  if (steps.length !== next.steps.length) return {error:'页面步骤数量不能改'};
  next.steps = steps.map(s => ({title:line(s && s.title, 40), text:line(s && s.text, 400)}));
  if (next.steps.some(s => s.title.length < 2 || s.text.length < 2)) return {error:'请填写步骤说明'};
  const incoming = Array.isArray(body.categories) ? body.categories : [];
  for (let i = 0; i < next.categories.length; i++) {
    const cat = next.categories[i];
    const src = incoming.find(c => c && c.slug === cat.slug);
    if (!src) return {error:'缺少栏目文案'};
    cat.title = line(src.title, 180);
    cat.description = line(src.description, 300);
    cat.h1 = line(src.h1, 180);
    cat.lede = line(src.lede, 280);
    const paragraphs = (Array.isArray(src.paragraphs) ? src.paragraphs : []).map(p => block(p, 800)).filter(Boolean).slice(0, 6);
    if (cat.title.length < 2 || cat.description.length < 2 || cat.h1.length < 2 || cat.lede.length < 2 || !paragraphs.length) return {error:'请补全栏目文案'};
    cat.paragraphs = paragraphs;
    const faqs = Array.isArray(src.faq) ? src.faq : [];
    if (faqs.length !== cat.faq.length) return {error:'问答数量不能改'};
    cat.faq = faqs.map(f => ({q:line(f && f.q, 180), a:line(f && f.a, 500)}));
    if (cat.faq.some(f => f.q.length < 2 || f.a.length < 2)) return {error:'请补全问答'};
  }
  return {value:next};
}

module.exports = {loadSeed, assertShape, normMaker, normPages};
