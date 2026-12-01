// The applicants read off the spreadsheet the application data
// formatter fills, instead of being typed onto a sheet here.
//
// That spreadsheet has a tab per division and its own names for its
// columns, and the K and Pre-K tab has no parents on it at all. None of
// that is known to the script in advance: the tabs are matched by their
// names and the columns by what their headers say, and what it decided
// is shown in the dialog so a wrong guess is visible.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();

// The formatter's spreadsheet, as near as makes no difference: its own
// column names, a first and last name on one tab, and nothing but the
// children on the Pre-K one.
const ID='1L-formatter-example';
const book=m.book(ID,'Application Data 2027-28',{
  'Applications 5th-8th':[
    ['Applicant Name','Grade Applying To','Parent 1 Name','Parent 1 Email',
     'Parent 2 Name','Parent 2 Email'],
    ['Nina Okafor','6','Ada Okafor','ada@example.com','Ben Okafor','ben@example.com'],
    ['Theo Vance','7','Mia Vance','mia@example.com','',''],
    ['Juno Park','5','','','','']],
  'Applications 1st-4th':[
    ['First Name','Last Name','Entering Grade','Parent Name','Parent Email','Notes'],
    ['Pia','Lindqvist','3','Karin Lindqvist','karin@example.com','']],
  'Pre-K and K':[
    ['Student Name','Grade','Date of Birth'],
    ['Sam Ferris','Pre-K','2022-04-01'],
    ['Opal Reed','K','2021-09-12']]
});
setSetting_('Applicants Spreadsheet Link',
  'https://docs.google.com/spreadsheets/d/'+ID+'/edit#gid=0');
clearReadCache_();

console.log('it finds the tab for each division by its name');
[['5-8','Applications 5th-8th'],['1-4','Applications 1st-4th'],
 ['K/Pre-K','Pre-K and K']].forEach(([key,tab])=>{
  const where=applicantsTab_(key);
  ok(!where.here&&where.tab===tab,key+' is read off "'+where.tab+'"');
  ok(where.file==='Application Data 2027-28','in '+where.file);
});

console.log('\nand works out which column is which');
const note=api_schedulingFamilies('5-8').source;
ok(note.student==='Applicant Name','the name comes from "'+note.student+'"');
ok(note.grade==='Grade Applying To','the grade from "'+note.grade+'"');
ok(note.parents.join(' / ')==='Parent 1 Name + Parent 1 Email / Parent 2 Name + Parent 2 Email',
   'the parents from '+note.parents.join(' and '));
ok(note.rows===3,note.rows+' families on that tab');

console.log('\nso the names are hers without typing them');
const ms=api_schedulingFamilies('5-8').families;
const by={}; ms.forEach(f=>by[f.student]=f);
ok(ms.length===3,'three of them: '+ms.map(f=>f.student).join(', '));
ok(by['Nina Okafor'].email==='ada@example.com, ben@example.com',
   'Nina goes to both her parents: '+by['Nina Okafor'].email);
ok(by['Nina Okafor'].parent==='Ada Okafor and Ben Okafor','addressed to '+by['Nina Okafor'].parent);
ok(by['Theo Vance'].email==='mia@example.com'&&by['Theo Vance'].ready,
   'Theo has the one parent and is ready');
ok(!by['Juno Park'].ready&&by['Juno Park'].missing==='no parent name and no parent email',
   'Juno is listed anyway, as "'+by['Juno Park'].missing+'"');
ok(by['Nina Okafor'].id==='2','the ids are the rows they came off: '+by['Nina Okafor'].id);
const peek=api_schedulingPreview('2','5-8',[]);
ok(/Nina/.test(peek.text)&&/Dear Ada Okafor and Ben Okafor/.test(peek.text),
   'and her letter reads "'+(peek.text.split('\n')[0])+'"');

console.log('\na first name and a last name are one child');
const ls=api_schedulingFamilies('1-4');
ok(ls.source.student==='First Name + Last Name','the name is "'+ls.source.student+'"');
ok(ls.families.length===1&&ls.families[0].student==='Pia Lindqvist',
   'which gives '+ls.families[0].student);
ok(ls.families[0].email==='karin@example.com','written to '+ls.families[0].email);
ok(ls.families[0].grade==='3','in grade '+ls.families[0].grade);

console.log('\nthe date is written back onto the tab it came off');
global.__drafts.length=0;
const did=sendSchedulingEmails(['2','3'],false,true,'5-8',[]);
ok(did.sent===2&&global.__drafts.length===2,'two drafts');
clearReadCache_();
const tab=book.tabs['Applications 5th-8th'];
const head=tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
ok(head.indexOf('Scheduling Email Sent')!==-1,
   'a column for it was added to that tab: '+head.join(' | '));
const col=head.indexOf('Scheduling Email Sent')+1;
ok(/^drafted /.test(String(tab.getRange(2,col).getValue())),
   'Nina reads "'+tab.getRange(2,col).getValue()+'"');
ok(String(tab.getRange(4,col).getValue())==='','and Juno, who was not written to, is blank');
clearReadCache_();
ok(api_schedulingFamilies('5-8').source.sent==='Scheduling Email Sent',
   'and the column is read from then on');

console.log('\nparents typed in go beside the child the formatter already has');
const put=api_schedulingAddToSheet({student:'Juno Park',grade:'5',
  parent1:'Rosa Park',email1:'rosa@example.com'},'5-8');
