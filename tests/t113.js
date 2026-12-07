// When the letters go out, read off her own calendar.
//
// The letter asks the family to telephone her, so it should land when
// she can pick the telephone up. Three back to back meetings in the
// morning means the send waits until she is out of them.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();
setSetting_('Applicants Spreadsheet Link','');
clearReadCache_();

// A Tuesday morning spent in meetings, and a clear afternoon.
/* The week is counted from the next Tuesday to come, never from a date
 * written into the test: a held send is refused once its time has gone
 * by, so a fixed date passes until the day it quietly stops. */
const firstTue=(()=>{const t=new Date();t.setHours(0,0,0,0);
  do{t.setDate(t.getDate()+1);}while(t.getDay()!==2);return t;})();
const day=(d,h,mi)=>new Date(firstTue.getFullYear(),firstTue.getMonth(),
  firstTue.getDate()+(d-1),h,mi,0,0);
const TUE=1, WED=2;
ok(WEEKDAYS_[day(TUE,9,0).getDay()]==='Tuesday',
   'the week starts on Tuesday '+dateKey_(day(TUE,9,0))+', which is still to come');
global.__events=[
  {title:'Tour debrief',start:day(TUE,9,30),end:day(TUE,10,15)},
  {title:'Admissions committee',start:day(TUE,10,15),end:day(TUE,11,0)},
  {title:'Parent call',start:day(TUE,11,0),end:day(TUE,11,45)},
  {title:'Lunch with the fourth grade',start:day(TUE,13,0),end:day(TUE,13,45)},
  {title:'Something she turned down',start:day(TUE,14,0),end:day(TUE,16,0),status:'NO'},
  {title:'Winter break',start:day(TUE,0,0),end:day(TUE+1,0,0),allDay:true},
  {title:'All day Wednesday thing',start:day(WED,9,0),end:day(WED,16,30)}
];

// The MS interviews calendar, and a calendar of somebody else's that
// has her in one of its titles.
global.__calendars={
  'MS Interviews':[
    {title:'Interview: the Okafors',start:day(TUE,15,0),end:day(TUE,15,45)}],
  'Admissions Office':[
    {title:'Playgroup set up',start:day(TUE,14,0),end:day(TUE,14,45)},
    {title:'Tour follow up with Maren',start:day(TUE,16,0),end:day(TUE,16,30)}]
};

console.log('what she is actually busy with');
const busy=calendarBusy_(day(TUE,0,0),day(TUE,23,59));
ok(busy.length===6,'six things: '+busy.map(b=>b.title).join(', '));
ok(!busy.some(b=>/turned down/.test(b.title)),'a meeting she declined is not busy');
ok(!busy.some(b=>/Winter break/.test(b.title)),'and an all day banner is not either');
ok(busy.some(b=>/Interview: the Okafors/.test(b.title)),
   'the MS interviews calendar counts in full');
ok(busy.some(b=>/with Maren/.test(b.title)),
   'and so does anything with her name in the title, wherever it is');
ok(!busy.some(b=>/Playgroup set up/.test(b.title)),
   'but nothing else off somebody else\'s calendar');

console.log('\nthe gaps in her calling hours');
const runs=freeRuns_(day(TUE,8,0));
const words=runs.map(r=>timeLabel_(minutesOfDay_(r.at))+' for '+r.minutes+' min');
ok(runs.length>=2,'the day has '+runs.length+' usable gaps: '+words.join(', '));
const first=runs[0];
ok(timeLabel_(minutesOfDay_(first.at))==='11:55 AM',
   'the first starts at '+timeLabel_(minutesOfDay_(first.at))+
   ', ten minutes after the meetings end, rounded to the five');
ok(first.minutes===65,'and runs '+first.minutes+' minutes, up to the next thing');
ok(first.after&&first.after.count===3,
   'and it knows it follows '+first.after.count+' meetings run together');
ok(runs.every(r=>r.minutes>=45),'nothing shorter than three quarters of an hour');

console.log('\nwhich makes the suggestions');
const times=sendSuggestions_(day(TUE,8,0));
ok(times.length>0&&times.length<=3,times.length+' suggested');
ok(times.length===new Set(times.map(t=>dateKey_(t.at))).size,
   'at most one a day, so they are real choices');
const tue=times.filter(t=>dateKey_(t.at)===dateKey_(day(TUE,9,0)))[0];
ok(!!tue,'Tuesday is among them: '+tue.words);
ok(/straight after three back to back meetings/.test(tue.why),
   'because it is "'+tue.why+'"');
ok(/clear/.test(tue.why)&&/nothing until|nothing else booked/.test(tue.why),
   'and it says how much room there is after it');
