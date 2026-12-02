// Basic info sheets: the lines she adds to an applicant's sheet before
// she prints it. Nothing here belongs to a tour.
//
// The marking up itself happens in her browser, where a PDF can be
// written on and Apps Script cannot. What is checked here is the part
// that lives in the script: the lines, where they are kept, the dialog
// that goes to the browser, and the file that comes back.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };

setupSpreadsheet();

console.log('what she writes on every sheet');
const setup=api_basicInfoSetup();
ok(setup.lines.join(' / ')==='Marital Status: / Tour: / PI: / Assessment: / FA: / SIB: / Notes',
   'out of the box: '+setup.lines.join(' '));
ok(setup.size===18,'at '+setup.size+' point, the size of her own');
ok(/pdf-lib/.test(setup.lib.pdflib)&&/pdf\.min\.js$/.test(setup.lib.pdfjs)&&
   /pdf\.worker/.test(setup.lib.worker),'with the three libraries the browser needs');
ok(Object.keys(setup.lib).every(k=>/^https:\/\//.test(setup.lib[k])),
   'all of them fetched over https');

console.log('\nand they are hers, on the Settings sheet');
ok(trim_(setting_('Basic Info Sheet Lines',''))!=='','a settings row holds them');
api_basicInfoSaveLines('Marital Status:\nTour:\n\nInterview:\nNotes\n',22);
clearReadCache_();
ok(basicInfoLines_().join(' / ')==='Marital Status: / Tour: / Interview: / Notes',
   'changed in the dialog, they are saved: '+basicInfoLines_().join(' '));
ok(setting_('Basic Info Sheet Lines','').indexOf('|')!==-1,
   'kept one to a bar so the cell stays readable: '+setting_('Basic Info Sheet Lines',''));
ok(api_basicInfoSetup().size===22,'and the size with them');
let threw='';
try { api_basicInfoSaveLines('   \n  \n',18); } catch(e){ threw=e.message; }
ok(/nothing to put/i.test(threw),'an empty box is refused: "'+threw+'"');
api_basicInfoSaveLines(BASIC_INFO_LINES_.join('\n'),18);
clearReadCache_();
ok(basicInfoLines_().length===7,'and put back, there are seven again');
/* A setting she has never had is added rather than dropped. */
ok(setSetting_('A Brand New Setting','yes')>1,'a new setting makes its own row');
clearReadCache_();
ok(setting_('A Brand New Setting','')==='yes','and reads back as "yes"');

console.log('\nthe dialog she drops the download into');
global.__dialogs.length=0;
showBasicInfoDialog();
const html=String(global.__dialogs[0].html||'');
ok(/type="file"[^>]*accept="application\/pdf/.test(html),'takes a PDF');
ok(/multiple/.test(html),'more than one at a time');
ok(html.indexOf('Marital Status:')!==-1,'with her lines already in the box');
ok(/pdf-lib\.min\.js/.test(html)&&/pdf\.worker\.min\.js/.test(html),
   'and knows where to get the two libraries');
ok(/api_basicInfoLibrary/.test(html),
   'with the script itself as a fallback where the school network will not reach them');
ok(/drawText/.test(html)&&/getTextContent/.test(html),
   'it reads where the printing ends and draws the lines under it');
ok(/api_basicInfoSave\(/.test(html),'and hands the finished file back to be saved');
ok(global.__dialogs[0].loose===true,
   'it opens loose, so the spreadsheet is hers to use while it saves');
ok(html.indexOf('Save one file per child')!==-1,
   'one file per child is the first thing offered');
ok(html.indexOf('Save the batch as one file')!==-1,'with the whole batch beside it');
ok(/api_basicInfoSaveOne/.test(html),'each one saved on its own');
ok(/copyPages/.test(html),'by taking that page out of the marked up file');

console.log('\nthe file that comes back');
const made=api_basicInfoSave('Basic Info Sheets.pdf',
  Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')));
ok(global.__drive.length===1,'one file on her Drive');
ok(made.name==='Basic Info Sheets - marked up.pdf','called "'+made.name+'"');
ok(global.__drive[0].getBlob().getContentType()==='application/pdf','and it is a PDF');
ok(/^https:\/\/drive/.test(made.url),'with a link to open it: '+made.url);
const second=api_basicInfoSave('',Utilities.base64Encode(Buffer.from('x','utf8')));
ok(second.name==='Basic Info Sheets - marked up.pdf',
   'a file with no name of its own still gets one');

console.log('\nthe folder they go in');
{
  global.__drive.length=0;
  const made=api_basicInfoSaveOne('Charlie Bergman',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')));
  ok(made.name==='Charlie Bergman.pdf','saved as "'+made.name+'"');
  ok(made.folderName==='Basic Info Sheets','in a folder called '+made.folderName);
  ok(made.already===false,'and it was not there before');
  /* She writes on these while she is on the telephone. A sheet that is
   * already there is left exactly as it is. */
  const again=api_basicInfoSaveOne('Charlie Bergman',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 different','utf8')));
  ok(again.already===true,'saved again, the one she has written on is left alone');
  ok(global.__drive.length===1,'so there is still one file, not two');
  setSetting_('Basic Info Sheets Folder','Admissions 2027-28');
  clearReadCache_();
  const other=api_basicInfoSaveOne('Nina Okafor',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')));
  ok(other.folderName==='Admissions 2027-28',
     'the folder is hers to name: '+other.folderName);
  /* A folder link in Settings means that folder and no other, for when
   * she has two of a name. */
  setSetting_('Basic Info Sheets Folder',
    'https://drive.google.com/drive/folders/folder-Admissions202728xxxxxxxxxx');
  clearReadCache_();
  const linked=api_basicInfoSaveOne('Juno Park 3rd',
    Utilities.base64Encode(Buffer.from('%PDF-1.4 pretend','utf8')));
  ok(linked.folderName==='Admissions 2027-28',
     'a link points at the one she means: '+linked.folderName);
  setSetting_('Basic Info Sheets Folder',
    'https://drive.google.com/drive/folders/notarealfolderidatallxxxx');
  clearReadCache_();
  let lost='';
  try { api_basicInfoSaveOne('Nobody',Utilities.base64Encode(Buffer.from('x','utf8'))); }
  catch(e){ lost=e.message; }
  ok(/could not be opened/.test(lost),'and a link that is wrong says so: "'+
     lost.slice(0,48)+'..."');
  setSetting_('Basic Info Sheets Folder','Basic Info Sheets');
  clearReadCache_();
}

console.log('\nor a Google Doc to type on');
{
  const png=Utilities.base64Encode(Buffer.from('fake png bytes','utf8'));
  global.__doc.length=0;
  const doc=api_basicInfoDoc('Charlie Bergman 6th',png,
    ['Marital Status: Married','Tour:','PI:','Assessment:','FA: No','SIB:','Notes'],
    '5-8');
  ok(doc.already===false&&doc.name==='Charlie Bergman 6th','made "'+doc.name+'"');
  ok(doc.folderName==='Basic Info Sheets/5th-8th','in '+doc.folderName);
  ok(/docs\.google\.com/.test(doc.url),'as a Google Doc: '+doc.url);
  const body=global.__doc;
  ok(body[0]&&body[0].image,'the page itself is in it as a picture');
  ok(body[0].w===612-48,'as wide as the page, '+body[0].w+' points');
  ok(body.slice(1).map(x=>x.t||x).join(' | ')===
     'Marital Status: Married | Tour: | PI: | Assessment: | FA: No | SIB: | Notes',
     'with her lines under it as text: '+body.slice(1).map(x=>x.t||x).join(' '));
  ok(global.__page.width===612&&global.__page.height===792,
     'on letter paper, '+global.__page.width+' by '+global.__page.height);
  ok(global.__drive.some(f=>f.folder==='Basic Info Sheets/5th-8th'&&f.id),
     'and it is moved into the folder with the rest');
  /* The one she has been typing in is never written over. */
  const again=api_basicInfoDoc('Charlie Bergman 6th',png,['Tour:'],'5-8');
  ok(again.already===true,'made again, hers is left alone');
}

console.log('\nfetching a library when her network will not');
global.__fetched.length=0;
const code=api_basicInfoLibrary('pdflib');
ok(global.__fetched.length===1&&/pdf-lib/.test(global.__fetched[0]),
   'the script fetches it instead: '+global.__fetched[0]);
ok(typeof code==='string'&&code.length>0,'and hands the browser the code');
let bad='';
try { api_basicInfoLibrary('something-else'); } catch(e){ bad=e.message; }
ok(/No library/.test(bad),'nothing else can be fetched through it: "'+bad+'"');

console.log('\nit is on the menu');
global.__menus.length=0;
onOpen();
const items=[];
global.__menus.forEach(menu=>(menu.items||[]).forEach(i=>items.push(i.label+' -> '+i.fn)));
ok(items.some(i=>i==='Basic Info Sheets... -> showBasicInfoDialog'),
   'as "Basic Info Sheets..."');

console.log('\nher applicants\' sheets come out of the printer ready to write on.');