clearReadCache_();
ok(put.onFormatter===true&&put.row===4,'written onto '+put.where+', row '+put.row);
const now={}; api_schedulingFamilies('5-8').families.forEach(f=>now[f.student]=f);
ok(now['Juno Park'].ready&&now['Juno Park'].email==='rosa@example.com',
   'Juno is ready now: '+now['Juno Park'].parent+', '+now['Juno Park'].email);
ok(api_schedulingFamilies('5-8').families.length===3,
   'and she is on the list once, not twice');

console.log('\nK and Pre-K, where the formatter has nowhere to put a parent');
const k=api_schedulingFamilies('K/Pre-K');
ok(k.source.parents.length===0,'that tab has no parent columns at all');
ok(k.families.length===2&&k.families.every(f=>!f.ready),
   'both children are listed, neither ready: '+k.families.map(f=>f.student).join(', '));
ok(k.families[0].gradeNum==='-1'||k.families[0].gradeNum==='0',
   'Pre-K and K read as grades: '+k.families.map(f=>f.gradeNum).join(' and '));
const kput=api_schedulingAddToSheet({student:'Sam Ferris',grade:'Pre-K',
  parent1:'Dee Ferris',email1:'dee@example.com'},'K/Pre-K');
clearReadCache_();
/* No tab of her own is made for them: the columns are added to the tab
 * the children are already on. */
ok(kput.onFormatter===true&&kput.where==='Pre-K and K',
   'so the columns are made on '+kput.where+' itself');
ok(rows_(SHEETS.APPLICANTS).filter(r=>trim_(r[col_(SHEETS.APPLICANTS,'Student Name')]))
   .length===0,'and nothing was written to the Applicants tab here');
const kt=book.tabs['Pre-K and K'];
const khead=kt.getRange(1,1,1,kt.getLastColumn()).getValues()[0];
ok(khead.join(' | ')==='Student Name | Grade | Date of Birth | Parent 1 Name | Parent 1 Email',
   'the tab now reads: '+khead.join(' | '));
ok(String(kt.getRange(2,4).getValue())==='Dee Ferris'&&
   String(kt.getRange(3,4).getValue())==='',
   'with Sam\'s mother beside Sam, and Opal left alone');
const k2=api_schedulingFamilies('K/Pre-K').families;
const sam=k2.filter(f=>f.student==='Sam Ferris');
ok(sam.length===1,'Sam is listed once');
ok(sam[0].ready&&sam[0].email==='dee@example.com','and can be written to now');
global.__drafts.length=0;
sendSchedulingEmails([sam[0].id],false,true,'K/Pre-K',[]);
clearReadCache_();
ok(global.__drafts.length===1&&global.__drafts[0].to==='dee@example.com',
   'the letter goes to '+global.__drafts[0].to);
const ksent=kt.getRange(1,1,1,kt.getLastColumn()).getValues()[0]
  .indexOf('Scheduling Email Sent')+1;
ok(ksent>0&&/drafted/.test(String(kt.getRange(2,ksent).getValue())),
   'and is marked on that same tab: "'+kt.getRange(2,ksent).getValue()+'"');

console.log('\nnothing stops because a link or a tab is wrong');
setSetting_('Applicants Spreadsheet Link','https://docs.google.com/spreadsheets/d/no-such-book-1234567890abcdef/edit');
clearReadCache_();
const bad=api_schedulingFamilies('5-8');
ok(/could not be opened/.test(bad.trouble),'a link that will not open says so: "'+
   bad.trouble.slice(0,60)+'..."');
ok(bad.source.here===true,'and her own Applicants tab is read meanwhile');
setSetting_('Applicants Spreadsheet Link',
  'https://docs.google.com/spreadsheets/d/'+ID+'/edit');
setSetting_('Applicants Tab 5-8','A Tab That Is Not There');
clearReadCache_();
const lost=api_schedulingFamilies('5-8');
ok(lost.source.tab==='Applications 5th-8th',
   'a tab name she mistyped falls through to the one that matches: '+lost.source.tab);
setSetting_('Applicants Tab 5-8','Pre-K and K');
clearReadCache_();
ok(api_schedulingFamilies('5-8').source.tab==='Pre-K and K',
   'and a tab she does name is the one that is read');
setSetting_('Applicants Tab 5-8','');

console.log('\nand she can point it somewhere else, or back home, from the dialog');
clearReadCache_();
const home=api_schedulingSetSource('');
ok(home.link===''&&applicantsTab_('5-8').here===true,
   'empty goes back to the Applicants tab here');
let nope='';
try { api_schedulingSetSource('not a link'); } catch(e){ nope=e.message; }
ok(/does not look like/.test(nope),'and nonsense is refused: "'+nope+'"');
const back=api_schedulingSetSource('https://docs.google.com/spreadsheets/d/'+ID+'/edit');
ok(back.file==='Application Data 2027-28','pointed back at '+back.file);

console.log('\nthe dialog says where it is reading from');
global.__dialogs.length=0;
showSchedulingDialog();
const html=String(global.__dialogs[0].html||'');
ok(/api_schedulingFamilies\(divKey\(\)\)/.test(html),
   'it asks for the division it is showing');
ok(/Read off/.test(html)&&/api_schedulingSetSource/.test(html),
   'shows the sheet it read and lets her change it');
ok(/add their parents/.test(html),
   'and offers to fill the parents in for a child who has none');

console.log('\nher names come off the formatter sheet, and she types nobody twice.');
