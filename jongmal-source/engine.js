const {items,zones,roles,facilities,recipes,defenses,shelves,levels,events,meleeWeapons,rangedWeapons,blueprints,equipmentFinds} = require('./content');
const count = (s,k) => s.stock[k] || 0;
const add = (s,k,n) => { s.stock[k] = count(s,k) + n; };
const need = (ok,message) => { if (!ok) throw new Error(message); };
const has = (s,cost) => Object.entries(cost).every(([k,n]) => count(s,k)>=n);
const take = (s,cost) => {
  need(has(s,cost),'창고에 재료가 부족합니다.');
  for (const [k,n] of Object.entries(cost)) add(s,k,-n);
};
const roll = n => Math.random()*100<n;
const rand = n => Math.floor(Math.random()*n);
const log = (s,text) => { s.log.unshift({day:s.day,phase:s.phase,text}); s.log.length=Math.min(s.log.length,70); };
const loot = (s,rows) => rows.map(([k,n]) => { add(s,k,n); return items[k][0]+' ×'+n; }).join(', ');
const clear = (s) => s.event && s.event.remaining>0 ? s.event.id : -1;
const contracts = [
  ['임시 대피소 식수 지원',1,{water:5},560,5],
  ['야간 진료소 보급',2,{bandage:4,water:4},1600,7],
  ['수리조 정비 자재',3,{parts:6,plate:6},4300,9],
  ['순찰대 장비 납품',4,{armor:2,radio:1},7800,12],
  ['무역 연합 요새 보급',5,{advanced:6,ration:8},18000,16],
];
const usable = (s,z) => zones[z] && s.level>=zones[z][2] && (z<10 || events[clear(s)]?.[3]===z);
const capacity = s => Math.min(levels[s.level-1][2],s.shelves.reduce((sum,i)=>sum+shelves[i][2],0));
const upkeep = s => 85+s.staff.reduce((sum,e)=>sum+roles[e.role][1],0);
const consumption = s => Math.ceil(s.staff.length/2);
const rate = (s,k) => {
  const event=clear(s);
  if(event===0 && ['food','ration'].includes(k)) return 1.8;
  if(event===1 && ['bandage','medkit'].includes(k)) return 1.6;
  if(event===2 && k==='fuel') return 2;
  if(event===3 && k==='scrap') return .6;
  if(event===4 && items[k][2]>=4) return 1.5;
  return 1;
};
const gate = (s,lv) => need(s.level>=lv,'상점 레벨이 부족합니다.');
function dayCash(s) {
  s.cash ||= {opening:s.coins,received:0,spent:0,partial:true};
  return s.cash;
}
function changeCash(s,amount) {
  const cash=dayCash(s);
  s.coins+=amount;
  cash.received+=Math.max(0,amount);
  cash.spent+=Math.max(0,-amount);
}
const pay = (s,n) => { need(s.coins>=n,'자금이 부족합니다.'); changeCash(s,-n); };
const fresh = (profile={name:'종말상점',hero:'male'}) => ({
  profile,
  day:1,phase:'day',survived:0,status:'active',reason:null,level:1,coins:1550,rep:0,hp:100,wall:100,noise:0,
  cash:{opening:1550,received:0,spent:0},
  stock:{wood:16,scrap:8,cloth:5,water:12,food:4,bandage:2},shelves:[0],display:{water:{qty:6,price:120,type:0}},
  contracts:[],blueprints:[],staff:[{name:'민수',role:1,job:'rest',target:0,injury:0}],facilities:[0],defenses:[],jobs:[],event:null,
  trip:null,combat:null,weapon:'basic',integrity:100,mag:0,guard:false,merchant:0,customers:2,served:0,
  log:[{day:1,phase:'day',text:'셔터를 올렸습니다. 판매 선반을 채우고, 첫날 밤 전에 바리케이드를 준비하세요.'}],
});
const tutorialSteps=[
  {tab:'shop',title:'생수 한 번 팔기',text:'손님이 부른 가격에 판매하거나, 개당 가격을 직접 입력해 제안해 보세요.',link:'카운터로',anchor:'counter'},
  {tab:'inventory',title:'나무 선반 하나 제작하기',text:'기본 선반 한 개가 있습니다. 목재 10개와 고철 3개로 나무 선반을 만들면 두 품목을 더 진열할 수 있습니다.',link:'선반 제작으로',anchor:'shelf-craft'},
  {tab:'staff',title:'민수를 주택가에 파견하기',text:'민수의 업무에서 탐색 파견을 골라 버려진 주택가를 지정하세요. 낮을 마칠 때 물자를 가져옵니다.',link:'직원 배치로',anchor:'staff-list'},
  {tab:'defense',title:'나무 바리케이드 설치하기',text:'목재 4개와 150 G로 상점 앞을 보강하세요. 이후 야간 습격 때 방어력에 반영됩니다.',link:'방어 시설로',anchor:'defense-list'},
  {tab:'shop',title:'낮 마감하기',text:'판 물건과 남은 자금을 확인하세요. 낮을 마치면 직원 업무의 결과가 장부에 기록되고 밤이 됩니다.',next:true},
  {tab:'shop',title:'직접 경비에 합류하기',text:'오늘 밤은 상점에 남아 경비해 보세요. 직접 경비를 선택하면 방어력이 20 올라갑니다.',link:'야간 상점으로',anchor:'counter'},
  {tab:'shop',title:'첫날 정산하기',text:'밤을 마치면 운영비와 직원 식량을 정산합니다. 운영비만큼 자금을 남겨 두세요.',next:true},
];
function tutorialStep(s) {
  if(s.day!==1 || s.trip || s.status!=='active')return null;
  const finished=[
    s.customers===0 || s.log.some(e=>e.text.includes(' 판매 · +')),
    s.shelves.length>1,
    s.staff.some(e=>e.job==='scout'),
    s.defenses.some(d=>d.id===0),
  ];
  const nextDayTask=finished.indexOf(false);
  const index=s.phase==='night'?(s.guard||s.exploredDay===s.day?6:5):nextDayTask===-1?4:nextDayTask;
  if(index===0 && !s.display.water)return {index,total:tutorialSteps.length,tab:'inventory',title:'생수를 선반에 올리기',text:'창고에서 생수를 진열한 뒤 판매 카운터에서 손님에게 제안하세요.',link:'창고로',anchor:'warehouse'};
  return {...tutorialSteps[index],index,total:tutorialSteps.length};
}
function shelfAccepts(type,k) {
  const category=shelves[type][6];
  return category===undefined||category===items[k][2];
}
function shelfOptions(s,k) {
  if(!s.display[k] && Object.keys(s.display).length>=capacity(s))return [];
  return [...new Set(s.shelves)].filter(type=>{
    const f=shelves[type];
    const used=Object.entries(s.display).filter(([id,entry])=>id!==k && entry.type===type).length;
    return shelfAccepts(type,k) && used<s.shelves.filter(i=>i===type).length*f[2];
  }).map(type=>[type,shelves[type][0]+' · 최대 '+shelves[type][3]+'개']);
}
const dialogueEvents=[
  {id:'routine',title:'평범한 거래',discount:1,ceiling:1,reply:'좋아요. 그 가격으로 주세요.'},
  {id:'bargain',title:'빠듯한 지갑',discount:.85,ceiling:.96,reply:'조금 아꼈네요. 다음에 또 올게요.'},
  {id:'urgent',title:'긴급 보급',discount:1,ceiling:1.16,reply:'덕분에 오늘 보급을 맞추겠어요.'},
  {id:'favor',title:'이웃의 부탁',discount:.90,ceiling:1.03,reply:'이웃들 몫까지 챙겼네요. 기억할게요.'},
];
const customers=[
  {name:'서윤',role:'피난민',portrait:'guest-refugee',wants:'water',alternatives:['food','ration'],quantity:2,budget:1.20,line:'물을 좀 구할 수 있을까요? 다음 검문소까지는 꽤 걸릴 거예요.',hint:'가격을 꼼꼼히 따집니다.'},
  {name:'철호',role:'정비공',portrait:'guest-material',wants:'scrap',alternatives:['wood','cloth','parts','plate'],quantity:3,budget:1.32,line:'지붕이 내려앉았어요. 손볼 만한 자재라면 뭐든 봅시다.',hint:'쓸 만한 물건이라면 웃돈도 냅니다.'},
  {name:'유진',role:'구호대원',portrait:'guest-medic',wants:'bandage',alternatives:['cloth','medkit','water','food'],quantity:2,budget:1.40,line:'진료소 보급품이 떨어졌어요. 오늘 안에 한 번 더 돌아야 합니다.',hint:'급한 상황이라 예산에 여유가 있습니다.'},
  {name:'태호',role:'순찰대원',portrait:'guest-patrol',wants:'ration',alternatives:['food','water','bandage','ammo','radio'],quantity:2,budget:1.25,line:'교대 전에 보급품을 챙기러 왔습니다. 먼 길이라 가볍게 부탁해요.',hint:'꼭 필요한 물품 위주로 고릅니다.'},
  {name:'선우',role:'탐사대원',portrait:'guest-scout',wants:'pipe',alternatives:['axe','pistol','rifle','revolver','shotgun','carbine','armor','water'],quantity:1,budget:1.35,line:'남쪽 정거장에 다시 들어갈 겁니다. 쓸 만한 장비를 보여주세요.',hint:'장비의 값어치를 잘 압니다.'},
];
const visitorDeals=[
  {kind:'aid',name:'하린',role:'피난민',portrait:'guest-refugee',title:'대피소 식수 부족',line:'대피소에 물이 떨어졌어요. 돈은 없는데 생수 두 병만 나눠 주실 수 있을까요?',give:{water:2},rep:3},
  {kind:'barter',name:'철호',role:'정비공',portrait:'guest-material',title:'정비공의 물물교환',line:'수리에 천이 필요해요. 천 두 장을 주시면 제 쇠지렛대를 두고 갈게요.',give:{cloth:2},receive:{crowbar:1},rep:1},
  {kind:'vendor',name:'건우',role:'탐사대원',portrait:'guest-scout',title:'폐허에서 가져온 장비',line:'창고에서 배트를 찾았어요. 160 G에 넘길까 합니다.',receive:{bat:1},price:160,rep:1},
  {kind:'aid',name:'미소',role:'구호대원',portrait:'guest-medic',title:'진료소의 부탁',line:'응급 환자들이 기다려요. 붕대 한 개를 지원해 주시면 그쪽에 가게 이야기를 전하겠습니다.',give:{bandage:1},rep:4},
  {kind:'barter',name:'태호',role:'순찰대원',portrait:'guest-patrol',title:'교대 전 필요한 식량',line:'통조림 두 개가 있으면 챙겨 온 탄약과 바꾸고 싶습니다.',give:{food:2},receive:{ammo:6},rep:1},
  {kind:'vendor',name:'선우',role:'탐사대원',portrait:'guest-scout',title:'복귀한 순찰대의 물건',line:'정찰 중 회수한 리볼버예요. 당장 쓸 식량값이 필요해서 1,300 G에 팔겠습니다.',receive:{revolver:1},price:1300,rep:1},
];
function visitor(s){
  if(s.phase!=='day'||!s.customers)return null;
  if(s.day>=2 && s.served===1){
    const i=(s.day-2)%visitorDeals.length;
    const offer=visitorDeals[i];
    const index=customers.length+i;
    return {...offer,index,trust:s.customerTrust?.[index]||0,dialogue:{title:offer.title}};
  }
  const index=(s.day+s.served-1)%(s.level<3?4:customers.length);
  const person=customers[index];
  const wanted=s.day===1&&index===2?'cloth':person.wants;
  const trust=s.customerTrust?.[index]||0;
  const dialogue=dialogueEvents[(2*(s.day-1)+s.served)%dialogueEvents.length];
  return {...person,index,wanted,trust,dialogue,kind:'buyer',quantity:person.quantity+(trust>=3?1:0)};
}
function customerOffer(s,guest,k){
  const entry=s.display[k];
  if(!entry||guest.kind!=='buyer')return null;
  const preferred=k===guest.wanted;
  const substitute=guest.alternatives.includes(k);
  const {id,discount,ceiling}=guest.dialogue;
  const qty=Math.min(entry.qty,preferred?guest.quantity:Math.max(1,guest.quantity-1));
  const budget=Math.max(1,Math.round(items[k][1]*rate(s,k)*(guest.budget+guest.trust*.035-(preferred?0:substitute?.10:.25))));
  const limit=Math.max(1,Math.min(budget,Math.floor(entry.price*ceiling)));
  const ask=Math.max(1,Math.min(limit,Math.round(entry.price*discount)));
  const fullRequest=preferred&&qty===guest.quantity;
  let bonus=0;
  if(id==='bargain'&&preferred&&ask<entry.price)bonus=1;
  if(id==='urgent'&&fullRequest)bonus=2;
  if(id==='favor'&&fullRequest&&ask<entry.price)bonus=1;
  const line=id==='urgent'&&preferred
    ? '오늘 보급이 급해요. '+qty+'개를 개당 '+ask+' G에 받을 수 있을까요?'
    : ask<entry.price
      ? '조금만 깎아주실 수 있나요? '+qty+'개를 개당 '+ask+' G에 사고 싶어요.'
      : '표시된 가격대로 살게요. '+qty+'개를 개당 '+ask+' G에 주세요.';
  return {
    preferred,
    qty,budget:limit,ask,bonus,line,
  };
}
const equipable=k=>k!=='basic'&&(Object.hasOwn(meleeWeapons,k)||Object.hasOwn(rangedWeapons,k));
const sellableStock=(s,k)=>Math.max(0,count(s,k)-(s.weapon===k?1:0));
const unlockedBlueprint=(s,k)=>!blueprints[k]||s.blueprints?.includes(k)===true;
function craftRequirements(s,recipe) {
  const [k,,,facility,materials]=recipe;
  const f=facilities[facility];
  const reasons=[];
  if(s.level<f[1])reasons.push('상점 Lv.'+f[1]+' 필요');
  if(!s.facilities.includes(facility))reasons.push(f[0]+' 설치 필요');
  if(!unlockedBlueprint(s,k))reasons.push(items[k][0]+' 도면 필요');
  if(!has(s,materials))reasons.push('재료 부족');
  if(!s.staff.some(e=>e.job==='rest'&&!e.injury))reasons.push('휴식 중인 직원 필요');
  return reasons;
}
function defense(s) {
  const buildings=s.defenses.reduce((sum,d)=>{
    const f=defenses[d.id];
    return sum+(f.slice(5).every(k=>count(s,k)>0)?Math.ceil(f[2]*d.hp/100):0);
  },0);
  const staff=s.staff.reduce((sum,e)=>sum+(e.job==='guard' && !e.injury?(e.role===9?30:12):0),0);
  return buildings+staff+(s.guard?20:0);
}
function close(s,reason) { s.status='gameover'; s.reason=reason; log(s,reason); }
function staffTurn(s) {
  const blocked = e => e.injury || (clear(s)===8 && e===s.staff[0]);
  for(const e of s.staff) {
    if(blocked(e)) {e.injury=Math.max(0,e.injury-1); continue;}
    if(e.job==='scout' && usable(s,e.target)) {
      const z=zones[e.target];
      const chance=z[1]-(s.phase==='night'?10:0)+(e.role===1?15:0)-(clear(s)===6?15:0);
      if(roll(chance)) log(s,e.name+' 파견 귀환 · '+loot(s,z[3].map(k=>[k,2+rand(4)+(e.role===2?2:0)])));
      else { if(roll(28))e.injury=2; log(s,e.name+' 파견 실패'+(e.injury?' · 부상':'')); }
    }
    if(e.job==='sell' && s.phase==='day' && s.customers>0) {
      const guest=visitor(s);
      const k=guest.kind==='buyer'?[guest.wanted,...guest.alternatives,...Object.keys(s.display)].find(k=>customerOffer(s,guest,k)):null;
      if(k) sale(s,{item:k,mode:'accept'},e.role===7);
    }
    if(e.job==='recover' && e.role===8) s.hp=Math.min(100,s.hp+10);
  }
  for(const j of s.jobs) {
    if(blocked(s.staff[j.worker])) continue;
    --j.turns;
    if(!j.turns) {
      const e=s.staff[j.worker];
      const [k,qty]=recipes[j.recipe];
      const bonus=e.role===3 && ['ration','food'].includes(k)?2:
        ((e.role===5 && (meleeWeapons[k]||k==='armor')) || (e.role===6 && (rangedWeapons[k]||k==='ammo'))?1:0);
      log(s,'생산 완료 · '+loot(s,[[k,qty+bonus]]));
      e.job='rest';
    }
  }
  s.jobs=s.jobs.filter(j=>j.turns>0);
}
function saveTrade(s,guest,{success,reply,k,price,qty=0,bonus=0,summary,trustChange}) {
  const previous=guest.trust;
  const trust=Math.min(5,Math.max(-5,previous+(trustChange??(success?1+bonus:-1))));
  s.customerTrust ||= {};
  s.customerTrust[guest.index]=trust;
  const delta=trust-previous;
  s.lastTrade={day:s.day,name:guest.name,event:guest.dialogue.title,k,price,qty,success,reply,trust,delta,summary};
  s.customers--;s.served++;
  const result=summary||(success?items[k][0]+' ×'+qty+' 판매 · +'+(qty*price)+' G':'거래 거절');
  log(s,guest.name+' · '+result+' · '+(delta?'신뢰 '+(delta>0?'+':'')+delta:'신뢰 유지'));
}
function sale(s,a,clerk=false) {
  const guest=visitor(s);
  need(guest?.kind==='buyer','지금은 물건을 사러 온 손님이 없습니다.');
  const {item:k}=a;
  const mode=a.mode||({normal:'accept',decline:'decline'}[a.offer]);
  if(mode==='decline'){
    saveTrade(s,guest,{success:false,reply:'오늘은 거래하기 어렵겠네요. 다른 가게를 알아볼게요.'});
    return;
  }
  need(mode==='accept'||mode==='counter','판매 화면에서 단가를 직접 입력하거나 손님의 제안을 받아주세요.');
  const quote=customerOffer(s,guest,k);
  need(quote,'손님이 살 수 있는 상품을 선반에서 선택하세요.');
  if(mode==='counter')need(typeof a.price==='string'&&/^[0-9]{1,5}$/.test(a.price)&&Number(a.price)>0&&Number(a.price)<=50000,'개당 가격은 1~50,000 G 사이의 정수로 입력하세요.');
  const entry=s.display[k];
  const price=mode==='counter'?Number(a.price):clerk?Math.min(quote.budget,Math.round(quote.ask*1.12)):quote.ask;
  if(price>quote.budget) {
    saveTrade(s,guest,{success:false,k,price,reply:'개당 '+price+' G는 제 예산을 넘어요. 이번에는 그냥 갈게요.'});
    return;
  }
  const qty=quote.qty;
  entry.qty-=qty; if(!entry.qty)delete s.display[k];
  changeCash(s,price*qty);s.rep+=2;
  saveTrade(s,guest,{success:true,k,price,qty,bonus:price<=quote.ask?quote.bonus:0,reply:price>quote.ask?'조금 더 비싸지만 그 가격으로 살게요.':guest.dialogue.reply});
}
function guestDeal(s,a){
  const guest=visitor(s);
  need(guest&&guest.kind!=='buyer','지금은 진행할 방문 이벤트가 없습니다.');
  need(['accept','decline'].includes(a.mode),'방문 제안에 응답하세요.');
  if(a.mode==='decline'){
    saveTrade(s,guest,{success:false,summary:'방문 제안을 보류했습니다.',reply:'알겠습니다. 다음에 들를게요.',trustChange:0});
    return;
  }
  if(guest.give)take(s,guest.give);
  if(guest.price)pay(s,guest.price);
  for(const [k,qty] of Object.entries(guest.receive||{}))add(s,k,qty);
  s.rep+=guest.rep;
  const summary={aid:'물자 지원 완료',barter:'물물교환 성사',vendor:'물건 매입 완료'}[guest.kind]+' · 명성 +'+guest.rep;
  saveTrade(s,guest,{success:true,summary,reply:'덕분에 한숨 돌렸어요.',bonus:guest.kind==='aid'?1:0});
}
function finishTrip(s,loss=false) {
  const saved=Object.entries(s.trip.bag).map(([k,n])=>[k,loss?Math.floor(n/2):n]).filter(([,n])=>n);
  log(s,'상점 복귀 · '+(saved.length?loot(s,saved):'회수한 물자 없음'));
  const found=s.trip.blueprints||[];
  if(loss&&found.length)log(s,'강제 복귀 중 발견한 도면을 잃었습니다.');
  if(!loss&&found.length){
    s.blueprints=[...new Set([...(s.blueprints||[]),...found])];
    log(s,'도면 등록 · '+found.map(k=>items[k][0]).join(', '));
  }
  s.trip=null;s.combat=null;
}
function findBlueprint(s){
  const t=s.trip;
  t.blueprints ||= [];
  let rollResult=Math.random()*100;
  for(const [k,draft] of Object.entries(blueprints)){
    if(!draft.zones.includes(t.zone)||unlockedBlueprint(s,k)||t.blueprints.includes(k))continue;
    if(rollResult<draft.chance){
      t.blueprints.push(k);
      log(s,'희귀 도면 발견 · '+items[k][0]+' / 상점 복귀 시 등록');
      break;
    }
    rollResult-=draft.chance;
  }
}
const attackPatterns=[
  ['swipe','heavy','recover'],['swipe','heavy','recover'],['swipe','rush','heavy','recover'],
  ['rush','heavy','recover','rush'],['heavy','swipe','heavy','recover'],
  ['swipe','heavy','recover'],['swipe','rush','heavy','recover'],['rush','heavy','swipe','recover'],
];
const enemyMoves={
  swipe:{title:'할퀴기',tell:'좀비가 팔을 뻗으며 다가옵니다.',extra:0},
  rush:{title:'돌진',tell:'몸을 낮추고 빠르게 거리를 좁힙니다.',extra:3},
  heavy:{title:'강타 예고',tell:'팔을 크게 들어 올립니다. 방어하면 다음 턴에 반격할 수 있습니다.',extra:8},
  recover:{title:'빈틈 노출',tell:'공격 자세를 다시 잡느라 이번 턴에는 피해를 주지 않습니다.',extra:0},
};
function combatIntent(s) {
  const c=s.combat;
  const pattern=attackPatterns[c.enemy];
  const kind=pattern[(c.round-1)%pattern.length];
  const move=enemyMoves[kind];
  const raw=7+c.enemy*2+move.extra;
  const armor=count(s,'armor')?4:0;
  return {...move,kind,raw,min:kind==='recover'?0:Math.max(1,raw-armor),max:kind==='recover'?0:Math.max(1,raw+4-armor)};
}
function battleActions(s) {
  const c=s.combat, weapon=rangedWeapons[s.weapon];
  const ammo=count(s,'ammo');
  return [
    {move:'melee',title:'근접 공격',detail:'탄약 없이 공격 · 명중 '+(c.aim?'97':'89')+'%'},
    {move:'counter',title:'반격',detail:c.counter?'확정 명중 · 적 행동 차단':'강타를 방어하면 해금',disabled:!c.counter},
    {move:'guard',title:'방어',detail:'피해 감소 · 강타를 막으면 반격 준비'},
    {move:'shoot',title:'원거리 공격',detail:!weapon?'원거리 장비 필요':!s.integrity?'장비 수리 필요':!s.mag?'먼저 재장전하세요':'탄약 1발 · 명중 '+(c.aim?'97':'78')+'%',disabled:!weapon||!s.integrity||!s.mag},
    {move:'aim',title:'조준',detail:c.aim?'다음 공격에 조준 적용 대기':'다음 일반 공격 명중률 97%',disabled:c.aim===true},
    {move:'reload',title:'재장전',detail:!weapon?'원거리 장비 필요':!ammo?'보유 탄약 없음':s.mag>=weapon.capacity?'탄창이 가득 찼습니다':'보유 탄약 '+ammo+'발',disabled:!weapon||!ammo||s.mag>=weapon.capacity},
    {move:'heal',title:'치료',detail:count(s,'bandage')?'붕대 · 최대 +25 HP':count(s,'medkit')?'구급상자 · 최대 +55 HP':'치료 아이템 없음',disabled:!count(s,'bandage')&&!count(s,'medkit')},
    {move:'flee',title:'철수',detail:'지금까지의 전리품을 가지고 복귀'},
  ];
}
function finishEncounter(s,c,outcome,exchange) {
  s.lastEncounter={day:s.day,zone:s.trip.zone,enemy:c.enemy,turns:c.round,outcome,exchange};
  s.combat=null;
}
function fight(s,a) {
  const c=s.combat;
  need(c,'진행 중인 전투가 없습니다.');
  const mode=a.move;
  const available=battleActions(s).find(move=>move.move===mode);
  need(available,'전투 행동을 선택하세요.');
  need(!available.disabled,available.detail);
  const exchange={round:c.round,move:mode,playerAction:available.title,enemyDamage:0,playerDamage:0,healed:0,critical:false,blocked:0};
  if(mode==='flee'){
    finishEncounter(s,c,'escape',exchange);
    log(s,'교전을 중단했습니다.');
    return finishTrip(s);
  }

  const intent=combatIntent(s);
  const weapon=rangedWeapons[s.weapon];
  const shoot=mode==='shoot';
  const counter=mode==='counter';
  c.counter=false;
  if(mode==='heal'){
    const k=count(s,'bandage')?'bandage':'medkit';
    take(s,{[k]:1});
    exchange.healed=Math.min(100-s.hp,k==='bandage'?25:55);
    s.hp+=exchange.healed;c.bleed=0;
    if(k==='medkit')c.infection=0;
  }else if(mode==='aim')c.aim=true;
  else if(mode==='reload'){
    const n=Math.min(weapon.capacity-s.mag,count(s,'ammo'));
    add(s,'ammo',-n);s.mag+=n;
  }else if(mode==='melee'||shoot||counter){
    if(shoot){s.mag--;s.noise+=2;}
    const base=shoot?weapon.damage:s.integrity>0?(meleeWeapons[s.weapon]||13):10;
    const landed=counter||roll(c.aim?97:shoot?78:89);
    exchange.miss=!landed;
    exchange.critical=landed&&!counter&&roll(12);
    const dealt=landed?Math.round((base+(counter?11:0))*(exchange.critical?1.6:1)):0;
    exchange.enemyDamage=Math.min(c.hp,dealt);
    c.hp-=exchange.enemyDamage;
    c.aim=false;s.integrity=Math.max(0,s.integrity-2);
    log(s,landed?(counter?'반격':exchange.critical?'치명타':'공격')+' · 적에게 피해 '+exchange.enemyDamage:'공격이 빗나갔습니다.');
    if(c.hp===0){
      finishEncounter(s,c,'victory',exchange);
      s.rep+=2;s.trip.bag.scrap=(s.trip.bag.scrap||0)+2;
      return log(s,'교전 승리 · 명성 +2, 고철 +2');
    }
  }

  const defending=mode==='guard';
  exchange.enemyAction=counter?'행동 차단':intent.title;
  const attacking=!counter&&intent.kind!=='recover';
  if(attacking){
    const raw=intent.raw+rand(5);
    const unguarded=Math.max(1,raw-(count(s,'armor')?4:0));
    const received=defending?Math.max(1,Math.round(unguarded*(intent.kind==='heavy'?.20:.38))):unguarded;
    exchange.blocked=unguarded-received;
    exchange.playerDamage=received;
    if(defending && intent.kind==='heavy'){
      c.counter=true;exchange.counterReady=true;
      log(s,'강타 방어 · 반격 준비 완료');
    }
    if(!defending&&roll(13))c.bleed=2;
    if(!defending&&c.enemy>=4&&roll(10))c.infection=3;
  }
  exchange.statusDamage=(c.bleed>0?3:0)+(c.infection>0?2:0);
  exchange.playerDamage=Math.min(s.hp,exchange.playerDamage+exchange.statusDamage);
  s.hp-=exchange.playerDamage;
  c.bleed=Math.max(0,(c.bleed||0)-1);
  c.infection=Math.max(0,(c.infection||0)-1);
  if(!s.hp){
    finishEncounter(s,c,'defeat',exchange);
    s.hp=15;s.integrity=Math.max(0,s.integrity-20);
    log(s,'전투 패배 · 부상으로 강제 복귀');
    return finishTrip(s,true);
  }
  c.exchanges=[exchange,...(c.exchanges||[])].slice(0,4);
  log(s,'교전 '+c.round+'턴 · '+available.title+' / '+exchange.enemyAction+(exchange.playerDamage?' · 상인 피해 '+exchange.playerDamage:''));
  c.round++;
}
function next(s) {
  need(!s.trip,'먼저 탐험에서 복귀하세요.');
  staffTurn(s);
  if(s.phase==='day') {
    s.phase='night';s.guard=false;
    log(s,'밤이 되었습니다. 경비에 합류하거나 직접 탐험할 수 있습니다.');
  } else {
    const risk=Math.max(8,12+s.noise*3+s.level*5+(clear(s)===13?35:0));
    if(s.day>=2 && (s.day===3 || roll(risk))) {
      const attack=12+s.level*9+s.noise*2+rand(16)+(clear(s)===13?20:0);
      const power=defense(s);
      for(const d of s.defenses) {
        const f=defenses[d.id];
        if(d.hp>0 && f.slice(5).every(k=>count(s,k)>0)) for(const k of f.slice(5))add(s,k,-1);
        d.hp=Math.max(0,d.hp-(power>=attack?4:14));
      }
      s.lastRaid={attack,power,day:s.day};
      if(power*1.75<attack) return close(s,'방어 실패 · 상점이 함락됐습니다.');
      if(power<attack) {
        s.wall=Math.max(0,s.wall-20);changeCash(s,-Math.min(s.coins,100));
        if(count(s,'food'))add(s,'food',-1);
        log(s,'부분 방어 · 내구도 −20, 물자 일부 손실');
      } else {s.rep+=4;log(s,'습격 방어 성공 · 명성 +4');}
      if(s.wall===0)return close(s,'방어 실패 · 상점 내구도가 0이 됐습니다.');
    }
    if(s.coins<upkeep(s))return close(s,'파산 · 마감 비용을 지불하지 못했습니다.');
    const cost=upkeep(s);
    const cash=dayCash(s);
    s.coins-=cost;
    const meals=consumption(s);
    const eaten=Math.min(meals,count(s,'food'));add(s,'food',-eaten);
    if(eaten<meals){s.rep=Math.max(0,s.rep-1);log(s,'직원 식량 부족 · 명성 −1');}
    s.lastSummary={...cash,day:s.day,upkeep:cost,closing:s.coins,meals,eaten};
    s.cash={opening:s.coins,received:0,spent:0};
    log(s,'일일 정산 · 운영비 '+cost+' G, 식량 '+eaten+'개');
    s.survived++;s.day++;s.phase='day';s.guard=false;
    s.hp=Math.min(100,s.hp+15);s.noise=Math.max(0,s.noise-4);
    s.customers=2+Math.floor(s.level/2);s.served=0;
  }
  if(s.event && --s.event.remaining<=0)s.event=null;
  if(!s.event && ((s.day===2 && s.phase==='day') || roll(24))) {
    const id=s.day===2 && s.phase==='day'?0:rand(events.length);
    s.event={id,remaining:events[id][1]};
    if(id===14){changeCash(s,-Math.min(s.coins,180));add(s,'food',-Math.min(2,count(s,'food')));}
    if(id===5 && s.phase==='day')s.customers*=2;
    log(s,'무전 속보 · '+events[id][0]+' / '+events[id][2]);
  }
}
const actions={
  contract(s,a) {
    const i=Number(a.id);
    const order=contracts[i];
    need(order && s.phase==='day','의뢰 납품은 낮에만 가능합니다.');
    gate(s,order[1]);
    s.contracts ||= [];
    need(!s.contracts.includes(i),'이미 끝난 의뢰입니다.');
    take(s,order[2]);changeCash(s,order[3]);s.rep+=order[4];s.contracts.push(i);
    log(s,order[0]+' 완료 · +'+order[3]+' G / 명성 +'+order[4]);
  },
  next, sell:sale, guestDeal,
  display(s,a) {
    const k=a.item;const item=Object.hasOwn(items,k)?items[k]:null;need(item,'상품이 없습니다.');
    const existing=s.display[k];need(existing || Object.keys(s.display).length<capacity(s),'선반이 가득 찼습니다.');
    const type=Number(a.shelf);
    need(s.shelves.includes(type) && shelfAccepts(type,k),'이 상품을 진열할 수 없는 선반입니다.');
    const used=Object.entries(s.display).filter(([id,e])=>id!==k && e.type===type).length;
    need(used<s.shelves.filter(i=>i===type).length*shelves[type][2],'해당 선반에 빈 칸이 없습니다.');
    const qty=Number(a.qty),price=Number(a.price);
    need(Number.isInteger(qty)&&qty>0&&qty<=shelves[type][3]&&qty<=sellableStock(s,k)+(existing?.qty||0),'수량이 판매 가능한 재고 또는 선반 한도를 초과합니다.');
    need(Number.isInteger(price)&&price>0&&price<=50000,'1~50,000 G를 입력하세요.');
    add(s,k,(existing?.qty||0)-qty);s.display[k]={qty,price,type};
    log(s,items[k][0]+' ×'+qty+' 진열');
  },
  remove(s,a){const e=s.display[a.item];need(e,'진열품이 없습니다.');add(s,a.item,e.qty);delete s.display[a.item];},
  shelf(s,a){
    const i=Number(a.id);
    const f=shelves[i];
    need(f,'선반이 없습니다.');
    need(a.mode==='craft','선반은 창고 재료로 제작할 수 있습니다.');
    gate(s,f[1]);
    const before=capacity(s);
    need(before<levels[s.level-1][2],'현재 레벨의 진열 한도에 도달했습니다.');
    take(s,f[4]);
    s.shelves.push(i);
    log(s,f[0]+' 제작 완료 · 진열 '+(capacity(s)-before)+'칸 추가');
  },
  upgrade(s){const f=levels[s.level];need(f,'이미 최고 레벨입니다.');need(s.rep>=f[4],'명성이 부족합니다.');pay(s,f[3]);take(s,f[5]);++s.level;s.wall=100;s.rep+=3;log(s,'상점 Lv.'+s.level+' · '+f[0]);},
  hire(s,a){const i=Number(a.id);const r=roles[i];need(r,'직업이 없습니다.');gate(s,i===6?5:[4,5,7,8,9].includes(i)?3:1);need(s.staff.length<levels[s.level-1][1],'직원 정원이 가득 찼습니다.');pay(s,r[1]*2);s.staff.push({name:['민수','유진','현우','수아','태호','혜진','진우','소연','지수','서윤','도현','지현'][s.staff.length],role:i,job:'rest',target:0,injury:0});log(s,r[0]+' 고용');},
  assign(s,a){const e=s.staff[Number(a.worker)];need(e && e.job!=='craft','작업 중인 직원입니다.');need(['scout','guard','rest','sell','recover'].includes(a.job),'업무가 없습니다.');const z=Number(a.zone);if(a.job==='scout')need(usable(s,z),'파견할 수 없는 지역입니다.');e.job=a.job;e.target=z;log(s,e.name+' 업무 배정');},
  facility(s,a){const i=Number(a.id);const f=facilities[i];need(f && !s.facilities.includes(i),'이미 설치했거나 없는 시설입니다.');gate(s,f[1]);pay(s,f[2]);s.facilities.push(i);log(s,f[0]+' 개방');},
  craft(s,a){
    const i=Number(a.id),w=Number(a.worker),e=s.staff[w],r=recipes[i];
    need(r,'제작할 수 없는 품목입니다.');
    const requirements=craftRequirements(s,r);
    need(!requirements.length,requirements.join(' · '));
    need(e && e.job==='rest' && !e.injury,'휴식 중인 건강한 직원을 선택하세요.');
    take(s,r[4]);e.job='craft';s.jobs.push({recipe:i,worker:w,turns:Math.max(1,r[2]-(e.role===4?1:0))});s.noise++;log(s,items[r[0]][0]+' 생산 시작');
  },
  build(s,a){const i=Number(a.id);const f=defenses[i];need(f && !s.defenses.some(d=>d.id===i),'이미 설치했거나 없는 시설입니다.');gate(s,f[1]);pay(s,f[3]);take(s,f[4]);s.defenses.push({id:i,hp:100});log(s,f[0]+' 설치');},
  repair(s){need(s.wall<100 || s.integrity<100 || s.defenses.some(d=>d.hp<100),'수리할 시설이나 장비가 없습니다.');take(s,{wood:2,scrap:1});s.wall=Math.min(100,s.wall+30);s.integrity=Math.min(100,s.integrity+30);for(const d of s.defenses)d.hp=Math.min(100,d.hp+30);log(s,'시설과 장비를 수리했습니다.');},
  guard(s){need(s.phase==='night' && !s.trip && s.exploredDay!==s.day,'오늘 밤에는 경비에 합류할 수 없습니다.');s.guard=true;log(s,'직접 경비에 합류 · 방어력 +20');},
  merchant(s,a){
    need(s.merchant<8,'오늘 거래 한도를 사용했습니다.');
    const k=a.item;
    const item=Object.hasOwn(items,k)?items[k]:null;
    need(item&&['buy','offer','barter'].includes(a.mode)&&(a.mode==='offer'||item[2]<=s.level+1),'거래할 수 없는 상품입니다.');
    const price=Math.round(item[1]*rate(s,k)*(s.phase==='night'?1.12:1));
    if(a.mode==='buy'){pay(s,Math.round(price*1.2));add(s,k,1);}
    else if(a.mode==='barter'){
      need(k!=='scrap','같은 품목은 교환할 수 없습니다.');
      take(s,{scrap:Math.max(2,Math.ceil(price/60))});add(s,k,1);
    }else{
      need(sellableStock(s,k)>0,'판매할 재고가 없거나 장착 중인 장비입니다.');
      take(s,{[k]:1});changeCash(s,Math.round(price*.7));
    }
    s.merchant++;log(s,'떠돌이 상인과 '+item[0]+' 거래');
  },
  equip(s,a){need(a.item==='basic'||(equipable(a.item)&&count(s,a.item)),'창고에 장비가 없습니다.');if(s.weapon!==a.item){if(s.mag)add(s,'ammo',s.mag);s.mag=0;}s.weapon=a.item;},
  heal(s,a){const k=a.item;need(['bandage','medkit'].includes(k)&&s.hp<100,'지금은 회복할 수 없습니다.');take(s,{[k]:1});s.hp=Math.min(100,s.hp+(k==='medkit'?55:25));log(s,'체력 회복 · '+s.hp+'/100');},
  explore(s,a){const z=Number(a.id);need(s.phase==='night' && !s.guard && !s.trip && s.exploredDay!==s.day && usable(s,z) && s.hp>=25,'이번 밤에는 해당 지역을 탐험할 수 없습니다.');s.exploredDay=s.day;s.lastEncounter=null;s.trip={zone:z,ap:3+(count(s,'radio')>0?1:0),bag:{},checked:[]};log(s,zones[z][0]+'에 진입했습니다.');},
  inspect(s,a){
    const t=s.trip;const i=Number(a.id);need(t && !s.combat && t.ap>0 && [0,1,2,3].includes(i) && !t.checked.includes(i),'조사할 수 없습니다.');
    t.ap--;t.checked.push(i);
    const z=zones[t.zone];const chance=z[1]-10+[10,0,-13,-20][i]-(clear(s)===6?15:0);
    if(roll(chance)){
      const k=z[3][i%3];const n=3+i+rand(4);
      t.bag[k]=(t.bag[k]||0)+n;log(s,'발견 · '+items[k][0]+' ×'+n);
      const gear=equipmentFinds[t.zone];
      if(gear&&roll(22)){
        const extra=gear[rand(gear.length)];
        t.bag[extra]=(t.bag[extra]||0)+1;
        log(s,'추가 장비 발견 · '+items[extra][0]);
      }
      if(Object.values(blueprints).some(draft=>draft.zones.includes(t.zone)))findBlueprint(s);
    }
    else if(roll(clear(s)===7?80:55)){
      const enemy=Math.min(7,Math.floor(t.zone/2)+rand(2));const hp=28+enemy*8;
      s.combat={hp,max:hp,enemy,round:1,aim:false,bleed:0,infection:0,counter:false,exchanges:[]};
      log(s,'좀비와 조우했습니다.');
    } else {
      const bad=rand(4);
      if(bad===0){s.hp=Math.max(1,s.hp-12);log(s,'조사 중 부상 · 체력 −12');}
      if(bad===1){s.integrity=Math.max(0,s.integrity-15);log(s,'장비 파손 · 내구도 −15');}
      if(bad===2){s.noise+=3;log(s,'잔해가 무너졌습니다 · 소음 +3');}
      if(bad===3)log(s,'쓸 만한 물자가 없습니다.');
    }
  },
  return(s){need(s.trip && !s.combat,'현재 복귀할 수 없습니다.');finishTrip(s);},
  fight,
};
function apply(s,a) {
  need(s.status==='active','이미 종료된 게임입니다.');
  need(Object.hasOwn(actions,a.action),'지원하지 않는 행동입니다.');
  if(s.combat)need(a.action==='fight','진행 중인 전투를 먼저 끝내세요.');
  else if(s.trip)need(['inspect','return','heal'].includes(a.action),'먼저 탐험에서 복귀하세요.');
  const day=s.day;
  actions[a.action](s,a);
  if(s.day!==day)s.merchant=0;
}
module.exports={contracts,fresh,apply,capacity,upkeep,defense,rate,usable,clear,has,tutorialStep,shelfOptions,visitor,customerOffer,equipable,unlockedBlueprint,craftRequirements,sellableStock,combatIntent,battleActions};


