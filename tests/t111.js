// The name somebody goes by, and a batch pasted out of Ravenna.
//
// Her sheets carry a first name, a familiar name and a last name, and
// Ravenna writes the familiar one in brackets inside the full name. A
// letter should greet people the way she would: Charlie, not Charles.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();

console.log('the name in brackets is the name they go by');
[['Charles (Charlie) Bergman','Charlie Bergman'],
 ['Janine (Janine) Walsh','Janine Walsh'],
 ['Katherine Walsh','Katherine Walsh'],
 /* The title in front of it goes with the first name: she writes
  * to Cormac, not to Mr. Cormac. */
 ['Mr. Cormac (Cormac) Walsh','Cormac Walsh'],
 ['Ana (2nd) Diaz','Ana (2nd) Diaz']]
  .forEach(([was,want])=>ok(preferredName_(was)===want,
    '"'+was+'" reads as "'+preferredName_(was)+'"'));

console.log('\nand the surname is never the thing that gets dropped');
[['Bergman, Charles (Charlie)','Charlie Bergman'],
 ['Bergman, Charles','Charles Bergman'],
 ['Charles Bergman (Charlie)','Charlie Bergman'],
 ['Walsh, Francesca','Francesca Walsh'],
 ['Charlie','Charlie']]
  .forEach(([was,want])=>ok(preferredName_(was)===want,
    '"'+was+'" is "'+preferredName_(was)+'"'));
{
  const pasted=parseApplicants_(
    'Bergman, Charles (Charlie)\t6\tPS 29\tK-5\tGina Bergman\tGina\tg@e.com')[0];
  ok(pasted.student==='Charlie Bergman',
     'and a row pasted that way keeps it: '+pasted.student);
}

console.log('\nand a familiar name in its own column takes the first name\'s place');
[['Katherine Walsh','Katie','Katie Walsh'],
 ['Katherine Walsh','','Katherine Walsh'],
 ['Katherine Walsh','Katherine','Katherine Walsh'],
 ['Robert Ng','Bo Ng','Bo Ng'],
 ['Charles (Charlie) Bergman','Chaz','Chaz Bergman']]
  .forEach(([full,pref,want])=>ok(goesByName_(full,pref)===want,
    '"'+full+'" + "'+pref+'" is "'+goesByName_(full,pref)+'"'));

console.log('\nread off a sheet that keeps names in pieces');
const ID='1L-split-names-example-aaaa';
const book=m.book(ID,'Application Data 2027-28',{
  'Applications 5th-8th':[
    ['First Name','Preferred Name','Last Name','Grade Applying To',
     'Parent 1 First Name','Parent 1 Preferred Name','Parent 1 Last Name',
     'Parent 1 Email','Parent 2 Name','Parent 2 Email'],
    ['Charles','Charlie','Bergman','6','Gina','','Bergman','gina@example.com',
     'Jacob (Jake) Bergman','jake@example.com'],
    ['Francesca','Frankie','Walsh','7','Janine','','Walsh','janine@example.com','',''],
    ['Robert','','Ng','5','Katherine','Katie','Ng','katie@example.com','','']]
});
setSetting_('Applicants Spreadsheet Link',
  'https://docs.google.com/spreadsheets/d/'+ID+'/edit');
clearReadCache_();
const got=api_schedulingFamilies('5-8');
const by={}; got.families.forEach(f=>by[f.student]=f);
ok(got.source.student==='First Name + Preferred Name + Last Name',
   'the child comes from '+got.source.student);
ok(!!by['Charlie Bergman'],'Charles is listed as '+Object.keys(by)[0]);
ok(!!by['Frankie Walsh']&&!!by['Robert Ng'],
   'and so are '+Object.keys(by).slice(1).join(' and '));
ok(by['Charlie Bergman'].parent==='Gina Bergman and Jake Bergman',
   'his parents are '+by['Charlie Bergman'].parent);
ok(by['Robert Ng'].parent==='Katie Ng',
   'and Katherine, who goes by Katie, is '+by['Robert Ng'].parent);
const letter=api_schedulingPreview(by['Charlie Bergman'].id,'5-8',[]);
ok(/^Dear Gina and Jake,/.test(letter.text),
   'the letter opens "'+letter.text.split('\n')[0]+'"');
ok(/Charlie's application/.test(letter.text),
   'and it is Charlie\'s application, not Charles\'s');

console.log('\nparents typed in go back into the pieces that tab keeps');
api_schedulingAddToSheet({student:'Frankie Walsh',grade:'7',
  parent1:'Cormac Walsh',email1:'cormac@example.com'},'5-8');
