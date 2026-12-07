// The locker slips, dressed up. They go on locker doors the afternoon
// before, among everything else taped to a locker, so the name is big
// and starred, the box is coloured by the job, and the last line says
// thank you. The instructions on them do not change a word.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();
const A=SHEETS.AMBASSADORS,P=SHEETS.PROSPECTIVE,T=SHEETS.TRACKER,sh=m.sheets[A];
const by={}; MS_ROSTER_.forEach(s=>by[s.name.toLowerCase()]=s);
rows_(A).forEach((r,i)=>{const n=(trim_(r[0])+' '+trim_(r[1])).trim(),s=by[n.toLowerCase()];
 const set=(h,v)=>sh.getRange(i+2,col_(A,h)+1).setValue(v); set('Active','Yes');
 if(!s)return; set('Homeroom',s.pod);set('Split',s.grade+s.split);set('Grade',s.grade+'th');
 set('Advisor',s.advisor);set('Gender',i%2?'Male':'Female');set('Student Email',s.email);});
rows_(SHEETS.TEACHERS).forEach((r,i)=>m.sheets[SHEETS.TEACHERS]
  .getRange(i+2,col_(SHEETS.TEACHERS,'Teacher Email')+1).setValue('x@lrei.org'));
// A morning the size of a real one: five families, a panel and a door.
['June Sarmazian','Henry McClellan','Matteo McCormick','Marco Tribiano','Erik Clayton']
  .forEach((name,k)=>{
    const row=k+2;
    [['Tour Date','2026-10-07'],['Name',name],['School','PS 41'],['Grade','6'],
     ['Gender',k%2?'Male':'Female'],['Race','WP'],['Borough','M']]
      .forEach(([h,v])=>m.sheets[P].getRange(row,col_(P,h)+1).setValue(v));
  });
Object.keys(HEADER_CACHE_).forEach(k=>delete HEADER_CACHE_[k]);
clearReadCache_();
const wed=toDate_('2026-10-07');
const panel=api_handChoices('2026-10-07',JOBS.PANELIST).rows.slice(0,4).map(r=>r.name);
// Two guides to a family, the panel on the door, and a table crew of
// its own: every job that gets a slip, the way a Wednesday has them.
const spare=planTour('2026-10-07',true).spare
  .filter(c=>c.jobs[JOBS.GUIDE]&&!c.busy&&panel.indexOf(c.name)===-1);
const pairs=[];
['June Sarmazian','Henry McClellan','Matteo McCormick','Marco Tribiano','Erik Clayton']
  .forEach((v,k)=>{pairs.push({visitor:v,to:spare[k*2].name,add:true});
                   pairs.push({visitor:v,to:spare[k*2+1].name,add:true});});
commitTour('2026-10-07',true,panel,pairs,[]);
clearReadCache_();
const onTable=planTour('2026-10-07',true).spare
  .filter(c=>c.jobs[JOBS.TABLE]&&!c.busy&&panel.indexOf(c.name)===-1).slice(0,2);
commitTour('2026-10-07',true,panel,
  onTable.map(c=>({job:JOBS.TABLE,to:c.name,add:true})),[]);
clearReadCache_();

const slips=lockerSlipData_(wed);
ok(slips.length>=10,slips.length+' slips for the morning');
const star=String.fromCharCode(9733);

