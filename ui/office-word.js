'use strict';
const {strToU8,zipSync}=require('fflate');
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const children=(doc,name)=>Array.from(doc.getElementsByTagNameNS(W,name));
function escape(text){
  return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function word(paragraphs,table=[]){
  const para=text=>'<w:p><w:r><w:t xml:space="preserve">'+escape(text)+'</w:t></w:r></w:p>';
  const rows=table.map(row=>'<w:tr>'+row.map(v=>'<w:tc><w:tcPr/><w:p><w:r><w:t>'+escape(v)+'</w:t></w:r></w:p></w:tc>').join('')+'</w:tr>').join('');
  return zipSync({
    '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml':strToU8('<w:document xmlns:w="'+W+'"><w:body>'+paragraphs.map(para).join('')+
      (rows?'<w:tbl><w:tblPr/><w:tblGrid>'+table[0].map(()=>'<w:gridCol w:w="3000"/>').join('')+'</w:tblGrid>'+rows+'</w:tbl>':'')+'<w:sectPr/></w:body></w:document>')
  });
}
module.exports=function register({add,example,table,unpack,fail}){
  function read(bytes){
    const parts=unpack(bytes);
    if(!parts['[Content_Types].xml']||!parts['_rels/.rels']||!parts['word/document.xml'])fail('Missing DOCX package parts.');
    for(const [path,content] of Object.entries(parts)){
      if(/(header|footer|endnotes|footnotes|comments|media\/|activeX|customXml|signature|vbaProject)/i.test(path))fail('Use a simple DOCX without attachments, headers, comments or signatures.');
      if(!/\.(xml|rels)$/i.test(path))continue;
      const text=new TextDecoder().decode(content);
      if(/<!DOCTYPE|TargetMode\s*=\s*["']External|macroEnabled|oleObject|altChunk/i.test(text))fail('External or active document content is unsupported.');
    }
    const doc=new DOMParser().parseFromString(new TextDecoder().decode(parts['word/document.xml']),'application/xml');
    if(doc.querySelector('parsererror')||!children(doc,'body').length||
      ['ins','del','fldSimple','fldChar','instrText','sdt','drawing','object'].some(k=>children(doc,k).length))fail('Unsupported fields, changes or invalid document.');
    return {doc,parts,paragraphs:children(doc,'p').map(p=>children(p,'t').map(t=>t.textContent).join(''))};
  }
  add('Word mail merge','Select a simple DOCX and a CSV or XLSX with up to 50 rows. Use {{name}} and other lowercase column names in single text runs. Blank or unresolved fields stop the merge.',
    ()=>[example('letter.docx',word(['Dear {{name}},','Your team is {{team}}.'])),example('contacts.csv','name,team\nLee,A\nRenée,B')],
    async files=>{
      const template=files.find(f=>/\.docx$/i.test(f.name));
      if(files.length!==2||!template)fail('Choose one DOCX and one table.');
      const rows=await table(files.find(f=>f!==template)),bytes=new Uint8Array(await template.arrayBuffer());
      if(!rows.length||rows.length>50||rows.length*bytes.length>16777216)fail('Use a smaller template or up to 50 recipients.');
      const zip={};
      for(const [i,row] of rows.entries()){
        const {doc,parts}=read(bytes);
        let replacements=0;
        for(const t of children(doc,'t'))t.textContent=t.textContent.replace(/\{\{([a-z][\w-]*)\}\}/g,(_,key)=>{
          if(!Object.hasOwn(row,key)||!row[key])fail('Missing '+key+' at '+row._source);
          replacements++;return row[key];
        });
        if(!replacements)fail('Use at least one placeholder in a single text run.');
        parts['word/document.xml']=strToU8(new XMLSerializer().serializeToString(doc));
        const out=zipSync(parts);
        if(read(out).paragraphs.some(s=>/\{\{|\}\}/.test(s)))fail('Unresolved or split field. Check the template.');
        zip['letter-'+(i+1)+'.docx']=out;
      }
      return {name:'letters.zip',bytes:zipSync(zip),preview:rows.length+' recipients → '+Object.keys(zip).length+' letters\n'+Object.keys(zip).join('\n')};
    });
  add('Meeting minutes','Choose Markdown notes and an action table with action, owner and due columns. Blank dates or owners are flagged for review.',
    ()=>[example('meeting.md','# Decisions\nShip Friday.'),example('actions.csv','action,owner,due\nTest,Jo,Friday\nSign off,Sam,')],
    async files=>{
      const notes=files.find(f=>/\.md$/i.test(f.name));
      if(!notes||files.length!==2)fail('Choose notes and an action table.');
      const data=await table(files.find(f=>f!==notes),['action','owner','due']);
      const rows=data.map(r=>[r.action,r.owner,r.due]);
      const bytes=word((await notes.text()).split(/\r?\n/),[['Action','Owner','Due'],...rows]);
      const {doc}=read(bytes);
      if(children(doc,'tbl').length!==1||children(doc,'tr').length!==rows.length+1)fail('Table verification failed.');
      return {name:'minutes.docx',bytes,preview:rows.length+' actions · missing owner or date on '+rows.filter(r=>!r[1]||!r[2]).length+' rows\n'+JSON.stringify(rows.slice(0,5))};
    });
  add('Policy revision report','Select two simple DOCX files. The file named old.docx is compared to the other version. Report paragraph additions, removals and moves.',
    ()=>[example('old.docx',word(['# Leave','Keep','Delete'])),example('new.docx',word(['# Leave','Added','Keep']))],
    async files=>{
      const old=files.find(f=>/^old\.docx$/i.test(f.name));
      if(!old||files.length!==2)fail('Choose old.docx and one new document.');
      async function entries(file){
        let section='Start';
        const {doc,paragraphs}=read(new Uint8Array(await file.arrayBuffer()));
        return children(doc,'p').map((p,i)=>{
          const style=children(p,'pStyle')[0]?.getAttributeNS(W,'val');
          if(/^heading/i.test(style)||/^#/.test(paragraphs[i]))section=paragraphs[i];
          return {text:paragraphs[i],path:section+' / paragraph '+(i+1)};
        });
      }
      const before=await entries(old),after=await entries(files.find(f=>f!==old)),changes=[];
      for(const item of before){
        const next=after.find(n=>!n.used&&n.text===item.text);
        if(!next)changes.push('Removed · '+item.path+' · '+item.text);
        else{
          next.used=true;
          if(next.path!==item.path)changes.push('Moved · '+item.path+' → '+next.path+' · '+item.text);
        }
      }
      for(const n of after)if(!n.used)changes.push('Added · '+n.path+' · '+n.text);
      const text=changes.join('\n')||'No paragraph changes';
      return {name:'revision.txt',preview:text,bytes:strToU8(text)};
    });
};
