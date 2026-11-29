'use strict';

const fs = require('fs');
const path = require('path');

let CATALOG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'en-site.json'), 'utf8'));

function setCatalog(next) {
  if (next && Array.isArray(next.makers) && Array.isArray(next.categories)) CATALOG = next;
}
const VERIFY = 'Not yet verified by the platform. Facts come from the factory\'s own pages.';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
}

function jsonLd(obj) {
  return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
}

function clip(s, n) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
}

function clipBlock(s, n) {
  return String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, n);
}

function category(slug) {
  return CATALOG.categories.find(c => c.slug === slug) || null;
}

function maker(slug) {
  return CATALOG.makers.find(m => m.slug === slug) || null;
}

function listed(publicList) {
  const rows = Array.isArray(publicList) ? publicList : [];
  return CATALOG.makers.filter(m => rows.some(s => Number(s.id) === m.supplierId && String(s.name) === m.legalName));
}

function listedMaker(slug, publicList) {
  const m = maker(slug);
  if (!m) return null;
  return listed(publicList).find(row => row.slug === m.slug) || null;
}

function nav(current) {
  const links = CATALOG.categories.map(c => {
    const on = current === c.slug ? ' aria-current="page"' : '';
    return `<a href="/machines/${c.slug}"${on}>${esc(c.nav)}</a>`;
  }).join('');
  return `<header class="nav wrap"><a class="brand" href="/">${esc(CATALOG.brand)}</a><nav class="links">${links}</nav><a class="zh" href="/zh">中文</a></header>`;
}

function foot() {
  return `<footer class="foot"><div class="wrap"><nav><a href="/">Home</a><a href="/privacy">Privacy</a><a href="/zh">Chinese site</a></nav><p>Fastener Machinery introduces the request. The sales contract is between you and the factory.</p></div></footer>`;
}

function layout(opts) {
  const robotContent = opts.robots || (opts.index === false ? 'noindex,follow' : '');
  const robots = robotContent ? `<meta name="robots" content="${esc(robotContent)}">` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<link rel="canonical" href="${esc(opts.canonical)}">
<meta property="og:title" content="${esc(opts.title)}">
<meta property="og:description" content="${esc(opts.description)}">
<meta property="og:url" content="${esc(opts.canonical)}">
<meta property="og:type" content="website">
${robots}
<link rel="stylesheet" href="/fonts/inter.css">
<link rel="stylesheet" href="/en/site.css">
${opts.ld || ''}
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
${nav(opts.current)}
<main id="content">${opts.body}</main>
${foot()}
${opts.script || ''}
</body>
</html>`;
}

function formScript() {
  return `<script>
document.querySelectorAll('form.quote').forEach(function(form){
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var body = {};
    new FormData(form).forEach(function(v, k){ body[k] = v; });
    body.consent = !!(form.consent && form.consent.checked);
    var box = form.querySelector('.form-error');
    fetch('/api/inquiry', {method:'POST', headers:{'Content-Type':'application/json', 'Accept':'application/json'}, body:JSON.stringify(body)})
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok, j:j}; }); })
      .then(function(res){
        if(res.ok && res.j && res.j.ok && res.j.id){ location.href = '/inquiry/sent?id=' + encodeURIComponent(res.j.id); return; }
        box.hidden = false;
        box.textContent = (res.j && res.j.error) || 'Could not send the request.';
      })
      .catch(function(){
        box.hidden = false;
        box.textContent = 'Could not send the request. Try again.';
      });
  });
});
</script>`;
}

const ASKS = {
  'cold-heading':['Part, or bolt header versus nut former', 'Wire diameter and length', 'Volume, in pieces per month or one order'],
  'thread-rolling':['Blank diameter before rolling', 'Finished thread size, if you know it', 'Whether the blank is already headed'],
  'sorting':['The part, its diameter and length', 'Defects you need caught', 'Pieces per minute you need']
};
const TRUST = 'Not verified by this site. A quote request comes to us. We reply in English within one business day. The factory does not receive your email first.';

function askList(slug) {
  const items = ASKS[slug] || [];
  if (!items.length) return '';
  return `<ul class="ask">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
}

