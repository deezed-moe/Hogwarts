function doPost(e) {
  try {
    const req=JSON.parse(e.postData.contents || '{}');
    const props=PropertiesService.getScriptProperties();
    const token=props.getProperty('RUMAH_SHARED_TOKEN');
    if (!token || req.token!==token) throw new Error('Token tidak sah.');
    const id=props.getProperty('RUMAH_SPREADSHEET_ID');
    if (!id) throw new Error('RUMAH_SPREADSHEET_ID belum ditetapkan.');
    const ss=SpreadsheetApp.openById(id);
    const sheet=tab_(ss,'Data Operasi Pengawas');
    const lock=LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const version=String(sheet.getRange('B1').getValue() || '');
      if (req.action==='load') {
        const rows=sheet.getLastRow()>1 ? sheet.getRange(2,1,sheet.getLastRow()-1,1).getDisplayValues() : [];
        const json=rows.map(r=>String(r[0]).replace(/^~/,'')).join('');
                const saved=json?JSON.parse(json):{year:new Date().getFullYear(),colors:{},records:[],demo:false};
        const incoming=readSources_();
        const excluded=new Set(saved.archivedSourceIds || []);
        const flags=saved.sourceFlags || {};
        const records=incoming.filter(r=>!excluded.has(r.id)).map(r=>({...r,demeritApplied:!!flags[r.id]}));
        return json_({ok:true,version,state:{...saved,records:[...(saved.records || []).filter(r=>!r.source),...records],demo:false}});
      }
      if (req.action!=='save' || !req.state || !Array.isArray(req.state.records)) throw new Error('Data tidak sah.');
      if (String(req.version || '')!==version) throw new Error('Rekod telah berubah pada peranti lain. Muat semula halaman dan cuba lagi.');
            const oldRows=sheet.getLastRow()>1 ? sheet.getRange(2,1,sheet.getLastRow()-1,1).getDisplayValues() : [];
      const oldJson=oldRows.map(r=>String(r[0]).replace(/^~/,'')).join('');
      const old=oldJson?JSON.parse(oldJson):{};
      const flags={...(old.sourceFlags || {})};
      req.state.records.filter(r=>r.source).forEach(r=>{flags[r.id]=!!r.demeritApplied;});
      const archived=new Set(old.archivedSourceIds || []);
      if(req.archive && Array.isArray(req.archive.records)) {
        req.archive.records.filter(r=>r.source).forEach(r=>archived.add(r.id));
      }
      const stored={...req.state,records:req.state.records.filter(r=>!r.source),sourceFlags:flags,archivedSourceIds:[...archived],demo:false};
      const json=JSON.stringify(stored);
      if (json.length>1000000) throw new Error('Data melebihi had simpanan.');
      const chunks=[]; for(let i=0;i<json.length;i+=30000) chunks.push(['~'+json.slice(i,i+30000)]);
      const next=Utilities.getUuid();
      if (req.archive) {
        const archive=tab_(ss,'Arkib Operasi Pengawas');
        const text=JSON.stringify(req.archive);
        for(let i=0;i<text.length;i+=30000) archive.appendRow([new Date(),String(req.archive.year || ''),i/30000+1,'~'+text.slice(i,i+30000)]);
      }
      const view=tab_(ss,'Rekod Rumah');
      const rows=[['ID','Jenis','Nama / Kamar','Rumah','Tingkatan','Tarikh','Tarikh Dihantar','Mata','Demerit','Butiran']];
      req.state.records.forEach(r=>rows.push([r.id,r.type,r.name,r.house,r.form,r.date,r.submittedAt || r.date,r.points,r.demeritApplied?'YA':'TIDAK',r.details].map(safeCell_)));
      view.clearContents(); view.getRange(1,1,rows.length,10).setValues(rows); view.setFrozenRows(1);
      sheet.clearContents(); sheet.getRange(1,1,1,2).setValues([['Data JSON',next]]);
      sheet.getRange(2,1,chunks.length,1).setValues(chunks);
      return json_({ok:true,version:next});
    } finally { lock.releaseLock(); }
  } catch(error) { return json_({ok:false,error:String(error.message || error)}); }
}
function tab_(ss,name) { return ss.getSheetByName(name) || ss.insertSheet(name); }
function safeCell_(v) { if(v===null || v===undefined)return ''; if(typeof v==='string' && /^[=+@-]/.test(v))return "'"+v; return v; }
function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function generateRumahToken() { const token=Utilities.getUuid()+Utilities.getUuid(); console.log(token); return token; }
function authorizeRumahSheets() {
  const id=PropertiesService.getScriptProperties().getProperty('RUMAH_SPREADSHEET_ID');
  if(!id) throw new Error('Tetapkan RUMAH_SPREADSHEET_ID dahulu.');
  const ss=SpreadsheetApp.openById(id); ['Data Operasi Pengawas','Rekod Rumah','Arkib Operasi Pengawas'].forEach(n=>tab_(ss,n));
  RUMAH_SOURCES_.forEach(source=>sourceSheet_(source));
}