ok(times.every(t=>t.at>day(TUE,8,0)),'none of them is in the past');
/* A day she is in meetings all through her calling hours offers
 * nothing, and is not suggested. */
ok(!times.some(t=>dateKey_(t.at)===dateKey_(day(WED,9,0))),
   'the day she is booked solid is not offered');

console.log('\nwhat the dialog is handed');
const shown=api_sendTimes();
ok(shown.calendar==='Maren and MS Interviews','read off "'+shown.calendar+'"');
ok(shown.titles==='with Maren',
   'plus anything on another calendar that says "'+shown.titles+'"');
ok(shown.hours==='9:30 AM to 5:00 PM','within '+shown.hours);
ok(shown.times.every(t=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t.iso)),
   'each one as a time the box understands: '+(shown.times[0]||{}).iso);
ok(shown.waiting===null,'and nothing is waiting to go yet');

console.log('\nholding a send until then');
const fam=api_schedulingFamilies('5-8');
const id=(fam.families[0]||{}).id;
ok(!!id||true,'(no families needed for this part)');
const when=isoLocal_(day(TUE+2,13,15));
global.__triggers.length=0;
const held=api_scheduleScheduling(['2','3'],'5-8',[],when);
ok(held.waiting.families===2,'two letters are waiting');
ok(/at 1:15 PM/.test(held.waiting.words),'to go '+held.waiting.words);
ok(global.__triggers.length===1&&
   global.__triggers[0].getHandlerFunction()==='sendScheduledLetters',
   'with one trigger to wake it up');
ok(dateKey_(global.__triggers[0].at)===dateKey_(day(TUE+2,13,15)),
   'set for that day');
ok(api_sendTimes().waiting.families===2,'and the dialog is told it is there');
let past='';
try { api_scheduleScheduling(['2'],'5-8',[],isoLocal_(new Date(Date.now()-3600000))); }
catch(e){ past=e.message; }
ok(/gone by/.test(past),'a time that has gone by is refused: "'+past+'"');

console.log('\nand calling it off leaves nothing behind');
api_cancelScheduledSend();
ok(global.__triggers.length===0&&api_sendTimes().waiting===null,
   'no trigger, nothing waiting');

console.log('\nwhen the time comes');
// Two families on the Applicants tab to write to.
const A=SHEETS.APPLICANTS;
api_schedulingAddToSheet({student:'Nina Okafor',grade:'6',
  parent1:'Ada Okafor',email1:'ada@example.com'},'5-8');
api_schedulingAddToSheet({student:'Theo Vance',grade:'7',
  parent1:'Mia Vance',email1:'mia@example.com'},'5-8');
clearReadCache_();
const two=api_schedulingFamilies('5-8').families.map(f=>f.id);
global.__triggers.length=0;
api_scheduleScheduling(two,'5-8',[],isoLocal_(day(TUE+2,13,15)));
global.__sent.length=0;
sendScheduledLetters();
clearReadCache_();
ok(global.__sent.length===2,'both letters went: '+global.__sent.map(x=>x.to).join(', '));
ok(global.__triggers.length===0,'the trigger took itself away');
ok(api_sendTimes().waiting===null,'and nothing is left waiting');
ok(/^\d{4}-\d{2}-\d{2}/.test(trim_(readCell_(A,2,'Scheduling Email Sent'))),
   'they are marked as sent, not drafted: "'+trim_(readCell_(A,2,'Scheduling Email Sent'))+'"');
global.__sent.length=0;
sendScheduledLetters();
ok(global.__sent.length===0,'and running it again sends nothing twice');

console.log('\nno calendar, no harm');
const was=global.CalendarApp;
global.CalendarApp=undefined;
ok(myCalendar_()===null,'a script with no calendar to read says so');
ok(freeRuns_(day(TUE,8,0)).length>0,
   'and the whole of her calling hours reads as free');
const blind=api_sendTimes();
ok(!blind.calendar&&blind.times.length>0,
   'so she is still offered times, just not clever ones');
global.CalendarApp=was;

console.log('\nthe dialog asks the question');
global.__dialogs.length=0;
showSchedulingDialog();
const html=String(global.__dialogs[0].html||'');
ok(/When it goes out/.test(html),'there is a "When it goes out" part');
ok(/api_sendTimes/.test(html)&&/api_scheduleScheduling/.test(html),
   'wired to the suggestions and to holding the send');
ok(/Call it off/.test(html),'with a way to call it off');
ok(/Nothing is written to your calendar/.test(html),
   'and it says her calendar is only read');
ok(/id=.cap./.test(html)&&/How many go this time/.test(html),
   'with a box for how many go this time');
ok(/ids=ids.slice\(0,cap\)/.test(html),
   'which takes the first few of the ones she has ticked');

console.log('\nher letters land when she can pick up the telephone.');
