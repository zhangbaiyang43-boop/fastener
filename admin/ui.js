(function () {
  let repaint = function () {};

  function toast(m) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function fld(label, name, value, opt) {
    opt = opt || {};
    const req = opt.req ? ' <i>*</i>' : '';
    const hint = opt.hint ? `<div class="cap">${opt.hint}</div>` : '';
    const cls = 'field' + (opt.wide ? ' wide' : '');
    if (opt.kind === 'area') {
      const cap = opt.hint ? hint : '<div class="cap">按省和城市填写，如浙江宁波、广东佛山。</div>';
      return `<div class="${cls}"><label>${label}${req}</label><input name="${name}" value="${ADM.esc(value)}" maxlength="12" placeholder="如浙江宁波">${cap}</div>`;
    }
    if (opt.kind === 'lv') {
      const opts = [[0, '0 未经平台核验'], [1, '1 工商核验'], [2, '2 实地认证']].map(o => `<option value="${o[0]}" ${String(value) === String(o[0]) ? 'selected' : ''}>${o[1]}</option>`).join('');
      return `<div class="${cls}"><label>${label}</label><select name="${name}">${opts}</select><div class="cap">0 不显示认证标记。</div></div>`;
    }
    if (opt.kind === 'status') {
      return `<div class="${cls}"><label>上架状态</label><select name="status"><option value="draft" ${value === 'draft' ? 'selected' : ''}>草稿，前台不展示</option><option value="published" ${value === 'published' ? 'selected' : ''}>已上架</option></select></div>`;
    }
    if (opt.kind === 'ta') {
      return `<div class="${cls}"><label>${label}${req}</label><textarea name="${name}" rows="3">${ADM.esc(value)}</textarea>${hint}</div>`;
    }
    return `<div class="${cls}"><label>${label}${req}</label><input name="${name}" type="${opt.type || 'text'}" value="${ADM.esc(value)}">${hint}</div>`;
  }

  function catsBox(selected) {
    return `<div class="field wide"><label>设备类型 <i>*</i></label><div class="checks">${ADM.CATS.map(c => `<label class="check"><input type="checkbox" name="cats" value="${ADM.esc(c)}" ${selected.indexOf(c) >= 0 ? 'checked' : ''}>${ADM.esc(c)}</label>`).join('')}</div></div>`;
  }

  function changesHtml(id) {
    const rows = ADM.state.changes.filter(c => !id || c.supplierId === id).slice(0, 8);
    if (!rows.length) return '<p class="cap">还没有字段变更。</p>';
    return rows.map(c => `<div class="chg"><b>${ADM.esc(c.label)}</b> <span class="cap">${ADM.esc(c.field)}</span><div>${ADM.esc(c.before || '空')} → ${ADM.esc(c.after || '空')}</div><div class="cap">${ADM.esc(c.at)}</div></div>`).join('');
  }

  function supplierFields(s) {
    const n = ADM.norm(s);
    const dl = [['dl.lead', '标准交期', 'lead'], ['dl.warranty', '质保期', 'warranty'], ['dl.resp', '售后响应', 'resp'], ['dl.trial', '试机 / 打样', 'trial'], ['dl.pay', '付款方式', 'pay'], ['dl.install', '安装调试', 'install']];
    let html = `<div class="form-grid"><p class="cap">编号 ${n.id}。保存时只记录发生变化的字段。</p>`;
    html += fld('上架状态', 'status', n.status, {kind:'status'});
    html += '<div class="gh">公司</div>';
    html += fld('公司名称', 'name', n.name, {req:true});
    html += fld('所在地', 'area', n.area, {kind:'area', req:true});
    html += catsBox(n.cats);
    html += fld('成立年数', 'years', n.years, {type:'number', hint:'前台卡片写成立 ' + (n.years || 0) + ' 年，展厅写 ' + (2026 - (Number(n.years) || 0)) + ' 年'});
    html += fld('人数', 'staff', n.staff, {type:'number', hint:'前台显示为 ' + ADM.staffRange(n.staff)});
    html += fld('简介', 'intro', n.intro, {kind:'ta', req:true, wide:true});
    html += '<div class="gh">认证</div>';
    html += fld('认证等级', 'lv', n.lv, {kind:'lv'});
    html += fld('最近核验月份', 'vat', n.vat, {type:'month', hint:'认证等级为 1 或 2 时，上架必填，格式 YYYY-MM'});
    html += '<div class="gh">交付与售后</div>';
    dl.forEach(pair => { html += fld(pair[1], pair[0], n.dl[pair[2]]); });
    html += '<div class="gh">服务标签 · 最多 3 条</div>';
    n.ser.forEach((v, i) => { html += fld('服务 ' + (i + 1), 'ser.' + i, v); });
    html += '<div class="gh">产品 · 最多 3 个</div>';
    n.prods.forEach((p, i) => {
      html += fld('产品 ' + (i + 1) + ' 名称', 'prods.' + i + '.name', p.name, {req:i === 0});
      html += fld('产品 ' + (i + 1) + ' 参数', 'prods.' + i + '.spec', p.spec);
    });
    html += '<div class="gh">案例 · 最多 3 条</div>';
    n.cases.forEach((c, i) => {
      html += fld('案例 ' + (i + 1), 'cases.' + i + '.t', c.t);
      html += fld('已运行年数', 'cases.' + i + '.yrs', c.yrs, {type:'number'});
      html += `<div class="field wide"><label class="check"><input type="checkbox" name="cases.${i}.cb" ${c.cb ? 'checked' : ''}>可回访</label></div>`;
    });
    html += '<div class="gh">参展 · 最多 3 条</div>';
    n.expo.forEach((e, i) => {
      html += fld('展会 ' + (i + 1) + ' 名称', 'expo.' + i + '.name', e.name);
      html += fld('年份', 'expo.' + i + '.year', e.year, {type:'number'});
      html += fld('展位', 'expo.' + i + '.booth', e.booth);
    });
    html += '<div class="gh">联系方式</div>';
    html += fld('联系人', 'contact.person', n.contact.person, {req:true});
    html += fld('电话', 'contact.phone', n.contact.phone, {req:true, hint:'上架时至少 8 位数字'});
    html += fld('微信号', 'contact.wechat', n.contact.wechat, {hint:'空则前台不显示复制微信'});
    html += '<div class="gh">视频</div>';
    html += fld('标题', 'video.title', n.video.title);
    html += fld('时长', 'video.dur', n.video.dur);
    html += fld('地址', 'video.url', n.video.url, {hint:'空则前台不展示视频区块，也不留占位', wide:true});
    html += '<div class="gh">字段变更</div>';
    html += changesHtml(n.id);
    html += '</div>';
    return html;
  }

  function readSupplier(form, id) {
    const v = name => {
      const el = form.elements[name];
      return el ? String(el.value).trim() : '';
    };
    const on = name => {
      const el = form.elements[name];
      return !!(el && el.checked);
    };
    return {
      id:Number(id),
      status:v('status'), name:v('name'), area:v('area'),
      cats:[...form.querySelectorAll('input[name="cats"]:checked')].map(x => x.value),
      years:v('years'), staff:v('staff'), lv:v('lv'), vat:v('vat'), intro:v('intro'),
      dl:{lead:v('dl.lead'), warranty:v('dl.warranty'), resp:v('dl.resp'), trial:v('dl.trial'), pay:v('dl.pay'), install:v('dl.install')},
      ser:[0, 1, 2].map(i => v('ser.' + i)),
      prods:[0, 1, 2].map(i => ({name:v('prods.' + i + '.name'), spec:v('prods.' + i + '.spec')})),
      cases:[0, 1, 2].map(i => ({t:v('cases.' + i + '.t'), yrs:v('cases.' + i + '.yrs'), cb:on('cases.' + i + '.cb')})),
      expo:[0, 1, 2].map(i => ({name:v('expo.' + i + '.name'), year:v('expo.' + i + '.year'), booth:v('expo.' + i + '.booth')})),
      contact:{person:v('contact.person'), phone:v('contact.phone'), wechat:v('contact.wechat')},
      video:{title:v('video.title'), dur:v('video.dur'), url:v('video.url')}
    };
  }

  function rangeBar() {
    const r = ADM.state.range;
    const chip = (v, t) => `<button type="button" class="${r === v ? 'on' : ''}" data-act="range" data-v="${v}">${t}</button>`;
    return `<div class="seg" role="group" aria-label="时间范围">${chip('today', '今天')}${chip('d7', '近 7 天')}${chip('d14', '近 14 天')}</div>`;
  }

  function kpis(wide) {
    const m = ADM.metrics();
    const items = [
      ['访客', m.uv, '打开过首页的人'],
      ['展厅访客', m.hallUv, '打开率 ' + ADM.pct(m.hallUv, m.uv)],
      ['有效联系', m.contactUv, '展厅内联系率 ' + ADM.pct(m.contactUv, m.hallUv)],
      ['入驻成功', m.joinSubmit, '完成率 ' + ADM.pct(m.joinSubmit, m.joinClickUv)]
    ];
    if (wide) items.splice(1, 0, ['打开次数', m.pv, '含重复打开']);
    return `<div class="metrics ${wide ? 'five' : ''}">${items.map(it => `<div class="kpi"><span class="cap">${it[0]}</span><b>${it[1]}</b><span class="cap">${it[2]}</span></div>`).join('')}</div>`;
  }

  function funnelHtml() {
    const f = ADM.metrics().funnel;
    const max = f[0].uv || 1;
    return f.map((step, i) => {
      const lost = i ? f[i - 1].uv - step.uv : 0;
      return `<div class="frow"><div class="fmeta"><b>${step.name}</b><span>${step.uv} 人${i ? ' · 上一步流失 ' + lost : ''}</span></div><div class="track"><i style="width:${Math.round(step.uv / max * 100)}%"></i></div></div>`;
    }).join('');
  }

  function judgeHtml() {
    const m = ADM.metrics();
    if (ADM.state.range !== 'd14') return '<p class="cap">判断线按 14 天设置，只在「近 14 天」下对照。今天和近 7 天只看趋势。</p>';
    const rows = [
      ['访客', m.uv + ' 人', '线是 30 人', m.uv >= 30],
      ['展厅打开率', ADM.pct(m.hallUv, m.uv), '线是 25%', m.uv ? m.hallUv / m.uv >= 0.25 : false],
      ['展厅内联系率', ADM.pct(m.contactUv, m.hallUv), '线是 8%', m.hallUv ? m.contactUv / m.hallUv >= 0.08 : false],
      ['有效入驻', m.joinSubmit + ' 份', '线是 5 份', m.joinSubmit >= 5]
    ];
    return `<section class="panel"><div class="sech"><h2 class="sec">14 天判断线</h2><span class="src">与前台 PRD 相同</span></div>${rows.map(r => `<div class="rowbtn" style="cursor:default"><span><b>${r[0]}</b><span class="cap" style="display:block">${r[2]}</span></span><span class="${r[3] ? 'pass' : 'fail'}">${r[1]} · ${r[3] ? '达到' : '未达到'}</span></div>`).join('')}</section>`;
  }

  function roiBox() {
    const r = ADM.roi();
    const txt = r.roi == null ? '无法计算' : Math.round(r.roi * 100) + '%';
    const max = Math.max(r.ret, r.cost, 1);
    return `<div class="kpi" style="margin:8px 0"><span class="cap">ROI</span><b>${txt}</b></div>
      <p class="mu">有效联系 ${r.contactUv} 人 × ${r.value} 元 = 回报 ${r.ret} 元</p>
      <p class="mu">推广花费 ${r.promo} 元 + 广告花费 ${r.ad} 元 = 总花费 ${r.cost} 元</p>
      ${r.roi == null ? '<p class="cap">还没有花费，ROI 无法计算。</p>' : ''}
      <div class="frow" style="margin-top:8px"><div class="fmeta"><b>回报</b><span>${r.ret} 元</span></div><div class="track"><i style="width:${Math.round(r.ret / max * 100)}%"></i></div></div>
      <div class="frow"><div class="fmeta"><b>花费</b><span>${r.cost} 元</span></div><div class="track"><i style="width:${Math.round(r.cost / max * 100)}%"></i></div></div>`;
  }

  function roiCard() {
    const r = ADM.roi();
    return `<section class="panel"><div class="sech"><h2 class="sec">ROI</h2><span class="src">按有效联系估算</span></div>
      <div class="kpis">
        <div class="field"><label>本期推广花费</label><input data-live="spend" type="number" min="0" value="${r.promo}"></div>
        <div class="field"><label>单次联系估值</label><input data-live="value" type="number" min="0" value="${r.value}"></div>
      </div>
      <div id="roi-box">${roiBox()}</div>
      <p class="cap">广告总开关关闭时，广告花费按 0。这是市场测试估值，不是财务利润。</p>
    </section>`;
  }

  function stayBars() {
    const rows = ADM.metrics().stay;
    const max = Math.max.apply(null, rows.map(r => r.sec).concat(1));
    return rows.map(r => `<div class="frow"><div class="fmeta"><b>${r.name}</b><span>平均 ${r.sec} 秒 · ${r.uv} 人到达</span></div><div class="track"><i style="width:${Math.round(r.sec / max * 100)}%"></i></div></div>`).join('');
  }

  function dropList() {
    return ADM.metrics().drops.slice().sort((a, b) => b.lost - a.lost).map(d => {
      const rate = d.arrive ? Math.round(d.lost / d.arrive * 1000) / 10 : 0;
      return `<button type="button" class="rowbtn" data-act="drop" data-id="${d.id}"><span><b>${ADM.esc(d.name)}</b><span class="cap" style="display:block">到达 ${d.arrive} · 流失 ${d.lost}</span></span><span>${rate}%</span></button>`;
    }).join('');
  }

  function dropDetail(id) {
    const d = ADM.metrics().drops.find(x => x.id === id);
    if (!d) return '';
    const ss = ADM.dropSessions(id);
    const rate = d.arrive ? Math.round(d.lost / d.arrive * 1000) / 10 : 0;
    const sample = ADM.state.remote ? '下面是这个时间范围里，停在这一步的会话。' : '下面是近 14 天的会话样例，用来看路径字段。';
    return `<h2 class="sec" style="margin-top:12px">${ADM.esc(d.name)}</h2>
      <p class="mu">到达 ${d.arrive}，流失 ${d.lost}，流失率 ${rate}%。${ADM.esc(d.note)}</p>
      <p class="cap">${sample}</p>
      ${ss.map(s => `<div class="chg"><b>${ADM.esc(s.visitor)}</b> <span class="cap">${ADM.esc(s.session)}</span><div>${ADM.esc(s.path)}</div><div class="cap">最后一步 ${ADM.esc(s.last)} · ${ADM.esc(s.result)}</div></div>`).join('')}`;
  }

  function propsText(p) {
    const keys = Object.keys(p || {});
    if (!keys.length) return '无';
    return keys.map(k => k + '=' + p[k]).join('，');
  }

  function eventsBlock() {
    const list = ADM.visibleEvents();
    const filters = [['all', '全部'], ['stay', '停留 / 离开'], ['contact', '展厅与联系'], ['join', '入驻']];
    const chips = `<div class="seg" role="group" aria-label="事件类型">${filters.map(f => `<button type="button" class="${ADM.state.eventFilter === f[0] ? 'on' : ''}" data-act="ef" data-v="${f[0]}">${f[1]}</button>`).join('')}</div>`;
    const note = ADM.state.remote
      ? '<p class="cap">下面是这个区间里的事件。漏斗按访客去重，条数不一定等于人数。</p>'
      : '<p class="cap">抽样用来核对字段。漏斗是汇总，条数不会等于抽样。</p>';
    const rows = list.map(e => `<tr><td>${e.ts}</td><td>${e.visitor}</td><td>${e.session}</td><td>${e.type}</td><td>${e.step}</td><td class="num">${e.ms}</td><td>${e.supplierId || '—'}</td><td class="props">${ADM.esc(propsText(e.props))}</td></tr>`).join('');
    return `<div class="toolbar">${chips}${note}</div><div class="table-wrap"><table><thead><tr><th>时间</th><th>访客</th><th>会话</th><th>事件</th><th>步骤</th><th>毫秒</th><th>厂家</th><th>props</th></tr></thead><tbody>${rows || '<tr><td colspan="8">这个筛选下没有事件。</td></tr>'}</tbody></table></div>`;
  }

  function leadTag(status) {
    const cls = status === 'pending' ? 'warn' : status === 'rejected' ? 'bad' : status === 'drafted' ? 'ok' : '';
    return `<span class="tag ${cls}">${ADM.LEAD_STATUS[status]}</span>`;
  }

  function leadTable() {
    return `<div class="table-wrap"><table><thead><tr><th>时间</th><th>公司</th><th>设备</th><th>地区</th><th>电话</th><th>状态</th></tr></thead><tbody>${ADM.state.leads.map(l => `<tr class="clk" data-act="lead" data-id="${l.id}"><td>${ADM.esc(l.time)}</td><td>${ADM.esc(l.company)}</td><td>${ADM.esc(l.cat)}</td><td>${ADM.esc(l.area)}</td><td>${ADM.esc(l.phone)}</td><td>${leadTag(l.status)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function supplierTable() {
    return `<div class="table-wrap"><table><thead><tr><th>编号</th><th>公司</th><th>地区</th><th>认证</th><th>状态</th><th>展厅访客</th><th>联系</th></tr></thead><tbody>${ADM.state.suppliers.map(s => {
      const st = ADM.stat(s.id);
      const tag = s.status === 'published' ? '<span class="tag ok">已上架</span>' : '<span class="tag">草稿</span>';
      return `<tr class="clk" data-act="supplier" data-id="${s.id}"><td class="num">${s.id}</td><td>${ADM.esc(s.name)}</td><td>${ADM.esc(s.area)}</td><td>${ADM.lvName(s.lv)}</td><td>${tag}</td><td class="num">${st.hall}</td><td class="num">${st.contact}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }

  function adField(label, slot, key, value, type, wide) {
    const max = slot === 'sponsor' && key === 'brand' ? ' maxlength="12"' : '';
    return `<div class="field${wide ? ' wide' : ''}"><label>${label}</label><input data-adfield="${slot}.${key}" type="${type || 'text'}" value="${ADM.esc(value)}"${max}></div>`;
  }

  function preview() {
    const ads = ADM.state.ads;
    const pin = ADM.state.suppliers.find(x => String(x.id) === String(ads.pin.supplierId));
    const row = (on, inner) => `<div class="mini ${on ? 'on' : ''}">${inner}</div>`;
    const feedOn = ads.master && ads.feed.on && ADM.slotReady('feed');
    const pinOn = ads.master && ads.pin.on && ADM.slotReady('pin');
    const spOn = ads.master && ads.sponsor.on && ADM.slotReady('sponsor');
    return row(spOn, `<div class="cap">头部冠名 · ${ADM.slotState('sponsor')}</div><div class="preview-line">${ADM.esc(ads.sponsor.brand || '冠名名称')} · 紧固件设备通</div>`)
      + row(pinOn, `<div class="cap">置顶 · ${ADM.slotState('pin')}</div><div class="preview-line"><span class="tag">置顶</span> ${ADM.esc(pin ? pin.name : '未选择厂家')}</div>`)
      + row(feedOn, `<div class="cap">信息流 · 每 ${ADM.esc(ads.feed.every)} 家 · ${ADM.slotState('feed')}</div><div class="preview-line"><span class="tag">广告</span> <b>${ADM.esc(ads.feed.title || '广告标题')}</b><span class="mu">${ADM.esc(ads.feed.body || ads.feed.advertiser || '一句说明')}</span></div>`);
  }

  function adsBlock() {
    const a = ADM.state.ads;
    const sw = (label, sub, key) => {
      const on = key === 'master' ? a.master : a[key].on;
      const attr = key === 'master' ? 'data-switch="master"' : `data-switch="${key}"`;
      return `<label class="swrow"><span><b>${label}</b><span class="cap">${sub}</span></span><input type="checkbox" class="swi" ${attr} ${on ? 'checked' : ''}></label>`;
    };
    const every = [3, 5, 8].map(n => `<option value="${n}" ${String(a.feed.every) === String(n) ? 'selected' : ''}>${n}</option>`).join('');
    const pins = ['<option value="">请选择已上架厂家</option>'].concat(ADM.state.suppliers.filter(s => s.status === 'published').map(s => `<option value="${s.id}" ${String(a.pin.supplierId) === String(s.id) ? 'selected' : ''}>${ADM.esc(s.name)}</option>`)).join('');
    return `<section class="panel">${sw('广告总开关', '关闭时三种广告都不会出现在前台', 'master')}
      <p class="cap">前期保持关闭。位置可以先填好，总开关关闭时前台仍然不展示、不占位。</p></section>
      <div class="adgrid">
      <section class="panel"><h2 class="sec">信息流广告</h2>${sw('开启信息流', '插在首页厂家卡片之间，角标为「广告」', 'feed')}
        <div class="form-grid"><div class="field"><label>每隔几家插入</label><select data-adfield="feed.every">${every}</select></div>
        ${adField('广告主', 'feed', 'advertiser', a.feed.advertiser)}
        ${adField('标题', 'feed', 'title', a.feed.title, 'text', true)}
        ${adField('一句说明', 'feed', 'body', a.feed.body, 'text', true)}
        ${adField('链接', 'feed', 'link', a.feed.link, 'text', true)}
        ${adField('开始日期', 'feed', 'start', a.feed.start, 'date')}
        ${adField('结束日期', 'feed', 'end', a.feed.end, 'date')}
        ${adField('花费（元）', 'feed', 'spend', a.feed.spend, 'number')}</div></section>
      <section class="panel"><h2 class="sec">置顶广告</h2>${sw('开启置顶', '放在列表第一条前，不改变其余厂家的认证排序', 'pin')}
        <div class="form-grid"><div class="field wide"><label>置顶厂家</label><select data-adfield="pin.supplierId">${pins}</select></div>
        ${adField('开始日期', 'pin', 'start', a.pin.start, 'date')}
        ${adField('结束日期', 'pin', 'end', a.pin.end, 'date')}
        ${adField('花费（元）', 'pin', 'spend', a.pin.spend, 'number')}</div></section>
      <section class="panel"><h2 class="sec">头部冠名</h2>${sw('开启冠名', '顶栏显示「冠名名称 · 紧固件设备通」', 'sponsor')}
        <div class="form-grid">${adField('冠名名称', 'sponsor', 'brand', a.sponsor.brand, 'text', true)}
        ${adField('链接', 'sponsor', 'link', a.sponsor.link, 'text', true)}
        ${adField('开始日期', 'sponsor', 'start', a.sponsor.start, 'date')}
        ${adField('结束日期', 'sponsor', 'end', a.sponsor.end, 'date')}
        ${adField('花费（元）', 'sponsor', 'spend', a.sponsor.spend, 'number')}</div>
        <p class="cap">冠名最多 12 个字。品牌名保留。</p></section>
      </div>
      <section class="panel"><div class="sech"><h2 class="sec">前台位置预览</h2><span class="src">默认关闭</span></div><div id="ad-preview">${preview()}</div>
        <p class="cap" style="margin-top:8px">开启后这里只做预览。当前前台页面还没有接入广告，访客看不到。</p></section>`;
  }

  function leadBody(l) {
    const rows = [['公司名称', 'company'], ['设备类型', 'cat'], ['所在地', 'area'], ['简介', 'intro'], ['产品 1', 'prod1'], ['产品 2', 'prod2'], ['产品 3', 'prod3'], ['联系人', 'person'], ['电话', 'phone'], ['微信', 'wechat'], ['成立年份 / 人数', 'scale'], ['案例原文', 'cases'], ['参展原文', 'expo'], ['标准交期', 'leadTime'], ['质保期', 'warranty'], ['售后响应', 'resp']];
    return `<p class="cap">${ADM.esc(l.time)} · ${ADM.LEAD_STATUS[l.status]} · 同意公开 ${l.consent ? '是' : '否'}</p>` +
      rows.map(r => `<div class="chg"><span class="cap">${r[0]} · ${r[1]}</span><div>${ADM.esc(l[r[1]] || '空')}</div></div>`).join('') +
      `<div class="actions">
        <button type="button" class="btn sm sec2" data-act="lead-status" data-id="${l.id}" data-status="contacted">标记已联系</button>
        <button type="button" class="btn sm sec2" data-act="lead-status" data-id="${l.id}" data-status="rejected">驳回</button>
        <button type="button" class="btn sm" data-act="draft" data-id="${l.id}">${l.supplierId ? '打开草稿' : '生成展厅草稿'}</button>
      </div><p class="cap" style="margin-top:8px">生成草稿后仍要逐项确认。认证默认为未经核验，状态是草稿。</p>`;
  }

  function enPublic(maker) {
    return ADM.state.suppliers.some(s => s.status === 'published' && Number(s.id) === Number(maker.supplierId) && s.name === maker.legalName);
  }

  function blankEnMaker() {
    const cats = ADM.state.enCatalog && ADM.state.enCatalog.categories || [];
    return {slug:'', supplierId:0, legalName:'', enName:'', nameNote:'', category:cats[0] ? cats[0].slug : '', city:'', address:'', intro:'', products:[]};
  }

  function enLinkOptions(maker) {
    const pubs = ADM.state.suppliers.filter(s => s.status === 'published');
    const current = maker.supplierId ? String(maker.supplierId) + '\t' + maker.legalName : '';
    const opts = pubs.map(s => {
      const value = String(s.id) + '\t' + s.name;
      return `<option value="${ADM.esc(value)}" ${value === current ? 'selected' : ''}>${ADM.esc(s.id + ' ' + s.name)}</option>`;
    });
    if (current && !pubs.some(s => Number(s.id) === Number(maker.supplierId) && s.name === maker.legalName)) {
      opts.unshift(`<option value="${ADM.esc(current)}" selected>${ADM.esc(maker.supplierId + ' ' + maker.legalName + '（中文站未按此名称上架）')}</option>`);
    }
    if (!current) opts.unshift('<option value="">选择中文站已上架的厂家</option>');
    return opts.join('');
  }

  function englishTable() {
    const cat = ADM.state.enCatalog;
    if (!cat) return '<div class="note"><b>英文内容还没有加载</b><div class="cap">从服务器打开这个后台后再编辑。</div></div>';
    const rows = cat.makers || [];
    const label = slug => {
      const found = (cat.categories || []).find(c => c.slug === slug);
      return found ? found.nav : slug;
    };
    const body = rows.map(m => `<tr><td>${ADM.esc(m.enName)}</td><td>${ADM.esc(m.legalName)}</td><td>${ADM.esc(label(m.category))}</td><td>${enPublic(m) ? '<span class="tag ok">公开</span>' : '<span class="tag warn">未公开</span>'}</td><td><button type="button" class="btn sm sec2" data-act="en-edit" data-slug="${ADM.esc(m.slug)}">编辑</button></td></tr>`).join('');
    return `<div class="table-wrap"><table><thead><tr><th>英文名称</th><th>中文法定名称</th><th>栏目</th><th>英文页</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function englishPagesForm() {
    const cat = ADM.state.enCatalog;
    if (!cat) return '';
    const home = cat.home || {};
    const steps = (cat.steps || []).map((s, i) => `<div class="field"><label>步骤 ${i + 1} 标题</label><input name="stepTitle${i}" value="${ADM.esc(s.title)}"></div><div class="field wide"><label>步骤 ${i + 1} 说明</label><textarea name="stepText${i}" rows="2">${ADM.esc(s.text)}</textarea></div>`).join('');
    const cats = (cat.categories || []).map(c => {
      const faqs = (c.faq || []).map((f, i) => `<div class="field"><label>问 ${i + 1}</label><input name="faqQ_${ADM.esc(c.slug)}_${i}" value="${ADM.esc(f.q)}"></div><div class="field wide"><label>答 ${i + 1}</label><textarea name="faqA_${ADM.esc(c.slug)}_${i}" rows="2">${ADM.esc(f.a)}</textarea></div>`).join('');
      return `<h3 class="sec">${ADM.esc(c.nav)}</h3><div class="form-grid">
        <div class="field wide"><label>栏目标题</label><input name="title_${ADM.esc(c.slug)}" value="${ADM.esc(c.title)}"></div>
        <div class="field wide"><label>搜索摘要</label><textarea name="description_${ADM.esc(c.slug)}" rows="2">${ADM.esc(c.description)}</textarea></div>
        <div class="field wide"><label>页面大标题</label><input name="h1_${ADM.esc(c.slug)}" value="${ADM.esc(c.h1)}"></div>
        <div class="field wide"><label>导语</label><textarea name="lede_${ADM.esc(c.slug)}" rows="2">${ADM.esc(c.lede)}</textarea></div>
        <div class="field wide"><label>正文</label><textarea name="paragraphs_${ADM.esc(c.slug)}" rows="6">${ADM.esc((c.paragraphs || []).join('\n\n'))}</textarea><div class="cap">段落之间空一行。</div></div>
        ${faqs}
      </div>`;
    }).join('');
    return `<form id="en-pages" class="sheet-form"><div class="form-grid">
      <div class="field wide"><label>首页标题</label><input name="homeTitle" value="${ADM.esc(home.title)}"></div>
      <div class="field wide"><label>首页搜索摘要</label><textarea name="homeDescription" rows="2">${ADM.esc(home.description)}</textarea></div>
      <div class="field wide"><label>首页大标题</label><input name="homeH1" value="${ADM.esc(home.h1)}"></div>
      <div class="field wide"><label>首页导语</label><textarea name="homeLede" rows="2">${ADM.esc(home.lede)}</textarea></div>
      ${steps}
    </div>${cats}<div class="sact"><button class="btn">保存页面文案</button></div></form>`;
  }

  function englishPage() {
    if (!ADM.state.remote) return '<div class="note"><b>英文内容只在服务器后台里编辑</b></div>';
    return `<div class="note"><b>这里只改英文站</b><div class="cap">英文名称、介绍和参数存在单独的英文名单里，不会写进中文厂家资料。英文页要公开，中文站里还要有同一编号、同一法定名称，并且已上架。电话不会出现在英文页上。</div></div>
      <div class="sech"><h2 class="sec">英文厂家</h2><button type="button" class="btn sm" data-act="en-new">新增</button></div>
      ${englishTable()}
      <section class="panel" style="margin-top:16px"><div class="sech"><h2 class="sec">页面文案</h2></div>${englishPagesForm()}</section>`;
  }

  function enMakerFields(maker, isNew) {
    const cat = ADM.state.enCatalog;
    const cats = ((cat && cat.categories) || []).map(c => `<option value="${ADM.esc(c.slug)}" ${c.slug === maker.category ? 'selected' : ''}>${ADM.esc(c.nav)}</option>`).join('');
    const prods = (maker.products || []).slice(0, 6);
    while (prods.length < 6) prods.push({name:'', spec:''});
    const rows = prods.map(p => `<div class="field"><label>产品</label><input name="prodName" value="${ADM.esc(p.name)}"></div><div class="field"><label>参数，没有就留空</label><input name="prodSpec" value="${ADM.esc(p.spec)}"></div>`).join('');
    const slug = isNew
      ? '<div class="field"><label>英文网址 <i>*</i></label><input name="slug" value="" placeholder="如 ningbo-mill" maxlength="40"><div class="cap">小写字母、数字和短横线。保存后地址不再改。</div></div>'
      : `<div class="field"><label>英文网址</label><input name="slug" value="${ADM.esc(maker.slug)}" readonly></div>`;
    return `<input type="hidden" name="originalSlug" value="${isNew ? '' : ADM.esc(maker.slug)}">
      ${slug}
      <div class="field wide"><label>对应中文厂家 <i>*</i></label><select name="link">${enLinkOptions(maker)}</select><div class="cap">只用编号和法定名称做对照。中文站的简介、电话不会复制过来。</div></div>
      <div class="field wide"><label>英文名称 <i>*</i></label><input name="enName" value="${ADM.esc(maker.enName)}"></div>
      <div class="field wide"><label>名称说明</label><input name="nameNote" value="${ADM.esc(maker.nameNote)}" placeholder="如 Registered English name."></div>
      <div class="field"><label>栏目</label><select name="category">${cats}</select></div>
      <div class="field"><label>城市</label><input name="city" value="${ADM.esc(maker.city)}"></div>
      <div class="field wide"><label>地址</label><input name="address" value="${ADM.esc(maker.address)}"></div>
      <div class="field wide"><label>英文介绍 <i>*</i></label><textarea name="intro" rows="4">${ADM.esc(maker.intro)}</textarea></div>
      ${rows}`;
  }

  function wrapLayer(title, inner) {
    const head = `<div class="stop"><div class="st">${ADM.esc(title)}</div><button type="button" class="btn ghost icon" data-act="close" aria-label="关闭">×</button></div>`;
    return `<div class="ov sideways"><aside class="drawer">${head}${inner}</aside></div>`;
  }

  function focusHtml(mode) {
    const f = ADM.state.focus;
    if (!f || (mode === 'b' && f.kind === 'drop')) return '';
    if (f.kind === 'supplier') {
      const s = ADM.state.suppliers.find(x => x.id === f.id);
      if (!s) return '';
      return wrapLayer(s.name, `<form id="sf" data-id="${s.id}" class="sheet-form"><div class="sbody">${supplierFields(s)}</div><div class="sact"><button class="btn">保存字段</button></div></form>`);
    }
    if (f.kind === 'lead') {
      const l = ADM.state.leads.find(x => x.id === f.id);
      if (!l) return '';
      return wrapLayer(l.company, `<div class="sheet-form"><div class="sbody">${leadBody(l)}</div></div>`);
    }
    if (f.kind === 'inquiry') {
      const q = (ADM.state.inquiries || []).find(x => x.id === f.id);
      if (!q) return '';
      return wrapLayer(q.company || q.id, `<div class="sheet-form"><div class="sbody">${inquiryBody(q)}</div></div>`);
    }
    if (f.kind === 'en-maker') {
      const cat = ADM.state.enCatalog;
      const existing = f.slug && cat ? cat.makers.find(m => m.slug === f.slug) : null;
      if (f.slug && !existing) return '';
      const maker = existing || blankEnMaker();
      const remove = existing ? `<button type="button" class="btn sm sec2" data-act="en-remove" data-slug="${ADM.esc(existing.slug)}">从英文站移除</button>` : '';
      return wrapLayer(existing ? existing.enName : '新增英文厂家', `<form id="en-maker" class="sheet-form"><div class="sbody"><div class="form-grid">${enMakerFields(maker, !existing)}</div><p class="cap">未公开时，英文页不会出现这家。移除只影响英文站。</p></div><div class="sact"><button class="btn">保存英文资料</button>${remove}</div></form>`);
    }
    if (f.kind === 'drop') return wrapLayer('流失', `<div class="sheet-form"><div class="sbody">${dropDetail(f.id)}</div></div>`);
    return '';
  }

  function inquiryTag(status) {
    if (status === 'contacted') return '<span class="tag ok">已联系</span>';
    if (status === 'closed') return '<span class="tag">已关闭</span>';
    return '<span class="tag warn">未处理</span>';
  }

  function inquiryTable() {
    const rows = ADM.state.inquiries || [];
    if (!rows.length) return '<div class="note"><b>还没有英文询盘</b><div class="cap">英文站的报价请求会出现在这里。厂家电话不会出现在英文页上。</div></div>';
    return `<div class="table-wrap"><table><thead><tr><th>时间</th><th>公司</th><th>邮箱</th><th>设备或零件</th><th>厂家</th><th>状态</th></tr></thead><tbody>${rows.map(q => `<tr class="clk" data-act="inquiry" data-id="${ADM.esc(q.id)}"><td>${ADM.esc(q.at || '')}</td><td>${ADM.esc(q.company)}</td><td>${ADM.esc(q.email)}</td><td>${ADM.esc(q.product)}</td><td>${ADM.esc(q.makerName || q.categorySlug || '')}</td><td>${inquiryTag(q.status)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function inquiryBody(q) {
    const lines = [
      ['编号', q.id], ['时间', q.at], ['姓名', q.name], ['公司', q.company], ['邮箱', q.email], ['电话', q.phone || '未留'],
      ['零件或设备', q.product], ['用量', q.volume || '未留'], ['厂家', q.makerName || '未指定'], ['中文名', q.legalName || ''],
      ['类目', q.categorySlug || ''], ['页面', q.page || '']
    ];
    const fields = lines.map(pair => `<div class="field"><label>${pair[0]}</label><div>${ADM.esc(pair[1] || '')}</div></div>`).join('');
    const msg = `<div class="field"><label>留言</label><div style="white-space:pre-wrap">${ADM.esc(q.message || '无')}</div></div>`;
    const act = q.status === 'new'
      ? `<div class="actions"><button type="button" class="btn sm" data-act="inquiry-status" data-id="${ADM.esc(q.id)}" data-status="contacted">标记已联系</button></div>`
      : '';
    return fields + msg + act + '<p class="cap" style="margin-top:8px">买家邮箱先留在这里。你决定介绍之后，再告诉厂家。</p>';
  }

  function homeA() {
    const w = ADM.worst();
    const rate = w.arrive ? Math.round(w.lost / w.arrive * 100) : 0;
    const n = ADM.pendingLeads();
    const note = n
      ? `<div class="note warn"><div><b>${n} 条入驻待联系</b><div class="cap">先处理线索，再看这个区间的数。</div></div><button type="button" class="btn sm" data-act="view" data-v="leads">去处理</button></div>`
      : '<div class="note"><b>没有待联系的入驻</b></div>';
    const more = w.id ? `<button type="button" class="btn sm sec2" data-act="drop" data-id="${ADM.esc(w.id)}">看这些会话</button>` : '';
    return `${note}${kpis(false)}<div class="grid2"><section class="panel"><div class="sech"><h2 class="sec">转化</h2></div>${funnelHtml()}</section>${roiCard()}</div><div class="grid2">${judgeHtml()}<section class="panel"><div class="sech"><h2 class="sec">流失最多</h2></div><b>${ADM.esc(w.name)}</b><p class="mu">到达 ${w.arrive}，离开 ${w.lost}，占 ${rate}%。${ADM.esc(w.note)}</p>${more}</section></div>`;
  }

  function homeB() {
    const show = ADM.state.focus && ADM.state.focus.kind === 'drop' ? dropDetail(ADM.state.focus.id) : '';
    return `${judgeHtml()}${kpis(true)}
      <div class="grid2"><section class="panel"><div class="sech"><h2 class="sec">买家漏斗</h2></div>${funnelHtml()}</section>${roiCard()}</div>
      <div class="grid2"><section class="panel"><div class="sech"><h2 class="sec">停留</h2></div>${stayBars()}</section><section class="panel"><div class="sech"><h2 class="sec">流失</h2></div>${dropList()}${show}</section></div>`;
  }

  function loginHtml() {
    const hint = ADM.state.remote ? '密码保存在服务器，不写在这个页面上。' : '演示账号 admin / 123456。正式环境密码不写在页面上。';
    return `<main class="login-screen"><form id="login" class="login-card"><div class="brand">紧固件设备通</div><h1>运营登录</h1><p class="mu">登录后处理线索，并看访客、转化和 ROI。</p><div class="field"><label>账号</label><input name="account" autocomplete="username" required></div><div class="field"><label>密码</label><input name="password" type="password" autocomplete="current-password" required></div><button class="btn block">进入后台</button><p class="cap">${hint}</p></form></main>`;
  }

  function shell(mode, body) {
    const v = ADM.state.view;
    const titles = {home:'总览', leads:'线索', inquiries:'英文询盘', suppliers:'厂家', english:'英文站点', events:'埋点', ads:'广告'};
    const n = ADM.pendingLeads();
    const qn = ADM.newInquiries();
    const items = [['home', '总览', ''], ['leads', '线索', n ? String(n) : ''], ['inquiries', '英文询盘', qn ? String(qn) : ''], ['suppliers', '厂家', ''], ['english', '英文站点', ''], ['events', '埋点', ''], ['ads', '广告', '']];
    const label = mode === 'a' ? '先处理线索，再看数' : '对照 14 天的数';
    const showRange = v !== 'ads' && v !== 'leads' && v !== 'inquiries' && v !== 'english';
    const cap = ADM.state.remote ? '改动会写入本机数据。广告在新库里默认关闭。' : '演示数据，刷新后恢复。广告默认关闭。';
    return `<div class="app"><aside class="side"><div class="side-h"><b class="brand">紧固件设备通</b><div class="cap">${label}</div></div><nav>${items.map(it => `<button type="button" class="navbtn ${v === it[0] ? 'on' : ''}" data-act="view" data-v="${it[0]}"><span>${it[1]}</span>${it[2] ? `<span class="count">${it[2]}</span>` : ''}</button>`).join('')}</nav><button type="button" class="btn ghost" data-act="logout">退出</button></aside><section class="main"><div class="head"><div><h1>${titles[v]}</h1><div class="cap">${cap}</div></div>${showRange ? rangeBar() : ''}</div>${body}</section></div>${focusHtml(mode)}`;
  }

  function pageA() {
    const v = ADM.state.view;
    let body = '';
    if (v === 'home') body = homeA();
    else if (v === 'leads') body = leadTable();
    else if (v === 'inquiries') body = inquiryTable();
    else if (v === 'suppliers') body = supplierTable();
    else if (v === 'english') body = englishPage();
    else if (v === 'events') body = `<div class="grid2"><section class="panel"><div class="sech"><h2 class="sec">停留</h2></div>${stayBars()}</section><section class="panel"><div class="sech"><h2 class="sec">流失</h2></div>${dropList()}</section></div>${eventsBlock()}`;
    else body = adsBlock();
    return shell('a', body);
  }

  function pageB() {
    const v = ADM.state.view;
    let body = '';
    if (v === 'home') body = homeB();
    else if (v === 'leads') body = leadTable();
    else if (v === 'inquiries') body = inquiryTable();
    else if (v === 'suppliers') body = supplierTable();
    else if (v === 'english') body = englishPage();
    else if (v === 'events') {
      const show = ADM.state.focus && ADM.state.focus.kind === 'drop' ? dropDetail(ADM.state.focus.id) : '';
      body = `<div class="grid2"><section class="panel"><div class="sech"><h2 class="sec">停留</h2></div>${stayBars()}</section><section class="panel"><div class="sech"><h2 class="sec">流失</h2></div>${dropList()}${show}</section></div>${eventsBlock()}`;
    } else body = adsBlock();
    return shell('b', body);
  }

  function onClick(e) {
    const t = e.target.closest('[data-act]');
    if (t) {
      const act = t.dataset.act;
      if (act === 'logout') {
        Promise.resolve(ADM.logout()).then(function () { repaint(); }, function () { repaint(); });
        return;
      }
      if (act === 'inquiry-status') {
        Promise.resolve(ADM.setInquiryStatus(t.dataset.id, t.dataset.status)).then(function (res) {
          if (res && res.ok === false) toast(res.error || '更新失败');
          else toast('询盘状态已更新');
          repaint();
        });
        return;
      }
      if (act === 'lead-status') {
        Promise.resolve(ADM.setLeadStatus(t.dataset.id, t.dataset.status)).then(function (res) {
          if (res && res.ok === false) toast(res.error || '更新失败');
          else toast('线索状态已更新');
          repaint();
        });
        return;
      }
      if (act === 'draft') {
        const lead = ADM.state.leads.find(l => l.id === t.dataset.id);
        const existed = !!(lead && lead.supplierId);
        Promise.resolve(ADM.draftFromLead(t.dataset.id)).then(function (id) {
          if (ADM.state.remote && !id) { toast('没有生成草稿'); repaint(); return; }
          ADM.state.focus = {kind:'supplier', id:id};
          toast(existed ? '继续编辑这份草稿' : '已按字段生成草稿，确认后再上架');
          repaint();
        });
        return;
      }
      if (act === 'en-edit') { ADM.state.focus = {kind:'en-maker', slug:t.dataset.slug}; repaint(); return; }
      if (act === 'en-new') { ADM.state.focus = {kind:'en-maker', slug:''}; repaint(); return; }
      if (act === 'en-remove') {
        Promise.resolve(ADM.removeEnMaker(t.dataset.slug)).then(function (res) {
          if (!res || res.ok === false) toast((res && res.error) || '移除失败');
          else { ADM.state.focus = null; toast('已从英文站移除'); }
          repaint();
        });
        return;
      }
      if (act === 'view') { ADM.state.view = t.dataset.v; ADM.state.focus = null; }
      else if (act === 'range') ADM.state.range = t.dataset.v;
      else if (act === 'supplier') ADM.state.focus = {kind:'supplier', id:Number(t.dataset.id)};
      else if (act === 'lead') ADM.state.focus = {kind:'lead', id:t.dataset.id};
      else if (act === 'inquiry') ADM.state.focus = {kind:'inquiry', id:t.dataset.id};
      else if (act === 'close') ADM.state.focus = null;
      else if (act === 'drop') ADM.state.focus = {kind:'drop', id:t.dataset.id};
      else if (act === 'ef') ADM.state.eventFilter = t.dataset.v;
      else return;
      repaint();
      return;
    }
    if (e.target.classList && e.target.classList.contains('ov')) {
      ADM.state.focus = null;
      repaint();
    }
  }

  function onSubmit(e) {
    if (e.target.id === 'login') {
      e.preventDefault();
      const acc = e.target.account.value.trim();
      const pass = e.target.password.value;
      if (ADM.state.remote) {
        ADM.login(acc, pass).then(function (res) {
          if (!res.ok) { toast(res.error || '账号或密码不正确'); return; }
          ADM.state.view = 'home';
          repaint();
        }).catch(function () { toast('登录失败'); });
        return;
      }
      // 直接打开文件时才核对这组演示账号。从本机服务进入时走服务器会话，页面上不显示密码。
      if (acc === 'admin' && pass === '123456') {
        ADM.state.authed = true;
        ADM.state.view = 'home';
        repaint();
      } else toast('账号或密码不正确');
      return;
    }
    if (e.target.id === 'en-maker') {
      e.preventDefault();
      const form = e.target;
      const link = String(form.link.value || '');
      const cut = link.indexOf('\t');
      const names = Array.prototype.map.call(form.querySelectorAll('[name=prodName]'), function (el) { return el.value; });
      const specs = Array.prototype.map.call(form.querySelectorAll('[name=prodSpec]'), function (el) { return el.value; });
      const body = {
        originalSlug:form.originalSlug.value,
        slug:form.slug.value,
        supplierId:cut < 0 ? 0 : Number(link.slice(0, cut)),
        legalName:cut < 0 ? '' : link.slice(cut + 1),
        enName:form.enName.value,
        nameNote:form.nameNote.value,
        category:form.category.value,
        city:form.city.value,
        address:form.address.value,
        intro:form.intro.value,
        products:names.map(function (name, i) { return {name:name, spec:specs[i] || ''}; }).filter(function (p) { return String(p.name || '').trim(); })
      };
      Promise.resolve(ADM.saveEnMaker(body)).then(function (res) {
        if (!res || res.ok === false) { toast((res && res.error) || '保存失败'); return; }
        ADM.state.focus = null;
        toast('英文资料已保存');
        repaint();
      }).catch(function () { toast('保存失败'); });
      return;
    }
    if (e.target.id === 'en-pages') {
      e.preventDefault();
      const form = e.target;
      const cat = ADM.state.enCatalog;
      if (!cat) return;
      const val = name => (form.elements[name] && form.elements[name].value) || '';
      const body = {
        home:{title:val('homeTitle'), description:val('homeDescription'), h1:val('homeH1'), lede:val('homeLede')},
        steps:(cat.steps || []).map(function (s, i) { return {title:val('stepTitle' + i), text:val('stepText' + i)}; }),
        categories:(cat.categories || []).map(function (c) {
          return {
            slug:c.slug,
            title:val('title_' + c.slug),
            description:val('description_' + c.slug),
            h1:val('h1_' + c.slug),
            lede:val('lede_' + c.slug),
            paragraphs:val('paragraphs_' + c.slug).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean),
            faq:(c.faq || []).map(function (f, i) { return {q:val('faqQ_' + c.slug + '_' + i), a:val('faqA_' + c.slug + '_' + i)}; })
          };
        })
      };
      Promise.resolve(ADM.saveEnPages(body)).then(function (res) {
        if (!res || res.ok === false) { toast((res && res.error) || '保存失败'); return; }
        toast('页面文案已保存');
        repaint();
      }).catch(function () { toast('保存失败'); });
      return;
    }
    if (e.target.id === 'sf') {
      e.preventDefault();
      const next = readSupplier(e.target, e.target.dataset.id);
      Promise.resolve(ADM.saveSupplier(next)).then(function (res) {
        if (!res || !res.ok) { toast((res && res.error) || '保存失败'); return; }
        toast(res.diffs.length ? '已记录 ' + res.diffs.length + ' 个字段' : '没有字段变化');
        repaint();
      }).catch(function () { toast('保存失败'); });
    }
  }

  function onInput(e) {
    const t = e.target;
    if (t.dataset.live === 'spend') ADM.state.spend[ADM.state.range] = Number(t.value) || 0;
    else if (t.dataset.live === 'value') ADM.state.value = Number(t.value) || 0;
    else if (t.dataset.adfield) {
      const parts = t.dataset.adfield.split('.');
      ADM.state.ads[parts[0]][parts[1]] = t.value;
    } else return;
    if (t.dataset.live) ADM.persistSettings();
    if (t.dataset.adfield) ADM.persistAds();
    const box = document.getElementById('roi-box');
    if (box && t.dataset.live) box.innerHTML = roiBox();
    const pv = document.getElementById('ad-preview');
    if (pv && t.dataset.adfield) pv.innerHTML = preview();
  }

  function onChange(e) {
    const t = e.target;
    if (t.dataset.switch === 'master') { ADM.state.ads.master = t.checked; ADM.persistAds(); repaint(); }
    else if (t.dataset.switch) { ADM.state.ads[t.dataset.switch].on = t.checked; ADM.persistAds(); repaint(); }
    else if (t.dataset.adfield) onInput(e);
  }

  function start(mode) {
    const app = document.getElementById('app');
    repaint = function () {
      app.innerHTML = ADM.state.authed ? (mode === 'a' ? pageA() : pageB()) : loginHtml();
      const locking = ADM.state.authed && ADM.state.focus && !(mode === 'b' && ADM.state.focus.kind === 'drop');
      document.body.classList.toggle('lock', !!locking);
    };
    document.body.addEventListener('click', onClick);
    document.body.addEventListener('submit', onSubmit);
    document.body.addEventListener('input', onInput);
    document.body.addEventListener('change', onChange);
    const live = location.protocol === 'http:' || location.protocol === 'https:';
    if (live) {
      app.innerHTML = '<main class="login-screen"><p class="mu">正在连接后台…</p></main>';
      ADM.connect().then(repaint);
    } else {
      repaint();
    }
  }

  window.ADMUI = {start:start};
})();