const RUMAH_SOURCES_ = [
  {type:'lewat',id:'1GecegypmC9pzt3n3R2yhHgNwzCLg02x4VDr1zI-qzFU',gid:861703588},
  {type:'kamar',id:'1iUlpuuQcwQ2KB-LL3elT_90GafaAU7UCZzEMgs6NIQA',gid:383275940},
  {type:'demerit',id:'1OtfK4UW_sIA_g3coyBFQ9eSkeAzirZuxvgcuc0DdFXE',gid:598700273},
  {type:'parcel',id:'1oHYmTpC40KZOHGUgHtgK32tGxPKaS5z5_aCo9_h474I',gid:173971961}
];
function sourceSheet_(source) {
  const ss=SpreadsheetApp.openById(source.id);
  const sheet=ss.getSheets().find(s=>s.getSheetId()===source.gid);
  if (!sheet) throw new Error('Tab '+source.type+' tidak ditemui (gid '+source.gid+').');
  return sheet;
}
function header_(v) { return String(v || '').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim(); }
function columns_(row) {
  const h=row.map(header_);
  // Names are listed in order of preference, whatever the column order in the sheet.
  const find=names=>{ for (const n of names) { const i=h.indexOf(n); if (i>=0) return i; } return -1; };
  return {
    id:find(['ID REKOD','ID','REPORT ID']),
    name:find(['NAMA MURID','NAMA PELAJAR','NAMA KAMAR','NAMA','NAMA PENUH']),
    room:find(['NAMA KAMAR','KAMAR']),
    className:find(['KELAS','NAMA KELAS','CLASS']),
    form:find(['TINGKATAN','FORM']),
    house:find(['RUMAH','RUMAH SUKAN','HOUSE']),
    date:find(['TARIKH','TARIKH KEJADIAN','REPORT DATE','TARIKH DIHANTAR','TARIKH PARCEL DIHANTAR']),
    submitted:find(['DIHANTAR PADA','MASA DIREKOD','DIREKOD PADA','SUBMITTED AT','RECORDED AT','SUBMITTED ON']),
    status:find(['STATUS','STATUS PEMERIKSAAN']),
    details:find(['BUTIRAN KEJADIAN','BUTIRAN PARCEL','CATATAN','CATATAN DEMERIT','KATEGORI']),
    points:find(['MATA DITOLAK','MATA','MATA DEMERIT']),
    claimedAt:find(['TARIKH DAN MASA DITERIMA','TARIKH MASA DITERIMA','TARIKH DITERIMA']),
    applied:find(['DEMERIT SELESAI'])
  };
}
function headerIndex_(rows) {
  return rows.slice(0,15).findIndex(row=>{ const c=columns_(row); return c.name>=0 && c.date>=0; });
}
// Describes a heading mismatch without exposing cell contents, which may be student names.
function headerProblem_(source,sheet) {
  const matches=sheet.getParent().getSheets().filter(s=>{
    const cols=s.getLastColumn(), rows=s.getLastRow();
    return cols && rows && headerIndex_(s.getRange(1,1,Math.min(15,rows),cols).getValues())>=0;
  }).map(s=>'"'+s.getName()+'" (gid '+s.getSheetId()+')');
  return source.type.toUpperCase()+': tajuk lajur nama dan tarikh tidak ditemui dalam tab "'+sheet.getName()+'" (gid '+source.gid+'). '+
    (matches.length ? 'Tajuk yang sepadan ada dalam tab '+matches.join(', ')+'.' : 'Tiada tab lain dengan tajuk yang sepadan.');
}
function sourceDate_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v,'Asia/Kuala_Lumpur','yyyy-MM-dd');
  const s=String(v || '').trim();
  let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1]+'-'+m[2]+'-'+m[3];
  m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  return '';
}
function sourceTimestamp_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString();
  return sourceDate_(v);
}
function sourceId_(type,key) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,type+'|'+key);
  return type+'-'+Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'');
}
function houseFor_(value) {
  const s=String(value || '').toUpperCase().trim();
  const names=['RAJA MELEWAR','TUNKU KURSIAH','RAJA HITAM','TUNKU BURHANUDDIN'];
  if (names.indexOf(s)>=0) return s;
  const code=s.match(/(?:^|[-–])([A-Z]+)\d*$/);
  return code ? ({K:names[1],M:names[0],H:names[2],B:names[3]}[code[1]] || '') : '';
}
function readSources_() {
  let result=[];
  const problems=[];
  RUMAH_SOURCES_.forEach(source=>{
    let values, sheet;
    try { sheet=sourceSheet_(source); values=sheet.getDataRange().getValues(); }
    catch(e) { problems.push(source.type.toUpperCase()+': tidak dapat dibaca. Semak akses dan gid. '+e.message); return; }
    const index=headerIndex_(values);
    if(index<0) {
      if(values.length<=1 && !values[0].some(String)) return;
      problems.push(headerProblem_(source,sheet));
      return;
    }
    const col=columns_(values[index]);
    const seen={};
    values.slice(index+1).forEach(row=>{
      const get=k=>col[k]>=0 ? row[col[k]] : '';
      const name=String(get('name') || '').trim();
      const date=sourceDate_(get('date'));
      if(!name || !date) return;
      const className=String(get('className') || '');
      const formMatch=String(get('form') || '').match(/[1-5]/) || className.match(/^[1-5]/) || (source.type==='kamar' ? name.match(/^[A-Z]([1-5])-/) : null);
      const form=formMatch ? Number(formMatch[0].replace(/\D/g,'') || (formMatch[1] || '')) : null;
      const roomForm=source.type==='kamar' && /^[A-Z][1-5]-/i.test(name) ? Number(name.charAt(1)) : null;
      const idValue=String(get('id') || '').trim();
      const key=idValue ? idValue+'|'+name : [name,date,className,String(get('submitted') || '')].join('|');
      const count=seen[key] || 0; seen[key]=count+1;
      const status=String(get('status') || '').toUpperCase();
      const claimedAt=sourceDate_(get('claimedAt'));
      result.push({
        id:sourceId_(source.type,key+'|'+count),source:source.type,type:source.type,
        name:source.type==='kamar' && col.room>=0 ? String(get('room') || name) : name,
        house:houseFor_(get('house') || (source.type==='kamar' ? name : '')),
        form:roomForm || ([1,2,3,4,5].includes(form) ? form : null),
        date:date,submittedAt:sourceTimestamp_(get('submitted')) || date,
        recordedAt:sourceTimestamp_(get('submitted')) || date,
        points:Math.abs(Number(get('points')) || 0),details:String(get('details') || ''),
        status:status,deliveredAt:source.type==='parcel' ? date : '',
        claimedAt:claimedAt,claimed:!!claimedAt || /^(SUDAH|TELAH) DIAMBIL$/.test(status)
      });
    });
  });
  if(problems.length) throw new Error(problems.join(' '));
  return result;
}
function inspectRumahSources() {
  RUMAH_SOURCES_.forEach(source=>{
    try {
      const sheet=sourceSheet_(source);
      const rows=sheet.getRange(1,1,Math.min(15,Math.max(1,sheet.getLastRow())),Math.max(1,sheet.getLastColumn())).getDisplayValues();
      const index=headerIndex_(rows);
      console.log(index>=0 ? source.type.toUpperCase()+': OK | tab "'+sheet.getName()+'" | baris '+(index+1)+' | '+rows[index].join(' | ') : headerProblem_(source,sheet));
    } catch(e) { console.log(source.type.toUpperCase()+': '+e.message); }
  });
}
