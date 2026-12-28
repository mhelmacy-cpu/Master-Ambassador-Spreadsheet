// A pile of transcripts, put together as one file in the order they
// happened. The ordering is the part that has to be right, so it is
// worked out in the script rather than in the dialog, and this is it:
// the school year off the file name, the grade where there is no year,
// the first page where the name says nothing, and anything it cannot
// place left at the end rather than dropped in the middle.
const fs=require('fs'); const {makeMock}=require(__dirname+'/mock.js');
const m=makeMock();
const G=s=>s.replace(/^(?:const|var|let)\s+(\w+)\s*=/gm,'global.$1 =').replace(/^function\s+(\w+)\s*\(/gm,'global.$1 = function $1(');
eval(G(fs.readFileSync('build/Data.gs','utf8')));
eval(G(fs.readFileSync('build/App.gs','utf8')));
const ok=(c,msg)=>{ if(!c) throw new Error('FAIL: '+msg); console.log('  ok: '+msg); };
const order=list=>orderTranscripts_(list.map(x=>typeof x==='string'?{name:x}:x));
const names=r=>r.files.map(f=>f.name);

console.log('the school year off the file name');
{
  const r=order(['Bergman_Charlie_2022-2023.pdf','Bergman_Charlie_2020-2021.pdf',
                 'Bergman_Charlie_2021-2022.pdf']);
  ok(r.by==='year','it goes by the year');
  ok(names(r).join(' | ')==='Bergman_Charlie_2020-2021.pdf | '+
     'Bergman_Charlie_2021-2022.pdf | Bergman_Charlie_2022-2023.pdf',
     'earliest first: '+names(r).map(n=>n.replace(/\D*(\d{4}).*/,'$1')).join(', '));
  ok(r.files[0].said==='2020','and it says what it went on: "'+r.files[0].said+'"');
  ok(r.files.every(f=>f.placed),'all three placed');
}

console.log('\nwritten the short way, or with a slash');
{
  const r=order(['Smith 2023-24.pdf','Smith 2021/22.pdf','Smith 2022-23.pdf']);
  ok(names(r)[0]==='Smith 2021/22.pdf'&&names(r)[2]==='Smith 2023-24.pdf',
     '2021/22, 2022-23, 2023-24');
}

console.log('\nthe grade, where no year is written anywhere');
{
  const r=order(['Charlie Grade 5.pdf','Charlie Pre-K.pdf','Charlie Grade 1.pdf',
                 'Charlie Grade K.pdf']);
  ok(r.by==='grade','nothing says a year, so it goes by the grade');
  ok(names(r).join(' | ')==='Charlie Pre-K.pdf | Charlie Grade K.pdf | '+
     'Charlie Grade 1.pdf | Charlie Grade 5.pdf',
     'Pre-K, K, 1, 5: '+names(r).join(', '));
  ok(r.files[0].said==='Pre-K'&&r.files[1].said==='kindergarten',
     'said in her words: "'+r.files[0].said+'", "'+r.files[1].said+'"');
}

console.log('\nthe terms inside one school year');
{
  const r=order(['Bergman 2023-2024 Spring.pdf','Bergman 2023-2024 Fall.pdf',
                 'Bergman 2023-2024 Winter.pdf']);
  ok(r.by==='','one year between them, so the year decides nothing');
  const t=order(['Bergman 2023-2024 Spring.pdf','Bergman 2023-2024 Fall.pdf',
                 'Bergman 2024-2025 Fall.pdf']);
  ok(t.by==='year','two years, and now it does');
  ok(names(t)[2]==='Bergman 2024-2025 Fall.pdf','the later year last');
  ok(names(t)[0]==='Bergman 2023-2024 Fall.pdf','and the autumn before the spring');
  ok(t.files[0].said==='Fall, 2023','which it says: "'+t.files[0].said+'"');
}

console.log('\na name that says nothing, and a first page that does');
{
  const r=order([
    {name:'scan0002.pdf',text:'LITTLE RED SCHOOL HOUSE Report 2019-2020 Grade 4'},
    {name:'scan0001.pdf',text:'LITTLE RED SCHOOL HOUSE Report 2017-2018 Grade 2'}]);
  ok(names(r)[0]==='scan0001.pdf','the page is read when the name is a scanner number');
  ok(r.files[0].said==='2017, grade 2','"'+r.files[0].said+'"');
}

console.log('\nand the earliest year on a page that lists several');
{
  const one={name:'a.pdf',text:'Transcript 2021-2022 2022-2023 2023-2024 cumulative'};
  const w=transcriptWhen_(one.name,one.text);
  ok(w.year===2021,'a cumulative transcript starts where it starts: '+w.year);
}

console.log('\nthe name wins over the page, because she wrote the name');
{
  const w=transcriptWhen_('Bergman Grade 6 2023-2024.pdf',
    'printed 9/12/2026 ... 2015-2016 ...');
  ok(w.year===2023&&w.grade===6,'2023 and grade 6, not the date it was printed');
}

console.log('\na file it cannot place waits at the end');
{
  const r=order(['Bergman 2021-2022.pdf','immunizations.pdf','Bergman 2019-2020.pdf']);
  ok(names(r)[2]==='immunizations.pdf','"'+names(r).join(', ')+'"');
  ok(r.files[2].placed===false&&r.files[2].said==='',
     'and it is marked as one she should look at');
  ok(r.placed===2,'two of the three placed');
}

console.log('\nnothing to go on at all leaves the pile exactly as she picked it');
{
  const r=order(['one.pdf','two.pdf','three.pdf']);
  ok(r.by==='','it says it went on nothing');
  ok(names(r).join(',')==='one.pdf,two.pdf,three.pdf','and moved nothing');
}

console.log('\na middle initial is not a kindergarten');
{
  ok(transcriptWhen_('Bergman K Charlie 2022-2023.pdf','').grade===null,
     'the K in a name is left alone');
  ok(transcriptWhen_('Bergman Charlie Gr. K.pdf','').grade===0,
     'but "Gr. K" is the kindergarten');
}

console.log('\nwhat to call the one file');
{
  ok(commonName_(['Bergman_Charlie_Grade 5.pdf','Bergman_Charlie_Grade 6.pdf'])===
     'Bergman Charlie','from what the names have in common: '+
     commonName_(['Bergman_Charlie_Grade 5.pdf','Bergman_Charlie_Grade 6.pdf']));
  ok(commonName_(['apple.pdf','zebra.pdf'])==='','and nothing where they share nothing');
  ok(api_combineName(['Bergman_Charlie_Grade 5.pdf','Bergman_Charlie_Grade 6.pdf'])
     .name==='Bergman Charlie transcripts','which the box starts with');
  ok(api_combineName([]).name==='Transcripts','or just "Transcripts"');
}

console.log('\nsaving the one file');
{
  const b64=Utilities.base64Encode([37,80,68,70]);
  const first=api_combineSave('Bergman Charlie transcripts',b64);
  ok(first.name==='Bergman Charlie transcripts.pdf','saved as "'+first.name+'"');
  ok(first.folderName==='Combined Transcripts','into '+first.folderName);
  ok(first.renamed===false,'with nothing in its way');
  const again=api_combineSave('Bergman Charlie transcripts',b64);
  ok(again.name==='Bergman Charlie transcripts (2).pdf',
     'a second one is numbered: "'+again.name+'"');
  ok(again.renamed===true,'and says so, because she writes on these');
  const folder=DriveApp.getFoldersByName('Combined Transcripts').next();
  let n=0,files=folder.getFiles();while(files.hasNext()){files.next();n++;}
  ok(n===2,'two files in the folder, the first untouched');
}

console.log('\nand the dialog is there to drop them on');
{
  global.__dialogs.length=0;
  showCombineDialog();
  const d=global.__dialogs[0]||{};
  ok(d.title==='Combine PDFs','it opens: '+d.title);
  ok(d.loose===true,'loose, so she can carry on in the spreadsheet while it works');
  ok(/api_transcriptOrder/.test(String(d.html)),'the order comes from the script');
  ok(/api_combineSave/.test(String(d.html)),'and the one file goes to her Drive');
}

console.log('\na pile of transcripts, in the order they happened.');