function statedFact(m) {
  const specs = m.products.map(p => p.spec).filter(Boolean);
  const names = m.products.map(p => p.name).filter(Boolean).join(', ');
  const lines = specs.length ? specs.map(s => `<b>${esc(s)}</b>`).join('') : '<b>Not stated</b>';
  return `<p class="fact">${lines}<span>${esc(names)}</span></p>`;
}

function factoryRow(m) {
  return `<article class="row">
<div><h3><a href="/makers/${esc(m.slug)}">${esc(m.enName)}</a></h3><p class="zh">${esc(m.legalName)}</p><p class="meta">${esc(m.city)}. Not verified.</p></div>
${statedFact(m)}
<div class="actions"><a class="btn sec" href="/makers/${esc(m.slug)}">View factory</a><a class="btn" href="#quote">Request a quote</a></div>
</article>`;
}

function quoteForm(opts) {
  const single = opts.maker;
  const choices = opts.makers || [];
  const cat = opts.category || (single ? single.category : '');
  const makerField = single
    ? `<input type="hidden" name="maker" value="${esc(single.slug)}">`
    : (choices.length
      ? `<div class="field"><label for="q-maker">Factory</label><select id="q-maker" name="maker"><option value="">Not sure yet</option>${choices.map(m => `<option value="${esc(m.slug)}">${esc(m.enName)}</option>`).join('')}</select></div>`
      : '<input type="hidden" name="maker" value="">');
  return `<form class="quote" action="/api/inquiry" method="post">
<h2>Request a quote</h2>
<p class="note">We reply in English within one business day. The factory does not receive your email until you ask for a direct introduction.</p>
<p class="form-error" role="alert" hidden></p>
${makerField}
<div class="field"><label for="q-name">Name</label><input id="q-name" name="name" required maxlength="80" autocomplete="name"></div>
<div class="field"><label for="q-company">Company</label><input id="q-company" name="company" required maxlength="120" autocomplete="organization"></div>
<div class="field"><label for="q-email">Work email</label><input id="q-email" name="email" type="email" required maxlength="120" autocomplete="email"></div>
<div class="field"><label for="q-phone">Phone <span class="help">Optional. Used only if email does not go through.</span></label><input id="q-phone" name="phone" maxlength="40" autocomplete="tel"></div>
<div class="field"><label for="q-product">Part or machine <span class="help">Diameter, length, and the part you want to run.</span></label><input id="q-product" name="product" required maxlength="200"></div>
<div class="field"><label for="q-volume">Volume <span class="help">Optional. Pieces per month, or a one-time order.</span></label><input id="q-volume" name="volume" maxlength="120"></div>
<div class="field"><label for="q-message">Message <span class="help">Optional.</span></label><textarea id="q-message" name="message" maxlength="2000"></textarea></div>
<label class="check"><input name="consent" type="checkbox" value="yes" required> The factory may be told about this request after we review it.</label>
<p class="hp"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p>
<input type="hidden" name="category" value="${esc(cat)}">
<input type="hidden" name="page" value="${esc(opts.page)}">
<button class="btn" type="submit">Request a quote</button>
</form>`;
}

function home(origin, publicList, index) {
  const rows = listed(publicList);
  const cats = CATALOG.categories.map(c => {
    const n = rows.filter(m => m.category === c.slug).length;
    const count = n === 1 ? '1 factory listed' : n + ' factories listed';
    return `<li><a href="/machines/${c.slug}">${esc(c.h1)}</a><p>${esc(c.lede)} ${esc(count)}.</p></li>`;
  }).join('');
  const steps = CATALOG.steps.map(s => `<li><b>${esc(s.title)}.</b> ${esc(s.text)}</li>`).join('');
  const body = `<div class="wrap hero"><h1>${esc(CATALOG.home.h1)}</h1><p class="lede">${esc(CATALOG.home.lede)}</p><p class="note">${esc(TRUST)}</p></div>
<section class="section"><div class="wrap"><h2>Machines</h2><ul class="cat-list">${cats}</ul></div></section>
<section class="section"><div class="wrap"><h2>How a request moves</h2><ul class="ask">${steps}</ul></div></section>
<section class="section" id="quote"><div class="wrap">${quoteForm({page:'/'})}</div></section>`;
  const ld = jsonLd({
    '@context':'https://schema.org',
    '@type':'WebSite',
    name:CATALOG.brand,
    url:origin + '/',
    description:CATALOG.home.description
  });
  return layout({
    title:CATALOG.home.title,
    description:CATALOG.home.description,
    canonical:origin + '/',
    current:'',
    body,
    index:!!index,
    ld,
    script:formScript()
  });
}

