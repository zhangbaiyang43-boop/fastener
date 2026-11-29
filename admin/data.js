(function () {
  const CATS = ['冷镦/成型设备','搓丝/滚丝设备','热处理线','表面处理线','检测分选设备','包装计数设备','送料/上下料自动化','二次加工设备'];
  const AREAS = ['浙江(海盐/温州)','河北(永年)','广东(东莞)','江苏(昆山)','上海','其他'];
  const LEAD_STATUS = {pending:'待联系', contacted:'已联系', drafted:'已生成草稿', rejected:'已驳回'};

  function S(p) {
    return Object.assign({
      status:'published', lv:0, vat:'', ser:[], cases:[], expo:[],
      dl:{lead:'', warranty:'', resp:'', trial:'', pay:'', install:''},
      video:{title:'', dur:'', url:''}, prods:[], cats:[], contact:{person:'', phone:'', wechat:''}
    }, p);
  }

  const seedSuppliers = [
    S({id:1, name:'海盐某某紧固件机械有限公司', area:AREAS[0], cats:['冷镦/成型设备','送料/上下料自动化'], years:18, staff:80, lv:2, vat:'2026-11',
      intro:'专做多工位冷镦机，覆盖M3-M16，可配套自动送料与出料收集。',
      dl:{lead:'标准机 30-45天 · 非标 60-90天', warranty:'整机12个月', resp:'远程2小时 · 上门48小时', trial:'可带料试机', pay:'预付30% · 发货前60% · 质保金10%', install:'上门安装调试'},
      ser:['上门安装调试','1年质保','备件长期供应'],
      prods:[{name:'多工位冷镦机', spec:'M3-M16，80-250件/分钟，4-6工位'},{name:'自动送料装置', spec:'配套冷镦机，减少人工上料'}],
      cases:[{t:'某标准件厂 6工位冷镦线 ×12台', yrs:5, cb:true},{t:'汽车紧固件 精密冷镦机组', yrs:3, cb:false}],
      expo:[{name:'上海紧固件展（示例）', year:2026, booth:'A12'},{name:'永年紧固件展（示例）', year:2025, booth:'B08'}],
      contact:{person:'张经理', phone:'138-0000-0001', wechat:'demo_zhang'},
      video:{title:'车间与冷镦机运转实拍', dur:'0:32', url:''}}),
    S({id:2, name:'永年某某搓丝设备厂', area:AREAS[1], cats:['搓丝/滚丝设备','二次加工设备'], years:12, staff:45, lv:1, vat:'2026-10',
      intro:'搓丝机、滚丝机、攻牙机，价格实在，交期稳定。',
      dl:{lead:'标准机 20-30天', warranty:'整机12个月', resp:'远程4小时 · 上门72小时', trial:'需咨询', pay:'预付50% · 发货前50%', install:'送货上门，远程指导'},
      ser:['送货上门','终身维修'],
      prods:[{name:'全自动搓丝机', spec:'M2-M24，全自动上料'},{name:'攻牙机', spec:'适配螺母类二次加工'}],
      cases:[{t:'永年某标件厂 搓丝机组 20台', yrs:6, cb:true}],
      expo:[{name:'永年紧固件展（示例）', year:2026, booth:'C03'}],
      contact:{person:'李总', phone:'139-0000-0002', wechat:'demo_li'}}),
    S({id:3, name:'东莞某某视觉检测科技', area:AREAS[2], cats:['检测分选设备'], years:7, staff:32, lv:2, vat:'2026-11',
      intro:'紧固件视觉筛选机，检测长度、牙型、外观缺陷、混料。',
      dl:{lead:'标准机 45天 · 定制 60-90天', warranty:'整机12个月', resp:'远程2小时 · 上门48小时', trial:'可免费打样测试', pay:'预付40% · 验收后60%', install:'上门调试 + 远程支持'},
      ser:['免费打样测试','远程调试'],
      prods:[{name:'视觉外观分选机', spec:'精度0.02mm，300-600件/分'},{name:'牙型全检设备', spec:'螺母/螺钉牙型检测'}],
      cases:[{t:'某螺丝厂 外观分选机 8台', yrs:3, cb:true}],
      expo:[{name:'上海紧固件展（示例）', year:2026, booth:'E21'}],
      contact:{person:'陈工', phone:'136-0000-0003', wechat:'demo_chen'},
      video:{title:'视觉分选机检测过程', dur:'0:45', url:''}}),
    S({id:4, name:'温州某某热处理装备', area:AREAS[0], cats:['热处理线','表面处理线'], years:15, staff:60, lv:0, vat:'',
      intro:'网带式连续热处理线，调质、渗碳、渗氮。',
      dl:{lead:'整线 90-120天', warranty:'整线12个月', resp:'上门72小时', trial:'需咨询', pay:'', install:'整线设计 + 工艺调试'},
      ser:['整线设计','工艺调试'],
      prods:[{name:'网带式热处理线', spec:'产能300-1000kg/h'}],
      cases:[{t:'高强度螺栓调质线 ×5条', yrs:4, cb:false}],
      expo:[],
      contact:{person:'王经理', phone:'137-0000-0004', wechat:'demo_wang'}}),
    S({id:5, name:'昆山某某包装自动化', area:AREAS[3], cats:['包装计数设备'], years:9, staff:38, lv:1, vat:'2026-09',
      intro:'紧固件称重计数包装机，装盒、装袋、贴标一体。',
      dl:{lead:'标准机 15-25天', warranty:'整机12个月', resp:'远程4小时', trial:'可样机试用', pay:'预付50% · 发货前50%', install:'远程安装指导'},
      ser:['样机试用'],
      prods:[{name:'称重计数装盒机', spec:'精度±1%'}],
      cases:[{t:'某五金厂 计数装盒线', yrs:2, cb:true}],
      expo:[{name:'上海紧固件展（示例）', year:2025, booth:'F07'}],
      contact:{person:'周经理', phone:'135-0000-0005', wechat:'demo_zhou'}}),
    S({id:6, name:'永年某某自动化设备', area:AREAS[1], cats:['送料/上下料自动化'], years:5, staff:20, lv:0, vat:'',
      intro:'为老设备做自动化改造：自动送料、机械手、集料。',
      dl:{lead:'改造方案 15-30天', warranty:'改造部件6个月', resp:'上门72小时', trial:'需咨询', pay:'', install:'上门勘测 + 安装'},
      ser:['上门勘测'],
      prods:[{name:'搓丝机自动上料改造', spec:'非标定制'}],
      cases:[], expo:[],
      contact:{person:'黄总', phone:'134-0000-0006', wechat:'demo_huang'}})
  ];

  const seedLeads = [
    {id:'L1', status:'pending', time:'2026-11-26 08:40', company:'宁波某某成型机械有限公司', cat:'冷镦/成型设备', area:AREAS[0],
      intro:'做四工位、五工位冷镦机，主要卖给标准件厂。', prod1:'四工位冷镦机｜M4-M12，60-180件/分钟', prod2:'', prod3:'',
      person:'赵工', phone:'13800001111', wechat:'zhao_demo', scale:'2010年成立，50人', cases:'某标件厂 四工位冷镦机 6台', expo:'',
      leadTime:'标准机 30-45天', warranty:'整机12个月', resp:'远程2小时，上门48小时', consent:true},
    {id:'L2', status:'pending', time:'2026-11-25 19:12', company:'东莞某某包装设备有限公司', cat:'包装计数设备', area:AREAS[2],
      intro:'做螺丝称重计数和装袋机。', prod1:'称重装袋机｜精度±1%', prod2:'', prod3:'',
      person:'林经理', phone:'13700002222', wechat:'', scale:'', cases:'', expo:'',
      leadTime:'', warranty:'', resp:'', consent:true}
  ];

  function pack(m) { return m; }
  const summary = {
    today: pack({uv:9, pv:14, hallUv:3, hallPv:4, intentUv:5, contactUv:1, contactPv:1, joinClickUv:1, joinSubmit:0,
      funnel:[{id:'view',name:'打开首页',uv:9},{id:'intent',name:'搜索或筛选',uv:5},{id:'hall',name:'打开展厅',uv:3},{id:'contact',name:'拨打或复制微信',uv:1}],
      stay:[{id:'home',name:'首页',sec:16,uv:9},{id:'filter',name:'筛选',sec:5,uv:4},{id:'hall',name:'展厅',sec:28,uv:3},{id:'hall_contact',name:'联系方式',sec:8,uv:1},{id:'join',name:'入驻表单',sec:20,uv:1}],
      drops:[{id:'home',name:'首页离开',arrive:9,lost:4,note:'没有搜索、没有筛选、没有点进展厅'},{id:'intent',name:'筛选后离开',arrive:5,lost:2,note:'搜过或筛过，但没有点进展厅'},{id:'hall',name:'展厅内未联系',arrive:3,lost:2,note:'打开了展厅，没有拨打也没有复制微信'},{id:'hall_contact',name:'看到联系方式仍离开',arrive:1,lost:0,note:'联系方式进入过屏幕，仍未点击'},{id:'join',name:'入驻表单放弃',arrive:1,lost:1,note:'打开了入驻，没有提交成功'}],
      bySupplier:{1:{hall:2,contact:1},2:{hall:1,contact:0},3:{hall:0,contact:0},4:{hall:0,contact:0},5:{hall:0,contact:0},6:{hall:0,contact:0}}}),
    d7: pack({uv:41, pv:70, hallUv:16, hallPv:19, intentUv:24, contactUv:3, contactPv:3, joinClickUv:5, joinSubmit:1,
      funnel:[{id:'view',name:'打开首页',uv:41},{id:'intent',name:'搜索或筛选',uv:24},{id:'hall',name:'打开展厅',uv:16},{id:'contact',name:'拨打或复制微信',uv:3}],
      stay:[{id:'home',name:'首页',sec:17,uv:41},{id:'filter',name:'筛选',sec:6,uv:18},{id:'hall',name:'展厅',sec:34,uv:16},{id:'hall_delivery',name:'交付与售后',sec:11,uv:13},{id:'hall_product',name:'产品',sec:9,uv:12},{id:'hall_contact',name:'联系方式',sec:9,uv:5},{id:'join',name:'入驻表单',sec:31,uv:5}],
      drops:[{id:'home',name:'首页离开',arrive:41,lost:17,note:'没有搜索、没有筛选、没有点进展厅'},{id:'intent',name:'筛选后离开',arrive:24,lost:8,note:'搜过或筛过，但没有点进展厅'},{id:'hall',name:'展厅内未联系',arrive:16,lost:13,note:'打开了展厅，没有拨打也没有复制微信'},{id:'hall_contact',name:'看到联系方式仍离开',arrive:5,lost:2,note:'联系方式进入过屏幕，仍未点击'},{id:'join',name:'入驻表单放弃',arrive:5,lost:4,note:'打开了入驻，没有提交成功'}],
      bySupplier:{1:{hall:6,contact:1},2:{hall:4,contact:1},3:{hall:3,contact:1},4:{hall:2,contact:0},5:{hall:1,contact:0},6:{hall:0,contact:0}}}),
    d14: pack({uv:86, pv:143, hallUv:34, hallPv:41, intentUv:52, contactUv:6, contactPv:7, joinClickUv:11, joinSubmit:3,
      funnel:[{id:'view',name:'打开首页',uv:86},{id:'intent',name:'搜索或筛选',uv:52},{id:'hall',name:'打开展厅',uv:34},{id:'contact',name:'拨打或复制微信',uv:6}],
      stay:[{id:'home',name:'首页',sec:18.4,uv:86},{id:'filter',name:'筛选',sec:6.2,uv:40},{id:'hall',name:'展厅整体',sec:36,uv:34},{id:'hall_delivery',name:'交付与售后',sec:11.5,uv:29},{id:'hall_product',name:'产品',sec:8.8,uv:26},{id:'hall_case',name:'案例',sec:7.1,uv:18},{id:'hall_expo',name:'参展',sec:4.2,uv:14},{id:'hall_contact',name:'联系方式',sec:9.6,uv:11},{id:'share',name:'分享',sec:5,uv:4},{id:'join',name:'入驻表单',sec:33,uv:11}],
      drops:[{id:'home',name:'首页离开',arrive:86,lost:34,note:'没有搜索、没有筛选、没有点进展厅'},{id:'intent',name:'筛选后离开',arrive:52,lost:18,note:'搜过或筛过，但没有点进展厅'},{id:'hall',name:'展厅内未联系',arrive:34,lost:28,note:'打开了展厅，没有拨打也没有复制微信'},{id:'hall_contact',name:'看到联系方式仍离开',arrive:11,lost:5,note:'联系方式进入过屏幕，仍未点击'},{id:'join',name:'入驻表单放弃',arrive:11,lost:8,note:'打开了入驻，没有提交成功'}],
      bySupplier:{1:{hall:12,contact:2},2:{hall:8,contact:1},3:{hall:6,contact:2},4:{hall:4,contact:0},5:{hall:3,contact:1},6:{hall:1,contact:0}}})
  };

  const events = [
    {id:'e1', ts:'11-26 09:14:02', daysAgo:0, visitor:'v8f21', session:'s91', type:'view', step:'home', ms:0, supplierId:'', props:{src:'group'}},
    {id:'e2', ts:'11-26 09:14:11', daysAgo:0, visitor:'v8f21', session:'s91', type:'tap_filter', step:'filter', ms:0, supplierId:'', props:{key:'cat', value:'冷镦/成型设备'}},
    {id:'e3', ts:'11-26 09:14:20', daysAgo:0, visitor:'v8f21', session:'s91', type:'open_card', step:'hall', ms:0, supplierId:1, props:{from:'home'}},
    {id:'e4', ts:'11-26 09:15:11', daysAgo:0, visitor:'v8f21', session:'s91', type:'stay', step:'hall_contact', ms:9600, supplierId:1, props:{}},
    {id:'e5', ts:'11-26 09:15:13', daysAgo:0, visitor:'v8f21', session:'s91', type:'contact_wechat', step:'hall_contact', ms:0, supplierId:1, props:{}},
    {id:'e6', ts:'11-26 09:15:40', daysAgo:0, visitor:'v8f21', session:'s91', type:'session_end', step:'hall_contact', ms:0, supplierId:1, props:{last_step:'contact_wechat'}},
    {id:'e7', ts:'11-25 21:02:18', daysAgo:1, visitor:'v1550', session:'s77', type:'open_card', step:'hall', ms:0, supplierId:3, props:{from:'share'}},
    {id:'e8', ts:'11-25 21:02:58', daysAgo:1, visitor:'v1550', session:'s77', type:'stay', step:'hall_contact', ms:9000, supplierId:3, props:{}},
    {id:'e9', ts:'11-25 21:03:10', daysAgo:1, visitor:'v1550', session:'s77', type:'session_end', step:'hall_contact', ms:0, supplierId:3, props:{last_step:'hall_contact'}},
    {id:'e10', ts:'11-23 15:40:00', daysAgo:3, visitor:'v1702', session:'s40', type:'join_click', step:'join', ms:0, supplierId:'', props:{}},
    {id:'e11', ts:'11-23 15:40:48', daysAgo:3, visitor:'v1702', session:'s40', type:'session_end', step:'join', ms:48000, supplierId:'', props:{last_step:'join'}},
    {id:'e12', ts:'11-18 11:06:33', daysAgo:8, visitor:'v1028', session:'s12', type:'view', step:'home', ms:0, supplierId:'', props:{src:'group'}},
    {id:'e13', ts:'11-18 11:06:41', daysAgo:8, visitor:'v1028', session:'s12', type:'session_end', step:'home', ms:8000, supplierId:'', props:{last_step:'home'}},
    {id:'e14', ts:'11-14 10:22:09', daysAgo:12, visitor:'v0901', session:'s03', type:'first_screen', step:'home', ms:0, supplierId:'', props:{full:2, part:3}}
  ];

  const sessions = {
    home:[
      {visitor:'v1028', session:'s12', path:'首页 8 秒', last:'home', result:'首页流失'},
      {visitor:'v1184', session:'s19', path:'首页 14 秒', last:'home', result:'首页流失，未搜索'}
    ],
    intent:[
      {visitor:'v1302', session:'s22', path:'首页 11 秒 → 筛选「冷镦/成型设备」6 秒', last:'filter', result:'筛选后离开'},
      {visitor:'v1319', session:'s28', path:'首页 9 秒 → 搜索（4 个字）→ 结果 2 家 → 离开', last:'filter', result:'没有点进展厅'}
    ],
    hall:[
      {visitor:'v1410', session:'s33', path:'首页 22 秒 → 海盐某某展厅 51 秒，停在产品', last:'hall_product', result:'未滚到联系方式'},
      {visitor:'v1422', session:'s36', path:'首页 6 秒 → 温州热处理展厅 19 秒', last:'hall_delivery', result:'看完交期后离开'}
    ],
    hall_contact:[
      {visitor:'v1550', session:'s77', path:'分享直达 → 东莞视觉展厅 40 秒，联系方式 9 秒', last:'hall_contact', result:'看到电话和微信，未点击'},
      {visitor:'v1604', session:'s81', path:'首页 → 永年搓丝展厅，联系方式停留 6 秒', last:'hall_contact', result:'未点击'}
    ],
    join:[
      {visitor:'v1702', session:'s40', path:'首页 → 免费入驻 48 秒', last:'join', result:'未提交'},
      {visitor:'v1711', session:'s44', path:'入驻表单 12 秒后关闭', last:'join', result:'未提交'}
    ]
  };

  const state = {
    authed:false,
    view:'home',
    range:'d14',
    focus:null,
    value:200,
    spend:{today:0, d7:400, d14:800},
    eventFilter:'all',
    remote:false,
    remoteSummary:null,
    remoteEvents:null,
    remoteSessions:null,
    suppliers:JSON.parse(JSON.stringify(seedSuppliers)),
    leads:JSON.parse(JSON.stringify(seedLeads)),
    inquiries:[],
    enCatalog:null,
    changes:[{at:'2026-11-25 16:02', supplierId:3, name:'东莞某某视觉检测科技', field:'dl.trial', label:'试机 / 打样', before:'需咨询', after:'可免费打样测试'}],
    ads:{
      master:false,
      feed:{on:false, every:'5', advertiser:'', title:'', body:'', link:'', start:'', end:'', spend:'0'},
      pin:{on:false, supplierId:'', start:'', end:'', spend:'0'},
      sponsor:{on:false, brand:'', link:'', start:'', end:'', spend:'0'}
    }
  };

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function now(){const d=new Date(); const p=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());}
  function metrics(){
    if(state.remote && state.remoteSummary && state.remoteSummary[state.range]) return state.remoteSummary[state.range];
    return summary[state.range];
  }
  function adSpend(){
    if(!state.ads.master) return 0;
    return ['feed','pin','sponsor'].reduce((n,k)=>n+(state.ads[k].on?(Number(state.ads[k].spend)||0):0),0);
  }
  function roi(){
    const m=metrics();
    const promo=Number(state.spend[state.range])||0;
    const ad=adSpend();
    const cost=promo+ad;
    const value=Number(state.value)||0;
    const ret=m.contactUv*value;
    return {promo, ad, cost, ret, value, contactUv:m.contactUv, roi:cost>0?(ret-cost)/cost:null};
  }
  function staffRange(n){n=Number(n)||0; if(n<20) return '20人以下'; if(n<50) return '20-49人'; if(n<100) return '50-99人'; return '100人以上';}
  function lvName(lv){return {0:'未经平台核验',1:'工商核验',2:'实地认证'}[Number(lv)]||'未经平台核验';}
  function pct(a,b){if(!b) return '—'; return Math.round(a/b*1000)/10+'%';}
  function worst(){
    const drops=(metrics().drops||[]).slice();
    if(!drops.length || !drops.some(function(d){ return d.lost || d.arrive; })) return {id:'', name:'还没有流失', arrive:0, lost:0, note:'这个区间还没有会话'};
    return drops.sort(function(a,b){ return b.lost-a.lost || b.arrive-a.arrive; })[0];
  }
  function stat(id){return (metrics().bySupplier[id])||{hall:0,contact:0};}
  function pad3(arr, blank){const a=(arr||[]).map(x=>Object.assign({}, blank, x)); while(a.length<3) a.push(Object.assign({}, blank)); return a.slice(0,3);}
  function norm(s){
    const prods=pad3(s.prods,{name:'',spec:''}).map(p=>({name:p.name||'', spec:p.spec||''}));
    const cases=pad3(s.cases,{t:'',yrs:'',cb:false}).map(c=>({t:c.t||'', yrs:c.yrs===0?'0':(c.yrs||''), cb:!!c.cb}));
    const expo=pad3(s.expo,{name:'',year:'',booth:''}).map(e=>({name:e.name||'', year:e.year||'', booth:e.booth||''}));
    const ser=[0,1,2].map(i=>(s.ser||[])[i]||'');
    return {
      id:s.id, status:s.status||'draft', name:s.name||'', area:s.area||'', cats:(s.cats||[]).slice(),
      years:Number(s.years)||0, staff:Number(s.staff)||0, lv:Number(s.lv)||0, vat:s.vat||'', intro:s.intro||'',
      dl:{lead:s.dl&&s.dl.lead||'', warranty:s.dl&&s.dl.warranty||'', resp:s.dl&&s.dl.resp||'', trial:s.dl&&s.dl.trial||'', pay:s.dl&&s.dl.pay||'', install:s.dl&&s.dl.install||''},
      ser, prods, cases, expo,
      contact:{person:s.contact&&s.contact.person||'', phone:s.contact&&s.contact.phone||'', wechat:s.contact&&s.contact.wechat||''},
      video:{title:s.video&&s.video.title||'', dur:s.video&&s.video.dur||'', url:s.video&&s.video.url||''}
    };
  }
  function flat(s){
    const n=norm(s); const o={};
    const put=(field,label,val)=>{o[field]={label, val:val==null?'':String(val)};};
    put('status','上架状态', n.status==='published'?'已上架':'草稿');
    put('name','公司名称', n.name); put('area','所在地', n.area); put('cats','设备类型', n.cats.join('、'));
    put('years','成立年数', n.years); put('staff','人数', n.staff); put('lv','认证等级', lvName(n.lv)); put('vat','最近核验月份', n.vat); put('intro','简介', n.intro);
    put('dl.lead','标准交期', n.dl.lead); put('dl.warranty','质保期', n.dl.warranty); put('dl.resp','售后响应', n.dl.resp);
    put('dl.trial','试机 / 打样', n.dl.trial); put('dl.pay','付款方式', n.dl.pay); put('dl.install','安装调试', n.dl.install);
    n.ser.forEach((v,i)=>put('ser.'+i,'服务标签 '+(i+1), v));
    n.prods.forEach((p,i)=>{put('prods.'+i+'.name','产品 '+(i+1)+' 名称', p.name); put('prods.'+i+'.spec','产品 '+(i+1)+' 参数', p.spec);});
    n.cases.forEach((c,i)=>{put('cases.'+i+'.t','案例 '+(i+1), c.t); put('cases.'+i+'.yrs','案例 '+(i+1)+' 运行年数', c.yrs); put('cases.'+i+'.cb','案例 '+(i+1)+' 可回访', c.cb?'是':'否');});
    n.expo.forEach((e,i)=>{put('expo.'+i+'.name','参展 '+(i+1)+' 名称', e.name); put('expo.'+i+'.year','参展 '+(i+1)+' 年份', e.year); put('expo.'+i+'.booth','参展 '+(i+1)+' 展位', e.booth);});
    put('contact.person','联系人', n.contact.person); put('contact.phone','电话', n.contact.phone); put('contact.wechat','微信号', n.contact.wechat);
    put('video.title','视频标题', n.video.title); put('video.dur','视频时长', n.video.dur); put('video.url','视频地址', n.video.url);
    return o;
  }
  function validate(s){
    if(!s.name) return '请填写公司名称';
    if(s.status!=='published') return '';
    if(!s.area) return '上架前请填写所在地';
    if(!s.cats.length) return '上架前请选择设备类型';
    if(!s.intro) return '上架前请填写简介';
    if(!s.prods[0] || !s.prods[0].name) return '上架前请填写产品 1 名称';
    if(!s.contact.person) return '上架前请填写联系人';
    if((s.contact.phone||'').replace(/\D/g,'').length<8) return '上架前请填写电话，至少 8 位数字';
    if(Number(s.lv)>0 && !/^\d{4}-\d{2}$/.test(s.vat||'')) return '认证等级大于 0 时请填写最近核验月份';
    return '';
  }
  function saveSupplierLocal(next){
    const clean=norm(next);
    clean.prods=clean.prods.filter(p=>p.name||p.spec);
    clean.cases=clean.cases.filter(c=>c.t);
    clean.expo=clean.expo.filter(e=>e.name);
    clean.ser=clean.ser.filter(Boolean);
    const err=validate(clean);
    if(err) return {ok:false, error:err};
    const i=state.suppliers.findIndex(x=>x.id===clean.id);
    const prev=i>=0?state.suppliers[i]:norm({id:clean.id, name:'', status:'draft'});
    const A=flat(prev), B=flat(clean);
    const diffs=[];
    Object.keys(B).forEach(k=>{ if(!A[k] || A[k].val!==B[k].val) diffs.push({field:k, label:B[k].label, before:A[k]?A[k].val:'', after:B[k].val}); });
    if(i>=0) state.suppliers[i]=clean; else state.suppliers.unshift(clean);
    const at=now();
    diffs.forEach(d=>state.changes.unshift({at, supplierId:clean.id, name:clean.name, field:d.field, label:d.label, before:d.before, after:d.after}));
    return {ok:true, diffs};
  }
  function setLeadStatusLocal(id, status){
    const lead=state.leads.find(l=>l.id===id);
    if(!lead || status==='drafted') return;
    lead.status=status;
  }
  function draftFromLeadLocal(id){
    const lead=state.leads.find(l=>l.id===id);
    if(!lead) return null;
    if(lead.supplierId) return lead.supplierId;
    const split=p=>{const parts=String(p||'').split(/\||｜/); return {name:(parts[0]||'').trim(), spec:(parts.slice(1).join('|')||'').trim()};};
    let years=0, staff=0;
    const ym=String(lead.scale||'').match(/(\d{4})\s*年/);
    const sm=String(lead.scale||'').match(/(\d+)\s*人/);
    if(ym) years=Math.max(0, 2026-Number(ym[1]));
    if(sm) staff=Number(sm[1]);
    const idn=Math.max(0,...state.suppliers.map(s=>s.id))+1;
    const sup=norm({
      id:idn, status:'draft', name:lead.company, area:lead.area, cats:lead.cat?[lead.cat]:[],
      years, staff, lv:0, vat:'', intro:lead.intro,
      dl:{lead:lead.leadTime||'', warranty:lead.warranty||'', resp:lead.resp||'', trial:'', pay:'', install:''},
      prods:[split(lead.prod1),split(lead.prod2),split(lead.prod3)].filter(p=>p.name),
      cases:lead.cases?[{t:String(lead.cases).split('\n')[0], yrs:'', cb:false}]:[],
      contact:{person:lead.person, phone:lead.phone, wechat:lead.wechat||''}
    });
    state.suppliers.unshift(sup);
    lead.status='drafted';
    lead.supplierId=idn;
    state.changes.unshift({at:now(), supplierId:idn, name:sup.name, field:'status', label:'上架状态', before:'', after:'由线索 '+lead.id+' 生成草稿'});
    return idn;
  }
  function eventList(){ return state.remote ? (state.remoteEvents || []) : events; }
  function dropSessions(id){
    if(!state.remote) return sessions[id] || [];
    const bag=(state.remoteSessions && state.remoteSessions[state.range]) || {};
    return bag[id] || [];
  }
  function visibleEvents(){
    const max=state.remote ? (state.range==='today'?0:state.range==='d7'?6:13) : (state.range==='today'?0:state.range==='d7'?7:99);
    return eventList().filter(e=>e.daysAgo<=max).filter(e=>{
      if(state.eventFilter==='all') return true;
      if(state.eventFilter==='stay') return e.type==='stay' || e.type==='session_end';
      if(state.eventFilter==='contact') return e.type==='contact_call' || e.type==='contact_wechat' || e.type==='open_card';
      if(state.eventFilter==='join') return e.type.indexOf('join')===0;
      return true;
    });
  }
  function slotReady(k){
    const a=state.ads[k];
    if(k==='feed') return !!(a.advertiser && a.title && a.link && a.start && a.end);
    if(k==='pin') return !!(a.supplierId && a.start && a.end);
    return !!(a.brand && a.link && a.start && a.end);
  }
  function slotState(k){
    if(!state.ads.master) return '总开关关闭，前台不展示';
    if(!state.ads[k].on) return '此位置关闭，前台不展示';
    if(!slotReady(k)) return '已打开，必填字段未齐，前台不展示';
    return '条件已满足。这是后台预览，前台页面尚未接入';
  }
  function pendingLeads(){return state.leads.filter(l=>l.status==='pending').length;}
  function newInquiries(){return (state.inquiries||[]).filter(q=>q.status==='new').length;}

  function blankAds(){
    return {
      master:false,
      feed:{on:false, every:'5', advertiser:'', title:'', body:'', link:'', start:'', end:'', spend:'0'},
      pin:{on:false, supplierId:'', start:'', end:'', spend:'0'},
      sponsor:{on:false, brand:'', link:'', start:'', end:'', spend:'0'}
    };
  }
  function applyBootstrap(b){
    state.suppliers=b.suppliers||[];
    state.leads=b.leads||[];
    state.inquiries=b.inquiries||[];
    state.enCatalog=b.enCatalog||null;
    state.changes=b.changes||[];
    if(b.ads) state.ads=b.ads;
    if(b.spend) state.spend=b.spend;
    if(b.value!=null) state.value=b.value;
    state.remoteSummary=b.summary||null;
    state.remoteEvents=b.events||[];
    state.remoteSessions=b.sessions||{};
  }
  function api(path, body, method){
    return fetch(path, {
      method:method,
      credentials:'same-origin',
      headers:{'Content-Type':'application/json'},
      body:body==null?undefined:JSON.stringify(body)
    }).then(function(r){
      return r.json().then(function(j){ return {status:r.status, body:j}; }, function(){ return {status:r.status, body:{}}; });
    });
  }
  function connect(){
    return fetch('/api/health', {credentials:'same-origin'}).then(function(r){
      if(!r.ok) throw new Error('no admin');
      return r.json();
    }).then(function(h){
      if(!h || !h.admin) return;
      state.remote=true;
      state.suppliers=[];
      state.leads=[];
      state.inquiries=[];
      state.enCatalog=null;
      state.changes=[];
      state.spend={today:0, d7:0, d14:0};
      state.value=200;
      state.ads=blankAds();
      state.remoteSummary=null;
      state.remoteEvents=[];
      state.remoteSessions={};
      return fetch('/api/session', {credentials:'same-origin'}).then(function(r){ return r.json(); }).then(function(s){
        if(!s || !s.authed) return;
        return fetch('/api/bootstrap', {credentials:'same-origin'}).then(function(r){
          if(!r.ok) return null;
          return r.json();
        }).then(function(b){
          if(!b || !Object.prototype.hasOwnProperty.call(b, 'suppliers')) return;
          applyBootstrap(b);
          state.authed=true;
        });
      });
    }).catch(function(){});
  }
  function login(account, password){
    return api('/api/login', {account:account, password:password}, 'POST').then(function(res){
      if(res.status===200 && res.body && res.body.ok && res.body.bootstrap){
        applyBootstrap(res.body.bootstrap);
        state.authed=true;
        return {ok:true};
      }
      return {ok:false, error:(res.body && res.body.error) || '账号或密码不正确'};
    });
  }
  function logout(){
    state.focus=null;
    state.authed=false;
    if(!state.remote) return;
    state.suppliers=[];
    state.leads=[];
    state.inquiries=[];
    state.enCatalog=null;
    state.changes=[];
    state.spend={today:0, d7:0, d14:0};
    state.value=200;
    state.ads=blankAds();
    state.remoteSummary=null;
    state.remoteEvents=[];
    state.remoteSessions={};
    return api('/api/logout', {}, 'POST').catch(function(){});
  }
  function saveSupplier(next){
    if(!state.remote) return saveSupplierLocal(next);
    return api('/api/suppliers', next, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true, diffs:res.body.diffs||[]};
      return {ok:false, error:(res.body && res.body.error) || '保存失败'};
    });
  }
  function saveEnMaker(body){
    if(!state.remote) return {ok:false, error:'英文内容只在服务器后台里编辑'};
    return api('/api/en-catalog/maker', body, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true};
      return {ok:false, error:(res.body && res.body.error) || '保存失败'};
    });
  }
  function removeEnMaker(slug){
    if(!state.remote) return {ok:false, error:'英文内容只在服务器后台里编辑'};
    return api('/api/en-catalog/maker/remove', {slug:slug}, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true};
      return {ok:false, error:(res.body && res.body.error) || '移除失败'};
    });
  }
  function saveEnPages(body){
    if(!state.remote) return {ok:false, error:'英文内容只在服务器后台里编辑'};
    return api('/api/en-catalog/pages', body, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true};
      return {ok:false, error:(res.body && res.body.error) || '保存失败'};
    });
  }
  function setInquiryStatus(id, status){
    if(!state.remote){
      const row=(state.inquiries||[]).find(q=>q.id===id);
      if(row) row.status=status;
      return {ok:true};
    }
    return api('/api/inquiries/'+encodeURIComponent(id)+'/status', {status:status}, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true};
      return {ok:false, error:(res.body && res.body.error) || '更新失败'};
    });
  }
  function setLeadStatus(id, status){
    if(!state.remote){ setLeadStatusLocal(id, status); return {ok:true}; }
    return api('/api/leads/'+encodeURIComponent(id)+'/status', {status:status}, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      if(res.body && res.body.ok) return {ok:true};
      return {ok:false, error:(res.body && res.body.error) || '更新失败'};
    });
  }
  function draftFromLead(id){
    if(!state.remote) return draftFromLeadLocal(id);
    return api('/api/leads/'+encodeURIComponent(id)+'/draft', {}, 'POST').then(function(res){
      if(res.body && res.body.bootstrap) applyBootstrap(res.body.bootstrap);
      return res.body && res.body.id;
    });
  }
  let settingsTimer=0, adsTimer=0, settingsRev=0, adsRev=0;
  function persistSettings(){
    if(!state.remote || !state.authed) return;
    clearTimeout(settingsTimer);
    settingsTimer=setTimeout(function(){
      const rev=++settingsRev;
      const body={spend:{today:state.spend.today, d7:state.spend.d7, d14:state.spend.d14}, value:state.value};
      api('/api/settings', body, 'PUT').then(function(res){ if(rev!==settingsRev || !res.body || !res.body.ok) return; });
    }, 250);
  }
  function persistAds(){
    if(!state.remote || !state.authed) return;
    clearTimeout(adsTimer);
    adsTimer=setTimeout(function(){
      const rev=++adsRev;
      const body=JSON.parse(JSON.stringify(state.ads));
      api('/api/ads', body, 'PUT').then(function(res){ if(rev!==adsRev || !res.body || !res.body.ok) return; });
    }, 250);
  }

  window.ADM = {
    CATS, AREAS, LEAD_STATUS, state, sessions, esc, now, metrics, roi, adSpend,
    staffRange, lvName, pct, worst, stat, norm, saveSupplier, setLeadStatus, setInquiryStatus, draftFromLead,
    saveEnMaker, removeEnMaker, saveEnPages,
    visibleEvents, slotReady, slotState, pendingLeads, newInquiries, eventList, dropSessions,
    connect, login, logout, persistSettings, persistAds, applyBootstrap
  };
})();