clearReadCache_();
const tab=book.tabs['Applications 5th-8th'];
ok(String(tab.getRange(3,9).getValue())==='Cormac Walsh',
   'the whole name goes in the one column that holds one');
const again={}; api_schedulingFamilies('5-8').families.forEach(f=>again[f.student]=f);
ok(again['Frankie Walsh'].parent==='Janine Walsh and Cormac Walsh',
   'so she now reads as '+again['Frankie Walsh'].parent);

console.log('\npasting a batch in, the way she copies it');
const pasted=[
  'Francesca Walsh\t7\tPS 89\tK-6\tJanine Walsh\tJanine\tjanine@example.com\t'+
    'Cormac Walsh\tCormac\tcormac.walsh@example.com',
  'Nina Okafor\t6\tPS 29\tK-5\tAda Okafor\tAda\tada@example.com',
  'Robert Ng\t5\tPS 41\tK-4\tKatherine Ng\tKatie\tkatie@example.com'
].join('\n');
const read=parseApplicants_(pasted);
ok(read.length===3,'three rows read');
ok(read[0].student==='Francesca Walsh'&&read[0].grade==='7',
   'the child and the grade: '+read[0].student+', '+read[0].grade);
ok(read[0].parent1==='Janine Walsh'&&read[0].email1==='janine@example.com',
   'the first parent is '+read[0].parent1+' at '+read[0].email1);
ok(read[0].parent2==='Cormac Walsh'&&read[0].email2==='cormac.walsh@example.com',
   'and the second is '+read[0].parent2+' at '+read[0].email2);
ok(read[2].parent1==='Katie Ng',
   'the familiar name is used, not taken for a surname: '+read[2].parent1);
ok(read[1].parent2===''&&read[1].email2==='','a family with one parent has one');

console.log('\nwith her own columns in among it');
{
  /* What she really copies: the school, the grades they were there,
   * and whatever she keeps beside them, which is none of this
   * script's business. */
  const messy=['Walsh, Francesca\t12/3/26\tPS 89\tK-6\tYes\t7\tJanine Walsh\tJanine\t'+
    'janine@example.com\tCormac Walsh\tCormac\tcormac@example.com\tcalled 11/14\tFA',
   'Park, Juno\t\tPS 41\tK-4\tNo\t5\tRosa Park\tRosa\trosa@example.com\t\t\t\t\t'
  ].join('\n');
  const read=parseApplicants_(messy);
  ok(read.length===2,'both rows read through the clutter');
  ok(read[0].grade==='7','the grade is the grade, not the "K-6" they have been at PS 89: '+
     read[0].grade);
  ok(read[0].parent1==='Janine Walsh'&&read[0].parent2==='Cormac Walsh',
     'the parents are '+read[0].parent1+' and '+read[0].parent2);
  ok(read[0].email2==='cormac@example.com',
     'and the columns after them are left alone: '+read[0].email2);
  ok(read[1].parent2===''&&read[1].email2==='','the one parent row stays one parent');
  ok(read[0].student==='Francesca Walsh',
     'and "Walsh, Francesca" is turned round: '+read[0].student);
}

console.log('\nand when she moves the columns about');
{
  /* Column order on her sheet is hers to change. The headers say what
   * each one is, and a numbered parent keeps their number wherever
   * their columns sit. */
  const moved=applicantColumns_(['Grade Applying To','Parent 2 Name','Parent 2 Email',
    'Applicant Name','Parent 1 Name','Parent 1 Email']);
  ok(moved.student===3&&moved.grade===0,'the name and the grade are found where they are');
  ok(moved.parents[0].name===4&&moved.parents[1].name===1,
     'and parent 1 is still parent 1, though her columns come second');
  const back=applicantColumns_(['Student Name','Parent Email','Parent Name','Grade']);
  ok(back.parents.length===1&&back.parents[0].name===2&&back.parents[0].email===1,
     'an unnumbered parent is one parent whichever way round her columns are');
  const after=parseApplicants_('Juno Park\t5\trosa@example.com\tRosa Park\tRosa');
  ok(after.length===1&&after[0].parent1==='Rosa Park'&&after[0].email1==='rosa@example.com',
     'and a paste with the address first still reads: '+after[0].parent1+
     ' at '+after[0].email1);
}

console.log('\nand with the header row copied too');
const withHead=['Applicant Name\tGrade Applying To\tParent 1 Name\tParent 1 Email',
  'Juno Park\t5\tRosa Park\trosa@example.com'].join('\n');
const headed=parseApplicants_(withHead);
ok(headed.length===1&&headed[0].student==='Juno Park'&&
   headed[0].email1==='rosa@example.com',
   'the headers are used where they are there: '+headed[0].student+' to '+headed[0].parent1);