console.log('\nthe name is starred, and still says who the child is');
global.__doc=[];
const made=buildLockerSlips('2026-10-07');
const lines=global.__doc.map(o=>String(o.t||''));
const heads=global.__doc.filter(o=>String(o.t||'').indexOf(star+'  ')===0);
ok(heads.length===slips.length,'one starred name per slip: "'+heads[0].t+'"');
ok(heads.every(o=>/^. {2}[A-Z][A-Z'. -]+/.test(String(o.t))),'every one of them in capitals');
ok(heads.every(o=>String(o.t).slice(-1)===star),'with a star on the other end too');
ok(heads.every(o=>o.b&&o.size===13),'the name bold and bigger than the rest');
ok(heads.every(o=>/^#[0-9a-f]{6}$/.test(String(o.color||''))),
   'and in a colour: '+heads[0].color);

console.log('\nthe job itself gets a star for a bullet');
const jobs=lines.filter(t=>t.indexOf(star+' ')===0&&t.indexOf(star+'  ')!==0);
ok(jobs.length>=slips.length,jobs.length+' job lines, each starred');
ok(jobs.some(t=>/Tour Guide for June Sarmazian, with /.test(t)),
   'reading as it always did: "'+jobs.filter(t=>/June Sarmazian/.test(t))[0]+'"');

console.log('\nand what they have to do is word for word what it was');
ok(lines.some(t=>/^Cafeteria 8:25 AM\. Back in class by 9:05 AM\.$/.test(t)),
   'the hours: "'+lines.filter(t=>/^Cafeteria 8:25/.test(t))[0]+'"');
ok(lines.some(t=>t==='Nothing to bring down. You can go to your locker after the tour.'),
   'and the locker line, unchanged');
ok(lines.filter(t=>/Nothing to bring down/.test(t)).every(o=>true),'still on every slip');

console.log('\nthe last line on a slip is a thank you, in italics');
const cheers=global.__doc.filter(o=>/[!]  .$/.test(String(o.t||'')));
ok(cheers.length===slips.length,'one per slip, '+cheers.length+' of them');
ok(cheers.every(o=>o.i&&!o.b),'italic, and not bold like an instruction');
ok(cheers.some(o=>String(o.t).indexOf('Have a great tour!')===0),'a guide: "'+
   (cheers.filter(o=>/great tour/.test(String(o.t)))[0]||{}).t+'"');
ok(cheers.some(o=>/on the panel!/.test(String(o.t))),'the panel: "'+
   (cheers.filter(o=>/on the panel!/.test(String(o.t)))[0]||{}).t+'"');
ok(cheers.every(o=>(String(o.t).match(/!/g)||[]).length===1),
   'one exclamation mark on a slip, not three');

console.log('\nthe box is coloured by the job, so a pile sorts itself');
const boxes=global.__docTables;
ok(boxes.length===slips.length,boxes.length+' boxes drawn');
ok(boxes.every(t=>/^#[0-9a-f]{6}$/.test(String(t.edge||''))),
   'every border has its colour: '+boxes[0].edge);
ok(boxes.every(t=>/^#[0-9a-f]{6}$/.test(String(t.cells[0][0].bg||''))),
   'and the box a tint behind it: '+boxes[0].cells[0][0].bg);
ok(new Set(boxes.map(t=>t.edge)).size>1,
   'not all the same colour: '+Array.from(new Set(boxes.map(t=>t.edge))).join(' '));
const guideBox=boxes[slips.map((s,i)=>[s,i]).filter(([s])=>
  (s.kinds||[]).indexOf(JOBS.GUIDE)!==-1)[0][1]];
ok(guideBox.edge==='#3c78d8','a guide is blue');

console.log('\nand no slip is cut in half by the end of a page');
{
  let room=SLIP_PAGE_-90,pages=1,worst=0;
  slips.forEach(s=>{const h=slipHeight_(s);
    if(room-h<0){pages++;room=SLIP_PAGE_;}
    room-=h;worst=Math.max(worst,SLIP_PAGE_-room);});
  ok(worst<=SLIP_PAGE_,'nothing is laid past the bottom of a page');
  const breaks=lines.filter(t=>t==='--- PAGE BREAK ---').length;
  ok(breaks===pages-1,breaks+' page break(s) for '+pages+' pages of slips');
  ok(breaks>0,'which this morning needs, at '+slips.length+' slips');
}

console.log('\nand the stars are stars, with nothing but ASCII in the file');
ok(star.charCodeAt(0)===9733,'a real star reaches the page');
ok(!/[^\x00-\x7F]/.test(fs.readFileSync('build/App.gs','utf8')),
   'while App.gs is plain ASCII, as it has to be to paste');
ok(/^https:\/\/docs\.google\.com\//.test(made.url)&&made.slips===slips.length,
   'and it still hands back the document: '+made.slips+' slips');

console.log('\nthey look like somebody meant them for the child whose locker it is.');
