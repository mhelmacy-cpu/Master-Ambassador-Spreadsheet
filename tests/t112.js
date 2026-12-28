// Process and Schedule: the small script that lives in the
// applications spreadsheet rather than the ambassador one.
//
// It is built out of the same two files by tools/make_process.py, so
// what is checked here is that the build runs on its own, reads the
// processed tabs it finds beside it, and adds nothing to that
// spreadsheet that she did not ask for.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
const built=fs.readFileSync('build/Process.gs','utf8');
eval(G(built));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

console.log('it stands on its own');
ok(!/function (staffTuesday|buildRouteSheets|sendTeacherEmails|enableReminders)\b/
   .test(built),'none of the tour script came with it');
ok(/function showBasicInfoDialog/.test(built)&&/function showSchedulingDialog/.test(built),
   'the two dialogs are both there');
ok(built.length<200000,'and it is '+Math.round(built.length/1024)+' KB, not 500');
ok(!/[^\x00-\x7E]/.test(built),'plain ASCII, so it survives the paste');

// Her applications spreadsheet: the processed tabs, and nothing else.
const ss=m.ss;
const put=(tab,rows)=>{
  const s=ss.insertSheet(tab);
  const wide=Math.max.apply(null,rows.map(r=>r.length));
  s.getRange(1,1,rows.length,wide).setValues(rows.map(r=>{
    const out=r.slice(); while(out.length<wide) out.push(''); return out; }));
  return s;
};
put('Applications 5th-8th',[
  ['Applicant Name','Grade Applying To','Parent 1 Name','Parent 1 Preferred Name',
   'Parent 1 Email'],
  ['Charles (Charlie) Bergman','6','Gina Bergman','','gina@example.com'],
  ['Francesca Walsh','7','Janine Walsh','Janine','janine@example.com']]);
const pk=put('Pre-K and K',[
  ['Student Name','Grade','Date of Birth'],
  ['Sam Ferris','Pre-K','2022-04-01']]);
clearReadCache_();

console.log('\nthe menu is its own');
global.__menus.length=0;
onOpen();
const items=[];
global.__menus.forEach(menu=>(menu.items||[]).forEach(i=>items.push(i.label)));
ok(global.__menus[0].title==='Process and Schedule','called "'+global.__menus[0].title+'"');
ok(items.join(' | ')==='Paste Applicants In... | Basic Info Sheets... | '+
   'Combine PDFs... | Scheduling Emails... | Make a Settings Tab',
   'with: '+items.join(', '));
ok(typeof showCombineDialog==='function'&&typeof api_transcriptOrder==='function'&&
   typeof api_combineSave==='function',
   'and everything the new one needs came across with it');

console.log('\nit reads the tabs it finds beside it, with no link to anywhere');
ok(setting_('Applicants Spreadsheet Link','')==='',
   'no spreadsheet link is set, and none is needed');
const ms=api_schedulingFamilies('5-8');
ok(ms.source.tab==='Applications 5th-8th','5-8 comes off "'+ms.source.tab+'"');
ok(ms.families.length===2,'both families: '+ms.families.map(f=>f.student).join(', '));
ok(ms.families[0].student==='Charlie Bergman',
   'the name he goes by: '+ms.families[0].student);
ok(ms.families[0].email==='gina@example.com','written to '+ms.families[0].email);
const k=api_schedulingFamilies('K/Pre-K');
ok(k.source.tab==='Pre-K and K'&&k.families.length===1,
   'and Pre-K off "'+k.source.tab+'"');

console.log('\nand nothing is added to her spreadsheet behind her back');
const tabsNow=ss.getSheets().map(s=>s.getName());
ok(tabsNow.join(' | ')==='Applications 5th-8th | Pre-K and K',
   'the tabs are still just hers: '+tabsNow.join(', '));
ok(setting_('Tour Start Time','')==='8:30',
   'the settings answer from their defaults: Tour Start Time is '+
   setting_('Tour Start Time',''));
ok(api_basicInfoSetup().lines.length===7,
   'the basic info lines are there too, all '+api_basicInfoSetup().lines.length+' of them');
ok(ss.getSheets().length===2,'and still no Settings tab');