console.log('\nthe batch lands where a typed family lands');
const many=api_schedulingAddMany(pasted,'5-8');
clearReadCache_();
ok(many.added===3,many.added+' written down');
ok(many.done.every(d=>d.onFormatter),
   'all of them onto the tab they belong on: '+
   many.done.map(d=>d.student).join(', '));
ok(rows_(SHEETS.APPLICANTS).filter(r=>trim_(r[col_(SHEETS.APPLICANTS,'Student Name')]))
   .length===0,'and none of them was put on the Applicants tab here');
{
  const t=book.tabs['Applications 5th-8th'];
  const rows=t.getRange(1,1,t.getLastRow(),t.getLastColumn()).getValues();
  ok(rows.length===5,'the new child is a row on the end of it: '+rows.length+' rows');
  ok(String(rows[4][0])==='Nina'&&String(rows[4][2])==='Okafor',
     'written into its own columns: '+rows[4].slice(0,3).join(' / '));
}
const after={}; api_schedulingFamilies('5-8').families.forEach(f=>after[f.student]=f);
ok(!!after['Nina Okafor']&&after['Nina Okafor'].ready,
   'Nina is on the list and ready: '+after['Nina Okafor'].email);
ok(Object.keys(after).length===4,'four families in all, nobody twice');
let none='';
try { api_schedulingAddMany('just some words',  '5-8'); } catch(e){ none=e.message; }
ok(/looked like an applicant/.test(none),'nonsense is refused: "'+none+'"');
const noMail=api_schedulingAddMany('Opal Reed\t5\tDee Reed','5-8');
ok(noMail.added===0&&/no email came over/.test(noMail.skipped[0]),
   'and a row with no address is left out: '+noMail.skipped[0]);

console.log('\nthe grade, not the grades they have been at their last school');
[['Reed, Opal\tK\tThe Little School\tPre-K\tJo Reed\tJo\tjo@example.com','K'],
 ['Ferris, Sam\tPre-K\tThe Little School\tPre-K\tDee Ferris\tDee\tdee@e.com','Pre-K'],
 ['Walsh, Francesca\t7\t12/3/26\tPS 89\tK-6\tJanine Walsh\tJanine\tj@e.com','7']]
  .forEach(([line,want])=>{
    const got=parseApplicants_(line)[0];
    ok(got.grade===want,got.student+' is applying to '+got.grade+', not "'+
       line.split('\t')[3]+'"');
  });

console.log('\nthe relationship status and the FA come across too');
{
  const one=parseApplicants_(
    'Okafor, Nina\t6\tMarried\tYes\tAda Okafor\tAda\tada@example.com')[0];
  ok(one.marital==='Married','the status is read: '+one.marital);
  ok(one.fa==='Yes','and the FA: '+one.fa);
  const two=parseApplicants_(
    'Park, Juno\t5\tDivorced\tNo\tRosa Park\tRosa\trosa@example.com')[0];
  ok(two.marital==='Divorced'&&two.fa==='No',
     'whichever they say: '+two.marital+', FA '+two.fa);
  /* A row with several yes and no cells on it is not guessed at: Is
   * Sibling and Is Legacy are not a financial aid application. */
  const many=parseApplicants_(
    'Reed, Opal\tK\tNo\tNo\tSeparated\tYes\tJo Reed\tJo\tjo@example.com')[0];
  ok(many.marital==='Separated','the status is still found: '+many.marital);
  ok(many.fa==='','and the FA is left for the headers to settle, not guessed');
  /* Where she really keeps them: on the end of the row, after the
   * parents. The cells past the last address are looked at first. */
  const ended=parseApplicants_('Walsh, Francesca\t7\tPS 89\tK-6\tJanine Walsh\t'+
    'Janine\tjanine@example.com\tCormac Walsh\tCormac\tcormac@example.com\t'+
    'Married\tYes')[0];
  ok(ended.marital==='Married'&&ended.fa==='Yes',
     'at the end of the row: '+ended.marital+', FA '+ended.fa);
  ok(ended.parent2==='Cormac Walsh','with both parents still read: '+ended.parent2);
  const cluttered=parseApplicants_('Reed, Opal\tK\tNo\tNo\tNo\tThe Little School\t'+
    'Pre-K\tJo Reed\tJo\tjo@example.com\tSeparated\tYes')[0];
  ok(cluttered.fa==='Yes',
     'and the yes and no cells in the middle are passed over: FA '+cluttered.fa);
  const headed=parseApplicants_(
    ['Applicant Name\tGrade\tIs Sibling\tApplying for FA\tRelationship Status\t'+
     'Parent 1 Name\tParent 1 Email',
     'Opal Reed\tK\tNo\tYes\tSeparated\tJo Reed\tjo@example.com'].join('\n'))[0];
  ok(headed.fa==='Yes'&&headed.marital==='Separated',
     'with the header row copied, both are exact: FA '+headed.fa+', '+headed.marital);
}