function categoryPage(slug, origin, publicList, index) {
  const c = category(slug);
  if (!c) return null;
  const makers = listed(publicList).filter(m => m.category === c.slug);
  const list = makers.length
    ? makers.map(factoryRow).join('')
    : '<p>No factory is listed in this category yet. You can still send a quote request.</p>';
  const prose = c.paragraphs.map(p => `<p>${esc(p)}</p>`).join('');
  const faq = c.faq.map(f => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join('');
  const body = `<div class="wrap hero"><h1>${esc(c.h1)}</h1><p class="lede">${esc(c.lede)}</p><p class="note">${esc(TRUST)}</p>${askList(c.slug)}</div>
<section class="section"><div class="wrap"><h2>Factories</h2>${list}</div></section>
<section class="section"><div class="wrap prose">${prose}</div></section>
<section class="section"><div class="wrap"><h2>Questions</h2><dl class="faq">${faq}</dl></div></section>
<section class="section" id="quote"><div class="wrap">${quoteForm({category:c.slug, page:'/machines/' + c.slug, makers})}</div></section>`;
  const ld = jsonLd({
    '@context':'https://schema.org',
    '@graph':[
      {
        '@type':'BreadcrumbList',
        itemListElement:[
          {'@type':'ListItem', position:1, name:'Home', item:origin + '/'},
          {'@type':'ListItem', position:2, name:c.nav, item:origin + '/machines/' + c.slug}
        ]
      },
      {
        '@type':'FAQPage',
        mainEntity:c.faq.map(f => ({'@type':'Question', name:f.q, acceptedAnswer:{'@type':'Answer', text:f.a}}))
      },
      {
        '@type':'ItemList',
        itemListElement:makers.map((m, i) => ({'@type':'ListItem', position:i + 1, name:m.enName, url:origin + '/makers/' + m.slug}))
      }
    ]
  });
  return layout({
    title:c.title,
    description:c.description,
    canonical:origin + '/machines/' + c.slug,
    index:!!index,
    current:c.slug,
    body,
    ld,
    script:formScript()
  });
}

function makerPage(slug, origin, publicList, index) {
  const m = listedMaker(slug, publicList);
  if (!m) return null;
  const c = category(m.category);
  const machines = m.products.map(p => `<div class="wide"><dt>${esc(p.name)}</dt><dd>${esc(p.spec || 'Not stated')}</dd></div>`).join('');
  const body = `<div class="wrap hero maker-head"><h1>${esc(m.enName)}</h1><p class="lede">${esc(m.legalName)}</p><p class="note">${esc(m.nameNote)} ${esc(m.city)}.</p></div>
<div class="wrap sheet">
<section>
<h2>What the factory page states</h2>
<dl class="facts">
<div><dt>Place</dt><dd>${esc(m.city)}</dd></div>
<div><dt>Address</dt><dd>${esc(m.address)}</dd></div>
<div><dt>Check</dt><dd>${esc(VERIFY)}</dd></div>
${machines}
</dl>
<p>${esc(m.intro)}</p>
<p class="note"><a href="/machines/${c.slug}">${esc(c.h1)}</a></p>
</section>
${quoteForm({maker:m, page:'/makers/' + m.slug})}
</div>`;
  const ld = jsonLd({
    '@context':'https://schema.org',
    '@type':'Organization',
    name:m.enName,
    description:m.intro,
    url:origin + '/makers/' + m.slug,
    address:{
      '@type':'PostalAddress',
      streetAddress:m.address,
      addressCountry:'CN'
    }
  });
  return layout({
    title:m.enName + ' | ' + c.nav + ' | ' + CATALOG.brand,
    description:m.intro.slice(0, 160),
    canonical:origin + '/makers/' + m.slug,
    index:!!index,
    current:m.category,
    body,
    ld,
    script:formScript()
  });
}

function privacy(origin, index) {
  const body = `<div class="wrap hero"><h1>Privacy</h1><p class="lede">What the quote form stores, and who sees it.</p></div>
<section class="section"><div class="wrap prose">
<p>The form asks for your name, company, work email, an optional phone number, the part or machine, an optional volume, and a message. It also stores the page you sent it from and the time.</p>
<p>The site operator reads the request. After review, the operator may tell the named factory what you need, in Chinese. Your email and phone stay with the operator until you ask for a direct introduction.</p>
<p>The form is not sold and it is not used for a mailing list. To ask about a request you already sent, use the same form and include the request number.</p>
</div></section>`;
  return layout({
    title:'Privacy | ' + CATALOG.brand,
    description:'How Fastener Machinery stores a quote request and when a factory is told about it.',
    canonical:origin + '/privacy',
    index:!!index,
    current:'',
    body
  });
}

function sent(origin, id) {
  const show = /^E[1-9]\d*$/.test(id || '') ? id : '';
  const line = show ? `Your request number is ${show}.` : 'Your request is in.';
  const body = `<div class="wrap hero"><h1>Request received</h1><p class="lede">${esc(line)} We reply in English within one business day.</p><div class="actions"><a class="btn" href="/">Back to the directory</a></div></div>`;
  return layout({
    title:'Request received | ' + CATALOG.brand,
    description:'Your quote request was received.',
    canonical:origin + '/inquiry/sent',
    current:'',
    robots:'noindex',
    body
  });
}

function missing(origin) {
  const body = `<div class="wrap hero"><h1>Page not listed</h1><p class="lede">That factory or machine page is not on the English site.</p><div class="actions"><a class="btn" href="/">Back to the directory</a></div></div>`;
  return layout({
    title:'Page not listed | ' + CATALOG.brand,
    description:'That page is not on the English site.',
    canonical:origin + '/',
    current:'',
    robots:'noindex',
    body
  });
}

function quoteError(origin, message) {
  const body = `<div class="wrap hero"><h1>Could not send the request</h1><p class="lede">${esc(message)}</p><div class="actions"><a class="btn" href="/">Back to the directory</a></div></div>`;
  return layout({
    title:'Could not send the request | ' + CATALOG.brand,
    description:'The quote request was not saved.',
    canonical:origin + '/api/inquiry',
    current:'',
    robots:'noindex',
    body
  });
}

function cleanInquiry(body, publicList) {
  body = body || {};
  if (clip(body.website, 200)) return {spam:true};
  const name = clip(body.name, 80);
  const company = clip(body.company, 120);
  const email = clip(body.email, 120);
  const phone = clip(body.phone, 40);
  const product = clip(body.product, 200);
  const volume = clip(body.volume, 120);
  const message = clipBlock(body.message, 2000);
  const page = clip(body.page, 120);
  const consent = body.consent === true || body.consent === 'yes' || body.consent === 'on';
  if (name.length < 2) return {error:'Enter your name.'};
  if (company.length < 2) return {error:'Enter your company.'};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return {error:'Enter a work email.'};
  if (product.length < 2) return {error:'Describe the part or machine.'};
  if (!consent) return {error:'Confirm the factory may be told about this request.'};
  const wanted = maker(clip(body.maker, 40));
  const visible = wanted && listedMaker(wanted.slug, publicList);
  const catSlug = clip(body.category, 40);
  const cat = category(visible ? visible.category : catSlug);
  return {
    value:{
      name, company, email, phone, product, volume, message,
      page:page.startsWith('/') ? page : '',
      makerSlug:visible ? visible.slug : '',
      makerName:visible ? visible.enName : '',
      legalName:visible ? visible.legalName : '',
      supplierId:visible ? visible.supplierId : 0,
      categorySlug:cat ? cat.slug : ''
    }
  };
}

function sitemap(origin, publicList, index) {
  const urls = index ? ['/', '/privacy'].concat(
    CATALOG.categories.map(c => '/machines/' + c.slug),
    listed(publicList).map(m => '/makers/' + m.slug)
  ) : [];
  const body = urls.map(u => `  <url><loc>${esc(origin + u)}</loc></url>`).join('\n');
  const inner = body ? '\n' + body + '\n' : '\n';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${inner}</urlset>\n`;
}

function robots(origin, index) {
  let text = 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\n';
  if (index) text += '\nSitemap: ' + origin + '/sitemap.xml\n';
  return text;
}

module.exports = {
  home, categoryPage, makerPage, privacy, sent, quoteError, missing,
  cleanInquiry, sitemap, robots, listed, setCatalog
};