console.log('\nthe letters go out and are marked where the children are');
global.__drafts.length=0;
const did=sendSchedulingEmails([ms.families[0].id,ms.families[1].id],false,true,'5-8',[]);
clearReadCache_();
ok(did.sent===2&&global.__drafts.length===2,'two drafts');
const first=global.__drafts[0];
const said=String(first.htmlBody||first.body||'').replace(/<[^>]*>/g,' ');
ok(/Dear Gina,/.test(said),'addressed to the parent by name');
ok(/Maren Helmacy/.test(said)&&/272 Sixth Avenue/.test(said),
   'with her signature under it here too');
ok(/Charlie's application/.test(said),'about Charlie, not Charles');
const tab=ss.getSheetByName('Applications 5th-8th');
const head=tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
ok(head.indexOf('Scheduling Email Sent')!==-1,
   'and the tab now carries: '+head.join(' | '));
ok(ss.getSheets().length===2,'still two tabs');

console.log('\nparents for a Pre-K child go onto the Pre-K tab');
const made=api_schedulingAddToSheet({student:'Sam Ferris',grade:'Pre-K',
  parent1:'Dee Ferris',email1:'dee@example.com'},'K/Pre-K');
clearReadCache_();
ok(made.onFormatter===true&&made.where==='Pre-K and K','written onto '+made.where);
const khead=pk.getRange(1,1,1,pk.getLastColumn()).getValues()[0];
ok(khead.indexOf('Parent 1 Name')===3&&khead.indexOf('Parent 1 Email')===4,
   'in columns made for them: '+khead.join(' | '));
ok(String(pk.getRange(2,4).getValue())==='Dee Ferris','with Dee beside Sam');
ok(ss.getSheets().length===2,'and no tab of its own, still');
const k2=api_schedulingFamilies('K/Pre-K').families[0];
ok(k2.ready&&k2.email==='dee@example.com','Sam can be written to now');

console.log('\na child pasted in who is not on the tab yet joins it');
const added=api_schedulingAddMany(
  'Okafor, Nina\t6\tPS 29\tK-5\tAda Okafor\tAda\tada@example.com','5-8');
clearReadCache_();
ok(added.added===1&&added.done[0].onFormatter,'added to '+added.done[0].where);
const rows=tab.getRange(1,1,tab.getLastRow(),tab.getLastColumn()).getValues();
ok(rows.length===4&&String(rows[3][0])==='Nina Okafor',
   'as a row on the end: '+rows[3].slice(0,3).join(' / '));
ok(ss.getSheets().length===2,'and the spreadsheet still has two tabs');

console.log('\nthe Settings tab is hers to ask for');
setUpProcessAndSchedule();
clearReadCache_();
ok(ss.getSheets().length===3&&!!ss.getSheetByName(SHEETS.SETTINGS),
   'now there are three: '+ss.getSheets().map(s=>s.getName()).join(', '));
ok(setting_('Sender Display Name','')==='LREI Admissions',
   'and the letters come from "'+setting_('Sender Display Name','')+'", not the tours');
const onTab=rows_(SHEETS.SETTINGS).map(r=>trim_(r[0])).filter(Boolean);
ok(onTab.every(k=>PROCESS_SETTINGS_.indexOf(k)!==-1),
   'the tab holds only this script\'s own settings: '+onTab.join(', '));
ok(!onTab.some(k=>/Tour|Ambassador|Greeter|Route/.test(k)),
   'and nothing about tours is in it');
ok(!/Middle School Tours/.test(built),
   'nor is the name anywhere in the file');
ok(global.__alerts.length===1&&/Settings tab has been added/.test(global.__alerts[0]),
   'she is told what happened: "'+global.__alerts[0]+'"');

console.log('\nand so did the calendar it sends by');
{
  // Tomorrow, not a date written in: a held send in the past is refused.
  const soon=new Date();soon.setHours(0,0,0,0);soon.setDate(soon.getDate()+1);
  const at=(h,mi)=>new Date(soon.getFullYear(),soon.getMonth(),soon.getDate(),h,mi,0,0);
  const d=at(9,0);
  global.__events=[
    {title:'Admissions committee',start:at(9,30),end:at(10,15)},
    {title:'Parent call',start:at(10,15),end:at(11,0)}];
  const when=sendSuggestions_(d);
  ok(when.length>0,'it suggests '+when.length+' time(s) here too');
  ok(/after/.test(when[0].why),'the first is "'+when[0].why+'"');
  global.__triggers.length=0;
  api_scheduleScheduling(['2'],'5-8',[],isoLocal_(at(13,15)));
  ok(global.__triggers.length===1,'and a held send makes its trigger');
  api_cancelScheduledSend();
  ok(global.__triggers.length===0,'which it takes away again');
}

console.log('\npasting a morning of applicants in, sorted onto their own tabs');
{
  const before=ss.getSheetByName('Applications 5th-8th').getLastRow();
  const paste=[
    'Vance, Theo\t7\tPS 29\tK-6\tMia Vance\tMia\tmia@example.com',
    'Reed, Opal\tK\tThe Little School\tPre-K\tJo Reed\tJo\tjo@example.com',
    'Park, Juno\t3\tPS 41\tK-2\tRosa Park\tRosa\trosa@example.com'
  ].join('\n');
  const saw=api_pastedApplicants(paste);
  ok(saw.rows.length===3,'three read');
  ok(saw.rows[0].where==='Applications 5th-8th','Theo goes on '+saw.rows[0].where);
  ok(saw.rows[1].where==='Pre-K and K','Opal, who is in K, goes on '+saw.rows[1].where);
  ok(!saw.rows[2].where&&/no tab|1-4/.test(saw.rows[2].trouble),
     'and Juno, in 3rd, has nowhere here: "'+saw.rows[2].trouble+'"');
  ok(saw.ready===2&&saw.stuck===1,saw.ready+' ready, '+saw.stuck+' not');
  const did=api_pasteApplicants(paste);
  clearReadCache_();
  ok(did.added===2,did.added+' written in: '+did.tabs.join('; '));
  ok(did.skipped.length===1&&/Juno/.test(did.skipped[0]),
     'and she is told about the other: '+did.skipped[0]);
  const t=ss.getSheetByName('Applications 5th-8th');
  ok(t.getLastRow()===before+1,'one new row on the 5th-8th tab');
  const row=t.getRange(t.getLastRow(),1,1,t.getLastColumn()).getValues()[0];
  ok(String(row[0])==='Theo Vance'&&row.indexOf('mia@example.com')!==-1,
     'sorted into its columns: '+row.filter(Boolean).join(' / '));
  const kt=ss.getSheetByName('Pre-K and K');
  const krow=kt.getRange(kt.getLastRow(),1,1,kt.getLastColumn()).getValues()[0];
  ok(String(krow[0])==='Opal Reed'&&krow.indexOf('jo@example.com')!==-1,
     'and Opal is on the Pre-K one with her mother: '+krow.filter(Boolean).join(' / '));
  ok(ss.getSheets().length===3,'and no tab was invented for any of it');

  /* On the sheet first, and then the letters, which is the order she
   * works in. */
  ok(did.wrote.length===2,'the two of them come back ready to be written to');
  global.__drafts.length=0;
  const letters=api_writeToPasted(did.wrote,true,'');
  ok(letters.sent===2&&global.__drafts.length===2,
     'both letters drafted: '+letters.to.join('; '));
  ok(global.__drafts.map(d=>d.subject).filter((v,i,a)=>a.indexOf(v)===i).length===2,
     'each one got the letter for its own division');
  clearReadCache_();
  let none='';
  try { api_writeToPasted([],true,''); } catch(e){ none=e.message; }
  ok(/nobody to write to/.test(none),'and nobody means nobody: "'+none+'"');
}

console.log('\nand it writes under the last applicant, wherever that is');
{
  // A tab with a title above the headers, and an old note far below.
  const odd=ss.insertSheet('Applications 1st-4th');
  odd.getRange(1,1).setValue('2027-28 Applications, lower school');
  odd.getRange(3,1,1,5).setValues([['Applicant Name','Entering Grade','School',
    'Parent/Guardian 1 Name','Parent/Guardian 1 Email']]);
  odd.getRange(4,1,2,5).setValues([
    ['Pia Lindqvist','3','PS 89','Karin Lindqvist','karin@example.com'],
    ['Juno Park','4','PS 41','Rosa Park','rosa@example.com']]);
  odd.getRange(40,1).setValue('(old note, leave this alone)');
  clearReadCache_();
  const read=applicantsRead_('1-4');
  ok(read.firstRow===4,'the headers are found on row '+(read.firstRow-1)+', not row 1');
  ok(read.cols.student===0&&read.cols.parents[0].email===4,
     'and the columns with them');
  ok(read.rows.length===2,'two applicants, and the note 35 rows down is not one');
  ok(nextApplicantRow_(read)===6,'so the next free row is '+nextApplicantRow_(read));
  const put=api_pasteApplicants(
    'Vance, Theo\t4\tPS 29\tK-3\tMia Vance\tMia\tmia2@example.com');
  clearReadCache_();
  ok(/row 6/.test(put.rows[0]),'and that is where he went: '+put.rows[0]);
  ok(String(odd.getRange(6,1).getValue())==='Theo Vance'&&
     String(odd.getRange(40,1).getValue())==='(old note, leave this alone)',
     'under the last applicant, with the note left alone');
  ok(String(odd.getRange(6,5).getValue())==='mia2@example.com',
     'in the right columns: '+odd.getRange(6,1,1,5).getValues()[0]
       .filter(String).join(' | '));
}

console.log('\na first name and a surname pasted in two cells');
{
  const two=parseApplicants_(
    'Maren\tHelmacy\t6\tPS 29\tK-5\tGina Bergman\tGina\tgina4@example.com')[0];
  ok(two.student==='Maren Helmacy','both halves are the child: '+two.student);
  ok(two.grade==='6','and the grade is still the grade: '+two.grade);
  const one=parseApplicants_(
    'Maren Helmacy\t6\tPS 29\tK-5\tGina Bergman\tGina\tgina4@example.com')[0];
  ok(one.student==='Maren Helmacy','a whole name in one cell reads the same');
  const turned=parseApplicants_(
    'Helmacy, Maren\t6\tPS 29\tK-5\tGina Bergman\tGina\tgina4@example.com')[0];
  ok(turned.student==='Maren Helmacy','and so does "Helmacy, Maren"');
}

console.log('\nwhat the script sees, for when a tab is read wrongly');
{
  const said=api_whatISee().text;
  ok(/build /.test(said),'it says which build is running');
  ok(/headers: A=/.test(said),'and lists the headers with their columns');
  ok(/whole name:/.test(said)&&/parent 1:/.test(said),
     'and which column it is using for what');
  ok(!/@/.test(said),'with nobody\'s address in it');
}

console.log('\na whole name, then the first and the last out of it');
{
  // "Maren Helmacy | Maren | Helmacy", which is how her sheet keeps them.
  const three=ss.insertSheet('Applications 9-12');
  three.getRange(1,1,1,8).setValues([['Student Name','First Name','Last Name',
    'Grade Applying To','Parent 1 Name','Parent 1 First Name','Parent 1 Last Name',
    'Parent 1 Email']]);
  three.getRange(2,1,1,8).setValues([['Maren Helmacy','Maren','Helmacy','6',
    'Gina Bergman','Gina','Bergman','gina@example.com']]);
  setSetting_('Applicants Tab 1-4','Applications 9-12');
  clearReadCache_();
  const c=api_applicantColumns('1-4');
  ok(c.now.student==='Student Name'&&c.now.first==='First Name'&&
     c.now.last==='Last Name','all three are found: '+
     [c.now.student,c.now.first,c.now.last].join(' / '));
  ok(schedulingFamilies_('1-4')[0].student==='Maren Helmacy',
     'and read back whole: '+schedulingFamilies_('1-4')[0].student);
  api_pasteApplicants(
    'Walsh, Francesca\t3\tPS 89\tK-2\tJanine Walsh\tJanine\tjanine2@example.com');
  clearReadCache_();
  const row=three.getRange(3,1,1,8).getValues()[0].map(String);
  ok(row[0]==='Francesca Walsh'&&row[1]==='Francesca'&&row[2]==='Walsh',
     'a pasted child fills all three: '+row.slice(0,3).join(' | '));
  ok(row[4]==='Janine Walsh'&&row[5]==='Janine'&&row[6]==='Walsh',
     'and so does her parent: '+row.slice(4,7).join(' | '));
  setSetting_('Applicants Tab 1-4','');
  clearReadCache_();
}

console.log('\nthe surname goes in, and into its own column where there is one');
{
  const own=ss.insertSheet('Applications Prep');
  own.getRange(1,1,1,7).setValues([['Child','Familiar','Surname','Entering',
    'Mum/Dad 1','Mum/Dad 1 Mail','Notes']]);
  own.getRange(2,1,1,7).setValues([['Francesca','Frankie','Walsh','7',
    'Janine Walsh','janine@example.com','']]);
  setSetting_('Applicants Tab 1-4','Applications Prep');
  clearReadCache_();
  const guess=api_applicantColumns('1-4');
  ok(guess.tab==='Applications Prep','her tab, named in Settings: '+guess.tab);
  ok(guess.now.student==='Child'&&guess.now.last==='Surname',
     'the child is guessed from "'+guess.now.student+'" and "'+guess.now.last+'"');
  ok(!guess.now.p1email,'but nothing here reads like a parent, so none is found');
  /* So she says which is which, once, and it is remembered. */
  api_saveApplicantColumns('Applications Prep',{student:'Child',last:'Surname',
    grade:'Entering',p1name:'Mum/Dad 1',p1email:'Mum/Dad 1 Mail'});
  clearReadCache_();
  const now=api_applicantColumns('1-4');
  ok(now.now.p1name==='Mum/Dad 1'&&now.now.p1email==='Mum/Dad 1 Mail',
     'and from then on they are '+now.now.p1name+' and '+now.now.p1email);
  const fam=schedulingFamilies_('1-4')[0];
  ok(fam.student==='Frankie Walsh',
     'the child reads with her surname: '+fam.student);
  ok(fam.parent==='Janine Walsh'&&fam.email==='janine@example.com',
     'and her mother can be written to: '+fam.parent+', '+fam.email);
  const put=api_pasteApplicants(
    'Okafor, Nina\t4\tPS 29\tK-3\tAda Okafor\tAda\tada3@example.com');
  clearReadCache_();
  ok(/row 3/.test(put.rows[0]),'a pasted child lands under her: '+put.rows[0]);
  const row=own.getRange(3,1,1,7).getValues()[0];
  ok(String(row[0])==='Nina'&&String(row[2])==='Okafor',
     'with the surname in the surname column: '+row.map(x=>String(x)||'-').join(' | '));
  ok(schedulingFamilies_('1-4').filter(f=>f.student==='Nina Okafor').length===1,
     'and she reads back whole');
  setSetting_('Applicants Tab 1-4','');
  clearReadCache_();
}

console.log('\nthe status and the FA land in their columns');
{
  const mine=ss.insertSheet('Applications Lower');
  mine.getRange(1,1,1,7).setValues([['Applicant Name','Grade Applying To',
    'Relationship Status','Applying for FA','Parent 1 Name','Parent 1 Email','Notes']]);
  setSetting_('Applicants Tab 1-4','Applications Lower');
  clearReadCache_();
  const cols=applicantsRead_('1-4').cols;
  ok(cols.marital===2&&cols.fa===3,
     '"Relationship Status" and "Applying for FA" are both found');
  api_pasteApplicants('Okafor, Nina\t3\tMarried\tYes\tAda Okafor\tAda\tada9@example.com');
  clearReadCache_();
  const row=mine.getRange(2,1,1,7).getValues()[0].map(String);
  ok(row[2]==='Married'&&row[3]==='Yes',
     'and the paste puts them in: '+row.slice(0,4).join(' | '));
  /* Pasted again with something else in them, hers is kept. */
  mine.getRange(2,3).setValue('Divorced');
  clearReadCache_();
  api_pasteApplicants('Okafor, Nina\t3\tMarried\tYes\tAda Okafor\tAda\tada9@example.com');
  clearReadCache_();
  ok(String(mine.getRange(2,3).getValue())==='Divorced',
     'a cell she has corrected is never written over');
  setSetting_('Applicants Tab 1-4','');
  clearReadCache_();
}

console.log('\nwhat the basic info sheets already know');
{
  /* Marital Status and FA are hers to paste onto the processed tab;
   * the sheets print with those two filled in and the rest blank. */
  const t=ss.getSheetByName('Applications 5th-8th');
  const wide=t.getLastColumn();
  /* Her sheet says Relationship Status; the printed line says Marital
   * Status. Either name finds the other. */
  t.getRange(1,wide+1,1,2).setValues([['Relationship Status','FA']]);
  t.getRange(2,wide+1,1,2).setValues([['Married','No']]);
  clearReadCache_();
  const cols=applicantsRead_('5-8').cols;
  ok(cols.marital===wide&&cols.fa===wide+1,'both columns are found');
  const facts=api_basicInfoFacts(['Charlie Bergman','Nobody At All']).facts;
  ok(facts['Charlie Bergman']['marital status']==='Married',
     'Charlie is '+facts['Charlie Bergman']['marital status']);
  ok(facts['Charlie Bergman']['relationship status']==='Married',
     'under either name for the line');
  ok(facts['Charlie Bergman'].fa==='No','with FA '+facts['Charlie Bergman'].fa);
  ok(!facts['Nobody At All'],'and a child who is not on it has nothing');
  /* The sheet says "Charles (Charlie) Bergman", which is what the PDF
   * page says too, so either form finds him. */
  const asPrinted=api_basicInfoFacts(['Charles (Charlie) Bergman']).facts;
  ok(!!asPrinted['Charles (Charlie) Bergman'],
     'the name as Ravenna prints it finds him as well');
  global.__dialogs.length=0;
  showBasicInfoDialog();
  const dlg=String(global.__dialogs[0].html||'');
  ok(/api_basicInfoFacts/.test(dlg),'the dialog asks for them');
  ok(/function filled\(line,facts\)/.test(dlg),
     'and fills in the line that matches, leaving the rest alone');
  ok(/nothing on your tabs yet/.test(dlg),
     'it says so, child by child, where nothing was found');
  ok(api_basicInfoSetup().build===BUILD_,
     'and the dialog knows which build it is: '+api_basicInfoSetup().build);
}

console.log('\none file per child, in a folder per division');
{
  const facts=api_basicInfoFacts(['Charlie Bergman']).facts['Charlie Bergman'];
  ok(facts.__grade==='6th','his grade comes with it, short: '+facts.__grade);
  ok(facts.__name==='Charlie Bergman',
     'and the name as her sheet has it: '+facts.__name);
  ok(facts.__key==='5-8','and the division he is in: '+facts.__key);
  const one=api_basicInfoSaveOne(facts.__name+' '+facts.__grade,
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')),facts.__key);
  ok(one.name==='Charlie Bergman 6th.pdf','saved as "'+one.name+'"');
  ok(one.folderName==='Basic Info Sheets/5th-8th','in '+one.folderName);
  const k=api_basicInfoSaveOne('Sam Ferris Pre-K',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')),'K/Pre-K');
  ok(k.folderName==='Basic Info Sheets/Pre-K and K','and Sam in '+k.folderName);
  const loose=api_basicInfoSaveOne('Somebody Else',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')),'');
  ok(loose.folderName==='Basic Info Sheets',
     'a child with no division goes in the folder itself: '+loose.folderName);
  global.__dialogs.length=0;
  showBasicInfoDialog();
  const dlg=String(global.__dialogs[0].html||'');
  ok(/__grade/.test(dlg)&&/api_basicInfoSaveOne\(title,asText\(bytes\),f.__key/.test(dlg),
     'the dialog names each file for the child and their grade, and files it by division');
}

console.log('\nthe basic info sheets came along too');
global.__dialogs.length=0;
showBasicInfoDialog();
const html=String(global.__dialogs[0].html||'');
ok(/Drop the PDF here/.test(html)&&/pdf-lib/.test(html),'the dialog works here as well');
global.__dialogs.length=0;
showSchedulingDialog();
ok(/Type a family in/.test(String(global.__dialogs[0].html||'')),
   'and so does the scheduling one');

console.log('\nshe pastes one file into the applications sheet and that is the whole of it.');