console.log('\nwhatever her sheet calls the parent columns');
[['numbered with a slash',
  ['Student Name','Grade','Parent/Guardian 1 Name','Parent/Guardian 1 Email',
   'Parent/Guardian 2 Name','Parent/Guardian 2 Email'],2],
 ['short, and in pieces',
  ['First Name','Last Name','Grade','P1 First Name','P1 Familiar Name',
   'P1 Last Name','P1 Email','P2 First Name','P2 Last Name','P2 Email'],2],
 ['by who they are',
  ['Student','Grade','Mother Name','Mother Email','Father Name','Father Email'],2],
 ['as contacts',
  ['Applicant Name','Grade','Contact 1 Name','Contact 1 Email'],1],
 ['as the household',
  ['Student Name','Grade','Household Adult','Household Email'],1],
 ['plainly',['Student Name','Grade','Parent Name','Parent Email'],1]]
  .forEach(([how,headers,want])=>{
    const c=applicantColumns_(headers);
    const found=c.parents.filter(p=>p.email!==-1).length;
    ok(found===want,how+': '+found+' parent column pair(s) found');
    ok(c.student!==-1||c.first!==-1,'and the child is found too');
  });
{
  /* A familiar name beside a parent is theirs, not a surname. */
  const c=applicantColumns_(['Student Name','Grade','P1 First Name',
    'P1 Familiar Name','P1 Last Name','P1 Email']);
  const row=['Juno Park','5','Katherine','Katie','Park','katie@example.com'];
  ok(applicantName_(row,c.parents[0])==='Katie Park',
     'so the letter goes to '+applicantName_(row,c.parents[0]));
}

console.log('\nthe letter as she writes it');
{
  const fam={parent:'Alana Shapiro and Mattie Shapiro',first:'Wren',
    student:'Wren Shapiro'};
  const said=schedulingText_(fam,'5-8');
  ok(said.indexOf('Dear Alana and Mattie,')===0,
     'it opens "'+said.split('\n')[0]+'"');
  ok(said.replace(/\s+/g,' ').indexOf('Due to a large influx of applications, there '+
     'may be a brief delay in my returning your call should I miss you on the first '+
     'attempt, but I will follow up as promptly as possible.')!==-1,
     'the delay paragraph is in it, word for word');
  ok(/Best,\n\nMaren\n\n--\nMaren Helmacy/.test(said),'and her signature under it');
  ok(/Associate Director of Lower and Middle School Admissions/.test(said)&&
     /272 Sixth Avenue/.test(said)&&/New York, NY 10014/.test(said)&&
     /\(212\) 477-5316 x298/.test(said)&&/mhelmacy@lrei\.org/.test(said)&&
     /www\.lrei\.org/.test(said),'with every line of it');
  ok(said.indexOf('{i}')===-1&&said.indexOf('{/i}')===-1,
     'and no marks of its own are left in the words');
  const html=schedulingHtml_(fam,'5-8');
  ok(/<em>Due to a large influx of applications/.test(html)&&
     /promptly as possible\.<\/em>/.test(html),
     'that paragraph is in italics in the email');
  ok((html.match(/<em>/g)||[]).length===1,'and nothing else is');
  ok(/<a href="https:\/\/www\.lrei\.org">www\.lrei\.org<\/a>/.test(html),
     'the website is a link in the email');
  ok(/<a href="mailto:mhelmacy@lrei\.org">/.test(html),'and so is her address');
  ok(!/<a href="mailto:[^"]*">[^<]*<\/a><\/a>/.test(html),'and never twice over');
  /* Her sign-off is hers: a Settings row takes its place. */
  setSetting_('Email Signature','--\nMaren');
  clearReadCache_();
  ok(/Best,\n\nMaren\n\n--\nMaren$/.test(schedulingText_(fam,'5-8')),
     'changed in Settings, the letter follows');
  setSetting_('Email Signature',DEFAULT_SIGNATURE_);
  clearReadCache_();
}

console.log('\nthe dialog has somewhere to paste it');
global.__dialogs.length=0;
showSchedulingDialog();
const html=String(global.__dialogs[0].html||'');
ok(/id="pasted"/.test(html),'a box to paste into');
ok(/api_parseApplicants/.test(html),'which shows what it read first');
ok(/api_schedulingAddMany/.test(html),'and a button to write them all down');

console.log('\nshe pastes the batch in and everybody is greeted by the name they use.');
