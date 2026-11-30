// A family typed into the scheduling dialog instead of onto a sheet.
//
// Her question: can she put the names and the addresses in when she
// presses the button, rather than filling the Applicants sheet first?
// She can, either way round: the dialog writes the row for her, or it
// writes to them and keeps no row at all.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();
const A=SHEETS.APPLICANTS;
const typed={student:'Nina Okafor',grade:'6',parent1:'Ada Okafor',
  email1:'ada@example.com',parent2:'Ben Okafor',email2:'ben@example.com'};

console.log('typed in, and kept nowhere');
const one=schedulingTypedAll_([typed])[0];
ok(one.id==='x1','it is numbered the way the dialog numbers it: '+one.id);
ok(one.row===0,'with no row behind it');
ok(one.student==='Nina Okafor'&&one.first==='Nina','for '+one.student);
ok(one.parent==='Ada Okafor and Ben Okafor','written to '+one.parent);
ok(one.emails.length===2&&one.email==='ada@example.com, ben@example.com',
   'at '+one.email);
ok(one.gradeNum===6,'in grade '+one.gradeNum+', so the right letter finds her');
ok(one.ready===true&&one.missing==='','and she is ready to write to');

console.log('\nthe letter is the same letter');
const peek=api_schedulingPreview('x1','5-8',[typed]);
ok(/Nina/.test(peek.text),'it is about Nina');
ok(/Ada Okafor and Ben Okafor/.test(peek.text)||/Dear/.test(peek.text),
   'and addressed to her parents');
ok(peek.subject===schedulingSubject_('5-8'),'under the usual subject: '+peek.subject);

console.log('\nwhat is missing is said plainly');
[[{student:'',parent1:'A',email1:'a@b.com'},'no student name'],
 [{student:'Kid',parent1:'',email1:'a@b.com'},'no parent name'],
 [{student:'Kid',parent1:'A',email1:''},'no parent email'],
 [{student:'Kid',parent1:'A',email1:'a.example.com'},'an address with no @ in it']]
  .forEach(([f,want])=>{
    const got=schedulingTypedAll_([f])[0];
    ok(!got.ready&&got.missing.indexOf(want)!==-1,'"'+got.missing+'"');
  });
let threw='';
try { sendSchedulingEmails(['x1'],false,true,'5-8',[{student:'Kid',parent1:'A'}]); }
catch(e){ threw=e.message; }
ok(/not ready to write to/.test(threw)&&!/on Applicants first/.test(threw),
   'and sending one is refused: "'+threw+'"');

console.log('\nwriting to a family who is on no sheet');
global.__drafts.length=0;
const did=sendSchedulingEmails(['x1'],false,true,'5-8',[typed]);
ok(did.sent===1&&global.__drafts.length===1,'one draft written');
ok(global.__drafts[0].to==='ada@example.com,ben@example.com',
   'to both of them: '+global.__drafts[0].to);
ok(did.typed===1,'and the dialog is told '+did.typed+' of them had no row');
ok(rows_(A).filter(r=>trim_(r[col_(A,'Student Name')])).length===0,
   'nothing was added to the Applicants sheet');

console.log('\nor the row written for her, which is the other way round');
const made=api_schedulingAddToSheet(typed);
clearReadCache_();
ok(made.row===2&&made.student==='Nina Okafor','she is on row '+made.row+' now');
const fam=schedulingFamilies_();
ok(fam.length===1&&fam[0].student==='Nina Okafor','and in the list off the sheet');
ok(fam[0].email==='ada@example.com, ben@example.com','with both addresses: '+fam[0].email);
ok(fam[0].grade==='6'&&fam[0].ready,'her grade came across, and she is ready');
ok(trim_(readCell_(A,2,'Parent 2 Name'))==='Ben Okafor','the second parent too');
let noName='';
try { api_schedulingAddToSheet({parent1:'A',email1:'a@b.com'}); }
catch(e){ noName=e.message; }
ok(/name first/.test(noName),'a row with no student is refused: "'+noName+'"');

console.log('\nand from then on she is marked like everybody else');
global.__drafts.length=0;
const again=sendSchedulingEmails([String(made.row)],false,true,'5-8',[]);
clearReadCache_();
ok(again.sent===1&&again.typed===0,'one letter, none of them typed in');
ok(/drafted/.test(trim_(readCell_(A,2,'Scheduling Email Sent'))),
   'Scheduling Email Sent reads "'+trim_(readCell_(A,2,'Scheduling Email Sent'))+'"');

console.log('\nthe two of them together');
global.__drafts.length=0;
const both=sendSchedulingEmails([String(made.row),'x1'],false,true,'5-8',
  [{student:'Theo Vance',grade:'6',parent1:'Mia Vance',email1:'mia@example.com'}]);
ok(both.sent===2&&global.__drafts.length===2,'two letters: one off the sheet, one typed');
ok(both.typed===1,'and one of them had nowhere to be marked');
ok(global.__drafts.map(d=>d.to).indexOf('mia@example.com')!==-1,
   'Theo\'s mother heard: '+global.__drafts.map(d=>d.to).join(' and '));

console.log('\nand the dialog knows which grades each letter is for');
{
  const letters=api_schedulingFamilies().letters;
  ok(letters.length>1,letters.length+' letters to choose between');
  ok(letters.every(l=>typeof l.lo==='number'&&typeof l.hi==='number'),
     'each one says which grades it covers: '+
     letters.map(l=>l.key+' ('+l.lo+'-'+l.hi+')').join(', '));
  /* Without those the dialog cannot tell who is in the band she has
   * picked, and nobody comes up ticked. */
}

console.log('\nthe dialog asks for it');
global.__dialogs.length=0;
showSchedulingDialog();
const html=String(global.__dialogs[0].html||'');
['ts','tg','tp1','te1','tp2','te2'].forEach(id=>
  ok(html.indexOf('id="'+id+'"')!==-1,'a box for '+id));
ok(html.indexOf('Type a family in')!==-1,'under "Type a family in"');
ok(/Put them on the Applicants sheet as well/.test(html),
   'with the choice of keeping the row, ticked to begin with');
ok(/api_schedulingAddToSheet/.test(html)&&/window\.__typed/.test(html),
   'and both ways out of it wired up');

console.log('\nshe can write to a family without touching a sheet.');
