(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'smstj-merit-dashboard-v1';
  const houses = [
    { name: 'RAJA MELEWAR', color: '#e85750' },
    { name: 'TUNKU KURSIAH', color: '#edc84e' },
    { name: 'RAJA HITAM', color: '#62b778' },
    { name: 'TUNKU BURHANUDDIN', color: '#5a9be9' }
  ];
  const defaults = { 1: '#8fd2f2', 2: '#efa45b', 3: '#a486bc', 4: '#173c61', 5: '#d8d6d1' };
  const categories = [ ['all','SEMUA'], ['lewat','LEWAT'], ['kamar','KAMAR'], ['demerit','DEMERIT'], ['merit','MERIT'] ];
  const labels = Object.fromEntries([...categories, ['parcel','PARCEL']]);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const dateString = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate()-n); return dateString(d); };
  const displayDate = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return 'Tarikh tidak dinyatakan'; const [y,m,d] = value.split('-').map(Number); const date=new Date(y,m-1,d); return Number.isNaN(date.getTime()) ? 'Tarikh tidak dinyatakan' : new Intl.DateTimeFormat('ms-MY',{day:'numeric',month:'short',year:'numeric'}).format(date); };
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  function sampleState() {
    const records = [];
    const add = (type,name,house,form,points,day,details='') => records.push({id:uid(),type,name,house,form,points,date:daysAgo(day),details});
    [12,9,8,10].forEach((points,i) => add('merit',houses[i].name,houses[i].name,i+1,points,i+1,'Mata merit contoh'));
    ['Ahmad Danish bin Azman','Nur Aisyah binti Rahman','Muhammad Hakim bin Zulkifli','Siti Hajar binti Ismail','Arjun Kumar a/l Selvam'].forEach((name,i) => add('lewat',name,houses[i%4].name,(i%5)+1,0,0,'Rekod lewat contoh'));
    ['P1-H1','R2-K3','Q3-M2','S1-B4','P2-MPP'].forEach((name,i) => add('kamar',name,houses[i%4].name,(i%5)+1,0,0,'Rekod kamar contoh'));
    add('demerit','Nur Iman binti Zainal',houses[1].name,5,3,2,'Rekod demerit contoh');
    ['Parcel A','Parcel B','Parcel C'].forEach((name,i) => add('parcel',name,'',i+1,0,i+1,'Belum diambil · Contoh'));
    return { year:new Date().getFullYear(), colors:{...defaults}, records, demo:true, archives:[] };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.records)) return {...s,colors:{...defaults,...s.colors},archives:s.archives || []}; } catch (_) {}
    return sampleState();
  }
  let state = load(), category = 'all', chartView = 'house', slideIndex = 0, slidePage = 0, playing = true, timer;
  const localPreview=location.protocol==='file:';
  let sheetVersion='', ready=localPreview, saving=false;
  async function sheets(action,extra={}) {
    const response=await fetch('/.netlify/functions/dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});
    let result; try { result=await response.json(); } catch (_) { throw new Error('Fungsi Netlify tidak tersedia. Semak deploy.'); }
    if (!response.ok || !result.ok) throw new Error(result.error || 'Sambungan gagal.');
    return result;
  }
  async function persist(archive=null) {
    if (!ready || saving) { $('notice').textContent='Sambungan belum tersedia atau simpanan sedang berjalan.'; return false; }
    saving=true;
    try {
      if (localPreview) localStorage.setItem(KEY,JSON.stringify(state));
      else {
        const snapshot={...state}; delete snapshot.archives;
        const result=await sheets('save',{state:snapshot,version:sheetVersion,archive});
        sheetVersion=result.version;
      }
      $('sync-status').textContent=localPreview?'Pratonton disimpan pada pelayar ini.':'Disimpan ke Google Sheets.';
      return true;
    } catch (error) { $('notice').textContent=error.message || 'Rekod tidak dapat disimpan.'; $('sync-status').textContent=$('notice').textContent; return false; }
    finally { saving=false; }
  }
  function recordMeritTotals() { return houses.map(h => state.records.filter(r => r.type === 'merit' && r.house === h.name).reduce((n,r) => n + (Number(r.points)||0),0)); }
  function meritTotals() { return houses.map((h,i) => Number.isFinite(state.houseMerits?.[h.name]) ? state.houseMerits[h.name] : recordMeritTotals()[i]); }
  function renderCards() {
    const totals = meritTotals();
    $('merit-source').textContent=state.houseMerits ? 'Jumlah merit rumah telah ditetapkan secara manual.' : 'Jumlah merit mengikut rumah sukan berdasarkan rekod.';
    $('house-cards').innerHTML = houses.map((h,i) => `<article class="house-card" style="--house:${h.color}"><div class="house-name"><span class="dot" style="--dot:${h.color}"></span>${h.name}</div><strong class="house-value">${totals[i]}</strong><span class="card-caption">JUMLAH MATA MERIT</span></article>`).join('');
  }
  $('merit-open').onclick=()=>{
    const totals=meritTotals();
    $('merit-inputs').innerHTML=houses.map((h,i)=>`<label class="merit-input"><span class="eyebrow"><span class="dot" style="--dot:${h.color}"></span> ${h.name}</span><input type="number" min="0" max="999999999" step="1" required data-house="${h.name}" value="${totals[i]}"></label>`).join('');
    $('merit-status').textContent=''; $('merit-dialog').showModal();
  };
  $('merit-close').onclick=()=>$('merit-dialog').close();
  $('merit-form').onsubmit=async e=>{
    e.preventDefault(); const previous=state.houseMerits;
    state.houseMerits=Object.fromEntries([...document.querySelectorAll('#merit-inputs input')].map(i=>[i.dataset.house,Number(i.value)]));
    if (!await persist()) { state.houseMerits=previous; $('merit-status').textContent='Mata merit tidak dapat disimpan. Semak sambungan.'; return; }
    renderCards(); renderChart(); $('merit-dialog').close();
  };
  $('merit-from-records').onclick=async()=>{
    const previous=state.houseMerits; state.houseMerits=null;
    if (!await persist()) { state.houseMerits=previous; $('merit-status').textContent='Mata merit tidak dapat disimpan. Semak sambungan.'; return; }
    renderCards(); renderChart(); $('merit-dialog').close();
  };
  function renderTabs() {
    $('category-tabs').innerHTML = categories.map(([id,label]) => `<button type="button" data-category="${id}" class="${id === category ? 'selected' : ''}" aria-pressed="${id === category}">${label}</button>`).join('');
  }
  function renderRecords() {
    const start = $('date-start').value, end = $('date-end').value;
    const submitted = r => r.submittedAt || r.createdAt || r.date;
    const timestamp = r => Date.parse(submitted(r)) || 0;
    const rows = state.records.filter(r => r.type !== 'parcel' && (category === 'all' || r.type === category) && (!start || r.date >= start) && (!end || r.date <= end)).sort((a,b) => Number(!!a.demeritApplied)-Number(!!b.demeritApplied) || timestamp(b)-timestamp(a));
    $('record-heading').textContent = `${labels[category]} REKOD · NAMA PELAJAR / KAMAR`;
    if (start && end && start > end) { $('record-list').innerHTML = '<p class="empty">Tarikh mula mesti sebelum atau sama dengan tarikh akhir.</p>'; return; }
    $('record-list').innerHTML = rows.length ? rows.map(r => {
      const date=String(submitted(r)).slice(0,10);
      return `<div class="record-row ${r.demeritApplied?'processed':''}"><details class="record-item"><summary>${escapeHtml(r.name)}<small class="submission-date">TARIKH DIHANTAR · ${escapeHtml(displayDate(date))}</small></summary><p>${escapeHtml(labels[r.type])} · ${escapeHtml(displayDate(r.date))}${r.house ? ' · '+escapeHtml(r.house) : ''}${r.form ? ' · Tingkatan '+r.form : ''}${r.type === 'merit' || r.type === 'demerit' ? ' · '+r.points+' mata' : ''}</p>${r.details ? `<p>${escapeHtml(r.details)}</p>` : ''}</details><label class="demerit-check"><input type="checkbox" data-record-id="${escapeHtml(r.id)}" ${r.demeritApplied?'checked':''} aria-label="Demerit untuk ${escapeHtml(r.name)}"><span>DEMERIT</span></label></div>`;
    }).join('') : '<p class="empty">Tiada rekod yang sepadan.</p>';
  }
  $('record-list').addEventListener('change',async e=>{
    const input=e.target.closest('[data-record-id]'); if (!input) return;
    const record=state.records.find(r=>r.id===input.dataset.recordId); if (!record) return;
    const previous=record.demeritApplied; record.demeritApplied=input.checked;
    if (!await persist()) { record.demeritApplied=previous; input.checked=!!previous; return; }
    renderRecords();
  });
  function renderChart() {
    const records = state.records.filter(r => r.type !== 'parcel');
    const groups = chartView === 'house' ? houses : [1,2,3,4,5].map(n => ({name:`Tingkatan ${n}`,color:state.colors[n]}));
    const counts = chartView === 'house' ? meritTotals() : groups.map((g,i) => records.filter(r => Number(r.form) === i+1).length);
    const total = counts.reduce((a,b) => a+b,0); let angle = 0;
    const stops = groups.map((g,i) => { const from = angle; angle += total ? counts[i]/total*360 : 0; return `${g.color} ${from}deg ${angle}deg`; });
    $('pie').style.background = total ? `conic-gradient(${stops.join(',')})` : '#593625';
    $('pie').setAttribute('aria-label', groups.map((g,i) => `${g.name}: ${counts[i]}`).join(', '));
    $('legend').innerHTML = groups.map((g,i) => `<div class="legend-row"><span class="dot" style="--dot:${g.color}"></span><span>${escapeHtml(g.name.toUpperCase())}</span><b>${counts[i]}</b></div>`).join('') + `<div class="legend-row legend-total">${chartView==='house'?'Jumlah mata merit':'Jumlah rekod'} <b>${total}</b></div>`;
    $('pie').setAttribute('aria-label', groups.map((g,i)=>`${g.name}: ${counts[i]}`).join(', '));
    $('chart-note').textContent = `${state.demo ? 'Data contoh. ' : ''}${chartView==='house'?'Jumlah mata merit setiap rumah.':'Bilangan rekod setiap tingkatan, tidak termasuk parcel.'}`;
    document.querySelectorAll('#chart-switch button').forEach(b => { b.classList.toggle('selected',b.dataset.view === chartView); b.setAttribute('aria-pressed',String(b.dataset.view === chartView)); });
  }
  function render() {
    $('mode-label').textContent = state.demo ? '· DATA CONTOH' : localPreview ? '· DATA PERANTI INI' : '· DATA GOOGLE SHEETS';
    renderCards(); renderTabs(); renderRecords(); renderChart();
  }

  $('category-tabs').addEventListener('click', e => { const b=e.target.closest('[data-category]'); if (!b) return; category=b.dataset.category; renderTabs(); renderRecords(); });
  ['date-start','date-end'].forEach(id => $(id).addEventListener('change',renderRecords));
  $('clear-dates').onclick = () => { $('date-start').value=''; $('date-end').value=''; renderRecords(); };
  $('chart-switch').addEventListener('click', e => { const b=e.target.closest('[data-view]'); if (b) { chartView=b.dataset.view; renderChart(); } });

  function download(name, value) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function normalizeRecord(r) {
    if (!r || !['lewat','kamar','demerit','merit','parcel'].includes(r.type) || typeof r.name !== 'string' || !r.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) return null;
    const date = new Date(r.date+'T00:00:00Z'); if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== r.date) return null;
    const house = String(r.house || '').trim().toUpperCase();
    return {id:String(r.id || uid()),type:r.type,name:r.name.trim().slice(0,160),house:houses.some(h=>h.name===house)?house:'',form:[1,2,3,4,5].includes(Number(r.form))?Number(r.form):null,points:Number.isFinite(Number(r.points))?Math.max(0,Number(r.points)):0,date:r.date,submittedAt:String(r.submittedAt || r.createdAt || r.date).slice(0,40),demeritApplied:r.demeritApplied===true,deliveredAt:String(r.deliveredAt || r.sentAt || '').slice(0,40),recordedAt:String(r.recordedAt || '').slice(0,40),claimed:r.claimed===true || r.received===true,claimedAt:String(r.claimedAt || r.collectedAt || r.receivedAt || '').slice(0,40),status:String(r.status || '').slice(0,40),details:String(r.details || '').slice(0,1500)};
  }
  $('import-open').onclick = () => $('import-file').click();
  $('import-file').onchange = async e => {
    const file=e.target.files[0]; if (!file) return;
    try {
      const input=JSON.parse(await file.text()); const list=Array.isArray(input)?input:input.records;
      if (!Array.isArray(list)) throw new Error('Fail mesti mengandungi senarai rekod.');
      const valid=list.map(normalizeRecord).filter(Boolean); if (!valid.length) throw new Error('Tiada rekod sah ditemui.');
      const before={...state}; const previous=state.demo?[]:state.records; const byId=new Map(previous.map(r=>[r.id,r])); valid.forEach(r=>byId.set(r.id,r));
      state.records=[...byId.values()]; state.demo=false;
      if (input.houseMerits && typeof input.houseMerits==='object') {
        const imported={}; houses.forEach(h=>{const n=input.houseMerits[h.name]; if (Number.isFinite(n)&&n>=0) imported[h.name]=n;});
        if (Object.keys(imported).length) state.houseMerits=imported;
      }
      if (!await persist()) { state=before; return; } render();
      $('notice').textContent=`${valid.length} rekod dibaca. ${list.length-valid.length} rekod tidak sah dilangkau.`;
    } catch (error) { $('notice').textContent=`Import gagal. ${error.message}`; }
    e.target.value='';
  };

  function renderColors(colors) {
    $('color-controls').innerHTML = [5,4,3,2,1].map(n=>`<label class="color-row">TINGKATAN ${n}<input type="color" data-form="${n}" value="${colors[n]}" aria-label="Warna Tingkatan ${n}"></label>`).join('');
  }
  $('settings-open').onclick = () => { renderColors(state.colors); $('new-year').value=state.year+1; $('settings-status').textContent=''; $('settings').showModal(); };
  $('settings-close').onclick = () => $('settings').close();
  $('default-colors').onclick = () => { renderColors(defaults); $('settings-status').textContent='Warna asal dipilih. Tekan Simpan Warna untuk menyimpan.'; };
  $('save-colors').onclick = async () => { const previous={...state.colors}; document.querySelectorAll('#color-controls input').forEach(i=>state.colors[i.dataset.form]=i.value); if (!await persist()) {state.colors=previous; $('settings-status').textContent='Warna tidak dapat disimpan.'; return;} renderChart(); $('settings-status').textContent='Warna disimpan.'; };
  $('reset-data').onclick = async () => {
    const year=Number($('new-year').value); if (!Number.isInteger(year)||year<2000||year>2100) { $('settings-status').textContent='Masukkan tahun antara 2000 dan 2100.'; return; }
    if (!confirm('Arkibkan semua rekod semasa dan kosongkan senarai?')) return;
    const archive={year:state.year,archivedAt:new Date().toISOString(),records:[...state.records],colors:{...state.colors},houseMerits:state.houseMerits || null};
    state.archives.push(archive); state.records=[]; state.houseMerits=null; state.year=year; state.demo=false;
    if (!await persist(archive)) { state.records=archive.records; state.houseMerits=archive.houseMerits; state.year=archive.year; state.archives.pop(); return; }
    download(`Arkib-Merit-Demerit-${archive.year}.json`,archive); render(); $('settings-status').textContent='Rekod diarkibkan dan senarai dikosongkan.';
  };
  const backup=document.createElement('button'); backup.className='button outline small'; backup.textContent='MUAT TURUN SALINAN DATA'; backup.onclick=()=>download(`Rekod-Merit-Demerit-${state.year}.json`,{year:state.year,records:state.records,colors:state.colors,houseMerits:state.houseMerits || null});
  $('settings-status').before(backup);

  const slideNames=['Ranking rumah','Lewat','Kamar','Parcel'];
  const slideTypes=['','lewat','kamar','parcel'];
  function recordedDay(r) {
    const value=r.recordedAt || r.date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return value;
    const parsed=new Date(value); return Number.isNaN(parsed.getTime()) ? r.date : dateString(parsed);
  }
  function unclaimed(r) {
    const status=String(r.status || r.details || '').trim().toUpperCase();
    return !r.claimed && !r.claimedAt && !/^(CLAIMED|COLLECTED|RECEIVED)$|(?:SUDAH|TELAH)\s+DIAMBIL/.test(status);
  }
  function slideItems() {
    if (!slideIndex) return [];
    const today=dateString(new Date());
    return state.records.filter(r=>r.type===slideTypes[slideIndex] && (slideIndex===3 ? unclaimed(r) : recordedDay(r)===today)).sort((a,b)=>b.date.localeCompare(a.date));
  }
  function slideCapacity() {
    const columns=innerWidth<=540 ? 1 : 2;
    const cardHeight=innerWidth<=540 ? 94 : Math.max(112,Math.min(160,innerWidth*.09));
    const headingSpace=innerWidth<=540 ? 200 : Math.min(340,Math.max(235,innerHeight*.32));
    const rows=Math.max(1,Math.floor((innerHeight-headingSpace)/(cardHeight+10)));
    return Math.max(columns,Math.min(8,rows*columns));
  }
  function pageCount() { return slideIndex ? Math.max(1,Math.ceil(slideItems().length/slideCapacity())) : 1; }
  function safeColor(value,fallback) { return /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback; }
  function shadeColor(hex,factor) {
    return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*factor).toString(16).padStart(2,'0')).join('');
  }
  function colorText(hex) {
    const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    return .2126*r+.7152*g+.0722*b<135 ? '#fff0d9' : '#29180f';
  }
  function slideCardStyle(r) {
    let bg='',accent='';
    if (r.type==='kamar') {
      const suffix=String(r.name).trim().toUpperCase().match(/(?:^|[-–])([A-Z]+)\d*$/)?.[1] || '';
      const colors={K:'#edc84e',M:'#e85750',H:'#62b778',B:'#5a9be9',MPP:'#805039',KR:'#805039',PKR:'#805039'};
      bg=colors[suffix] || ''; accent=bg ? shadeColor(bg,.68) : '';
    } else if (['parcel','lewat'].includes(r.type) && [1,2,3,4,5].includes(Number(r.form))) {
      const form=Number(r.form); bg=safeColor(state.colors[form],defaults[form]);
      accent=form===4 || form===5 ? '#d34352' : shadeColor(bg,.65);
    }
    return bg ? ` style="--slide-bg:${bg};--slide-accent:${accent};--slide-text:${colorText(bg)}"` : '';
  }
  let slideTransition;
  function setSlideContent(html) {
    const slide=$('slide');
    if (slideTransition) { slideTransition.onfinish=null; slideTransition.cancel(); }
    const show=()=>{
      slide.innerHTML=html;
      slide.style.animation='none'; void slide.offsetWidth; slide.style.animation='';
    };
    if (slide.childElementCount && slide.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      slideTransition=slide.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-7px)'}],{duration:450,easing:'ease-in-out'});
      slideTransition.onfinish=()=>{ slideTransition.cancel(); slideTransition=null; show(); };
    } else { slideTransition=null; show(); }
  }
  function renderSlide() {
    const title=slideNames[slideIndex]; let content='';
    if (!slideIndex) {
      const ranked=houses.map((h,i)=>({...h,total:meritTotals()[i]})).sort((a,b)=>b.total-a.total);
      content=`<div class="ranking">${ranked.map((h,i)=>`<div class="rank-row house-rank" style="--rank-color:${h.color};--rank-delay:${i*220}ms"><span class="rank">${String(i+1).padStart(2,'0')}</span>${h.name}<strong>${h.total}</strong></div>`).join('')}</div>`;
    } else {
      const size=slideCapacity();
      const items=slideItems().slice(slidePage*size,slidePage*size+size);
      content=items.length?`<div class="slide-grid">${items.map(r=>{
        const delivery=String(r.deliveredAt || r.sentAt || r.date).slice(0,10);
        const caption=r.type==='parcel' ? `TARIKH DIHANTAR · ${displayDate(delivery)}` : displayDate(r.date);
        return `<div class="slide-card"${slideCardStyle(r)}>${escapeHtml(r.name)}<small>${escapeHtml(caption)}${r.form ? ' · Tingkatan '+r.form : ''}</small></div>`;
      }).join('')}</div>`:`<p class="empty">${slideIndex===3?'Tiada parcel belum diambil.':'Tiada rekod hari ini untuk dipaparkan.'}</p>`;
    }
    setSlideContent(`<p class="slide-kicker">${String(slideIndex+1).padStart(2,'0')} / ${escapeHtml(title.toUpperCase())}</p><h2>${title}</h2>${content}${pageCount()>1?`<p class="slide-pages">Halaman ${slidePage+1} / ${pageCount()}</p>`:''}`);
    $('slide-count').textContent=`${String(slideIndex+1).padStart(2,'0')} / 04`;
    $('auto-status').textContent=playing?'● AUTO AKTIF':'● AUTO DIJEDA'; $('pause').textContent=playing?'Ⅱ JEDA':'▶ MAIN';
  }
  function advance(direction) {
    if (direction>0 && slidePage+1<pageCount()) slidePage++;
    else if (direction<0 && slidePage>0) slidePage--;
    else { slideIndex=(slideIndex+direction+4)%4; slidePage=direction<0?pageCount()-1:0; }
    renderSlide(); restartTimer();
  }
  function restartTimer() { clearInterval(timer); if (playing && !$('present').hidden) timer=setInterval(()=>advance(1),15000); }
  $('present-open').onclick=()=>{slideIndex=0;slidePage=0;playing=true;$('present').hidden=false;document.querySelector('header').inert=true;document.querySelector('main').inert=true;document.body.style.overflow='hidden';renderSlide();restartTimer();$('present-close').focus();};
  $('present-close').onclick=()=>{$('present').hidden=true;document.querySelector('header').inert=false;document.querySelector('main').inert=false;document.body.style.overflow='';clearInterval(timer);$('present-open').focus();};
  $('pause').onclick=()=>{playing=!playing;renderSlide();restartTimer();};
  $('prev').onclick=()=>advance(-1); $('next').onclick=()=>advance(1);
  window.addEventListener('resize',()=>{ if (!$('present').hidden) { slidePage=Math.min(slidePage,pageCount()-1); renderSlide(); restartTimer(); } });
  document.addEventListener('keydown',e=>{if($('present').hidden)return;if(e.key==='Escape')$('present-close').click();if(e.key==='ArrowRight')advance(1);if(e.key==='ArrowLeft')advance(-1);});
  async function initialize() {
    if (localPreview) { $('sync-status').textContent='Pratonton setempat. Google Sheets tersedia selepas deploy ke Netlify.'; render(); return; }
    document.querySelector('main').inert=true; document.querySelector('header').inert=true;
    $('sync-status').textContent='Menyambung ke Google Sheets…';
    try {
      const result=await sheets('load'); sheetVersion=result.version || '';
      state=result.state ? {...result.state,colors:{...defaults,...result.state.colors},archives:result.state.archives || []} : {year:new Date().getFullYear(),colors:{...defaults},records:[],demo:false,archives:[]};
      ready=true; $('sync-status').textContent='Disambungkan ke Google Sheets.'; render();
    } catch (error) { state={year:new Date().getFullYear(),colors:{...defaults},records:[],demo:false,archives:[]}; $('sync-status').textContent='Google Sheets belum disambungkan. '+error.message; render(); }
    finally { document.querySelector('main').inert=false; document.querySelector('header').inert=false; }
  }
  initialize();
})();
