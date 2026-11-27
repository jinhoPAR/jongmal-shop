const items = {
  wood:['목재',45,1], scrap:['고철',75,1], cloth:['천 조각',55,1], water:['생수',120,1],
  food:['통조림',180,2], bandage:['붕대',240,2], ration:['전투식량',430,2],
  plate:['철판',250,3], parts:['기계 부품',380,3], circuit:['회로 기판',520,3],
  fuel:['연료',350,3], battery:['건전지',200,3], medkit:['구급상자',670,2],
  reinforced:['강화 철판',700,3], advanced:['고급 부품',1050,4], pipe:['쇠파이프',620,4],
  axe:['구조용 도끼',920,4], armor:['방호복',1400,4], radio:['휴대 무전기',1200,4],
  pistol:['권총',1650,5], rifle:['소총',3600,5], ammo:['탄약',100,5],
  revolver:['리볼버',2450,5], shotgun:['산탄총',3850,5], carbine:['카빈',4800,5],
  bat:['나무 배트',290,4], crowbar:['쇠지렛대',550,4], hammer:['대형 망치',910,4],
  machete:['마체테',980,4], spear:['폐철 창',780,4],
  smg:['기관단총',3100,5], marksman:['정밀 소총',5400,5], lever:['레버식 소총',3200,5], heavy:['중기관총',6600,5],
};
const meleeWeapons={basic:13,bat:16,pipe:19,crowbar:22,axe:24,spear:25,machete:27,hammer:29};
const rangedWeapons={
  pistol:{capacity:6,damage:29},revolver:{capacity:6,damage:34},
  shotgun:{capacity:4,damage:43},rifle:{capacity:8,damage:37},carbine:{capacity:8,damage:41},
  smg:{capacity:10,damage:31},marksman:{capacity:4,damage:49},lever:{capacity:5,damage:40},heavy:{capacity:10,damage:47},
};
const blueprints={
  pistol:{zones:[5,9],chance:4},revolver:{zones:[5,12],chance:3},
  shotgun:{zones:[5,10],chance:3},rifle:{zones:[9,10],chance:3},
  carbine:{zones:[9,12],chance:2},
  smg:{zones:[5,8],chance:2},marksman:{zones:[10,12],chance:2},lever:{zones:[7,9],chance:3},heavy:{zones:[9,10],chance:2},
};
const equipmentFinds={0:['bat'],4:['crowbar','hammer'],5:['smg','machete'],7:['hammer','lever'],8:['spear','smg'],9:['marksman','heavy'],10:['heavy','marksman'],12:['lever','spear']};
const zones = [
  ['버려진 주택가',95,1,['wood','water','cloth']], ['폐편의점',90,1,['food','water','battery']],
  ['대형 마트',80,1,['food','cloth','ration']], ['폐주유소',75,2,['fuel','battery','scrap']],
  ['건설 현장',70,2,['wood','plate','scrap']], ['경찰서',65,3,['armor','pipe','ammo']],
  ['종합병원',60,2,['bandage','medkit','cloth']], ['공업단지',55,3,['scrap','parts','plate']],
  ['지하철역',45,3,['circuit','battery','parts']], ['군사기지',35,4,['pistol','ammo','ration']],
  ['추락한 수송기',60,1,['rifle','ammo','ration']], ['버려진 보급 차량',85,1,['food','water','ration']],
  ['비밀 지하 벙커',55,1,['advanced','radio','armor']], ['격리 연구소',50,1,['medkit','advanced','circuit']],
];
const roles = [
  ['일반 생존자',70,'기본 업무','staff-survivor'],['탐색가',105,'파견 성공률 +15%','staff-scout'],
  ['운반꾼',95,'탐색 획득량 +2','staff-carrier'],['요리사',115,'식량 생산량 +2','staff-cook'],
  ['기술자',140,'생산 시간 1턴 단축','staff-tech'],['대장장이',155,'장비 생산량 +1','staff-smith'],
  ['총기 기술자',200,'원거리 장비 생산량 +1','staff-arms'],['상인',120,'손님 예산 내 판매가 최대 +12%','staff-trader'],
  ['의사',150,'마감 시 체력 +10','staff-doctor'],['용병',160,'경비 시 방어력 +30','staff-mercenary'],
];
const facilities = [
  ['간이 작업대',1,0],['조리대',2,480],['식량 보존대',2,650],['부품 제작대',3,1400],
  ['무기 제작대',4,2300],['방어구 제작대',4,2100],['총기 제작대',5,3900],
];
const recipes = [
  ['water',3,1,0,{cloth:1,water:1}], ['bandage',2,1,0,{cloth:3}],
  ['food',3,1,1,{water:1,ration:1}], ['ration',3,1,2,{food:2,water:1}],
  ['parts',2,1,3,{scrap:5}], ['reinforced',2,2,3,{plate:4,parts:2}],
  ['advanced',2,2,3,{parts:2,circuit:1}], ['pipe',1,1,4,{scrap:4,wood:2}],
  ['axe',1,2,4,{wood:3,plate:3,parts:1}], ['radio',1,2,4,{circuit:1,battery:2,parts:1}],
  ['armor',1,2,5,{cloth:5,plate:4}], ['ammo',8,1,6,{scrap:3,parts:1}],
  ['pistol',1,3,6,{advanced:2,parts:3}], ['rifle',1,3,6,{advanced:4,reinforced:3}],
  ['revolver',1,3,6,{advanced:2,parts:4,plate:2}], ['shotgun',1,3,6,{advanced:3,reinforced:3,wood:2}],
  ['carbine',1,4,6,{advanced:5,reinforced:4,circuit:1}],
  ['bat',1,1,0,{wood:4,cloth:1}], ['crowbar',1,1,4,{scrap:4,plate:1}],
  ['hammer',1,2,4,{wood:3,plate:4,parts:1}], ['machete',1,2,4,{scrap:3,reinforced:2}],
  ['spear',1,1,4,{wood:4,plate:2,cloth:1}],
  ['smg',1,3,6,{advanced:3,parts:3}], ['marksman',1,4,6,{advanced:5,reinforced:3}],
  ['lever',1,3,6,{advanced:2,parts:4,wood:2}], ['heavy',1,4,6,{advanced:6,reinforced:6,parts:3}],
];
const defenses = [
  ['나무 바리케이드',1,10,150,{wood:4}], ['철조망',2,20,450,{scrap:5}],
  ['철제 방벽',3,40,950,{plate:4}], ['감시탑',3,25,1200,{wood:8,parts:2}],
  ['화염 방어벽',4,65,2100,{reinforced:4},'fuel'], ['경비 초소',4,50,2300,{plate:6,wood:6}],
  ['자동 터렛',5,100,4000,{advanced:4,reinforced:5},'ammo','battery'],
  ['강화 외벽',5,150,5600,{reinforced:9}],
];
const shelves = [
  ['간이 나무 선반',1,2,10,400,{wood:10,scrap:3}], ['일반 선반',2,4,20,1200,{wood:18,scrap:6}],
  ['철제 선반',3,6,30,3000,{plate:14,parts:4}], ['대형 진열대',4,8,50,6000,{plate:20,parts:8}],
  ['무기 진열대',4,4,5,8000,{reinforced:12,parts:6},4], ['총기 진열대',5,4,3,12000,{reinforced:16,advanced:6},5],
];
const levels = [
  ['간이 상점',2,6],['생존자 보급 상점',4,12,5000,15,{wood:30,scrap:15}],
  ['종합 자재 거래소',6,20,15000,35,{plate:30,parts:20}],
  ['생존 장비 전문점',9,32,40000,60,{reinforced:40,parts:35}],
  ['최후의 무역 요새',12,48,100000,90,{advanced:50,reinforced:60}],
];
const events = [
  ['식량 품귀',6,'보존식량 시세 +80%'],['의료품 부족',8,'의료품 시세 +60%'],
  ['연료 공급 중단',6,'연료 시세 +100%'],['고철 대량 유통',4,'고철 시세 −40%'],
  ['무장 생존자 유입',6,'무기 시세 +50%'],['난민 집단 방문',2,'고객 수 2배'],
  ['폭우',2,'야외 탐색 성공률 −15%'],['짙은 안개',2,'좀비 조우 가능성 증가'],
  ['직원 식중독',2,'첫 직원 작업 불가'],['보급 차량 발견',2,'특수 지역 개방',11],
  ['수송기 추락',3,'특수 지역 개방',10],['지하 벙커 발견',4,'특수 지역 개방',12],
  ['연구소 신호',4,'특수 지역 개방',13],['대규모 좀비 이동',4,'습격 위험 증가'],
  ['도둑 침입',1,'자금과 식량 손실'],
];
module.exports = {items,zones,roles,facilities,recipes,defenses,shelves,levels,events,meleeWeapons,rangedWeapons,blueprints,equipmentFinds};


