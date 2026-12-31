const DATA_URL = './filings.json';
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILINGS = 10000;
let filings = [];
let chartPoints = [];
const $ = (id) => document.getElementById(id);

function parseDate(value) {
  if (!value) return null;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    const [d,m,y] = value.split('/');
    const date = new Date(`${y}-${m}-${d}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
function formatDate(value) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—';
}
function toLakh(value, unit) {
  const factors = {rupees:1/100000, lakhs:1, crores:100};
  const amount=Number(value);
  return Number.isFinite(amount) && factors[unit] ? amount*factors[unit] : null;
}
function normalizeDate(value) {
  const d = parseDate(value);
  return d ? d.toISOString().slice(0,10) : value;
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function validateDataset(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('The JSON must contain a top-level object.');
  if (!Array.isArray(json.filings)) throw new Error('Missing required "filings" array.');
  if (json.filings.length === 0) throw new Error('The filing list is empty. Add at least one filing record.');
  if (json.filings.length > MAX_FILINGS) throw new Error(`This file contains more than ${MAX_FILINGS.toLocaleString('en-IN')} records. Please split it into smaller datasets.`);
  const invalid = json.filings.findIndex(f => !f || typeof f !== 'object' || Array.isArray(f) || !f.id || !f.form);
  if (invalid !== -1) throw new Error(`Filing record ${invalid+1} is missing a valid ID or form type.`);
  return json.filings;
}
function selectAccounts() {
  const accounts = filings.filter(f => f.form === 'Accounts' && f.financial_year);
  const years = [...new Set(accounts.map(f => f.financial_year))];
  const selected = [];
  years.sort((a,b)=>Number(a.slice(0,2))-Number(b.slice(0,2)));
  years.forEach(year => {
    const group = accounts.filter(f=>f.financial_year===year);
    const revised = group.filter(f => /revised/i.test(f.note || ''));
    const chosen = revised.length ? revised[revised.length-1] : group[group.length-1];
    selected.push({
      year, revenue:toLakh(chosen.revenue,chosen.unit), profit:toLakh(chosen.profit,chosen.unit),
      source:chosen.id, revised:revised.length>0
    });
  });
  const allYears = ['2016-17','2017-18','2018-19','2019-20','2020-21','2021-22','2022-23','2023-24','2024-25'];
  return allYears.map(year=>selected.find(x=>x.year===year) || {year,revenue:null,profit:null,source:null});
}
function drawChart() {
  const canvas = $('financialChart');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320,rect.width), height = Math.max(180,rect.height);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width*ratio; canvas.height = height*ratio;
  const ctx = canvas.getContext('2d'); ctx.scale(ratio,ratio);
  const pad = {top:18,right:14,bottom:35,left:44};
  const plotW=width-pad.left-pad.right, plotH=height-pad.top-pad.bottom;
  const vals=chartPoints.filter(p=>Number.isFinite(p.revenue)).map(p=>p.revenue);
  const max=Math.max(1200,...vals)*1.08;
  const x=i=>pad.left+(plotW/(Math.max(1,chartPoints.length-1)))*i;
  const y=v=>pad.top+plotH-(v/max)*plotH;
  ctx.clearRect(0,0,width,height);
  ctx.font='10px DM Sans'; ctx.textAlign='right'; ctx.fillStyle='#93a0a8'; ctx.strokeStyle='#edf1f3'; ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const value=max*i/4, yy=y(value);
    ctx.beginPath();ctx.moveTo(pad.left,yy);ctx.lineTo(width-pad.right,yy);ctx.stroke();
    ctx.fillText(value>=1000?(value/1000).toFixed(1)+'k':Math.round(value),pad.left-9,yy+3);
  }
  const valid=chartPoints.filter(p=>Number.isFinite(p.revenue));
  ctx.beginPath();let first=true;
  valid.forEach(p=>{const i=chartPoints.indexOf(p);if(first){ctx.moveTo(x(i),y(p.revenue));first=false;}else ctx.lineTo(x(i),y(p.revenue));});
  if(valid.length){const lastIndex=chartPoints.indexOf(valid[valid.length-1]);ctx.lineTo(x(lastIndex),pad.top+plotH);ctx.lineTo(x(chartPoints.indexOf(valid[0])),pad.top+plotH);ctx.closePath();
    const gradient=ctx.createLinearGradient(0,pad.top,0,pad.top+plotH);gradient.addColorStop(0,'rgba(36,143,132,.19)');gradient.addColorStop(1,'rgba(36,143,132,0)');ctx.fillStyle=gradient;ctx.fill();}
  ctx.beginPath();first=true;
  valid.forEach(p=>{const i=chartPoints.indexOf(p);if(first){ctx.moveTo(x(i),y(p.revenue));first=false;}else ctx.lineTo(x(i),y(p.revenue));});
  ctx.strokeStyle='#238b81';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();
  chartPoints.forEach((p,i)=>{
    const xx=x(i);
    if(!Number.isFinite(p.revenue)){
      ctx.setLineDash([3,4]);ctx.strokeStyle='#d9a34d';ctx.beginPath();ctx.moveTo(xx,pad.top+8);ctx.lineTo(xx,pad.top+plotH);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#b07d36';ctx.textAlign='center';ctx.fillText('No data',xx,pad.top+20);
    }else{ctx.beginPath();ctx.arc(xx,y(p.revenue),3.8,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#238b81';ctx.lineWidth=2;ctx.stroke();}
    const yr='FY'+p.year.slice(0,2)+'–'+p.year.slice(3);
    ctx.fillStyle='#82909a';ctx.font='9px DM Sans';ctx.textAlign='center';ctx.fillText(yr,xx,height-10);
  });
  canvas.onmousemove=(event)=>{
    const r=canvas.getBoundingClientRect(), mx=event.clientX-r.left;
    const index=Math.max(0,Math.min(chartPoints.length-1,Math.round((mx-pad.left)/(plotW/(Math.max(1,chartPoints.length-1))))));
    const p=chartPoints[index], tip=$('chartTooltip');
    tip.innerHTML=`<strong>FY ${escapeHTML(p.year)}</strong><br>${Number.isFinite(p.revenue)?`Revenue: ₹${p.revenue.toFixed(2)} lakh`:'Revenue: No filing'}<br>${Number.isFinite(p.profit)?`Profit: ₹${p.profit.toFixed(2)} lakh`:'Profit: No filing'}`;
    tip.style.display='block';tip.style.left=Math.min(width-155,Math.max(4,x(index)-55))+'px';tip.style.top='8px';
  };
  canvas.onmouseleave=()=>{$('chartTooltip').style.display='none';};
}
function detailFor(f) {
  if(f.form==='Accounts') return `${f.unit||'unit not stated'}: revenue ${f.revenue ?? '—'}; profit ${f.profit ?? '—'}${f.note?' · '+f.note:''}`;
  if(f.form==='Annual return') return `${f.shareholders ?? '—'} shareholders`;
  if(f.form==='Incorporation') return `Initial capital ₹${Number(f.capital_inr||0).toLocaleString('en-IN')}`;
  if(f.form==='Share allotment') return `${Number(f.shares||0).toLocaleString('en-IN')} shares · ₹${((f.raised_inr||0)/100000).toFixed(0)} lakh raised`;
  if(f.form.startsWith('Loan')) return `${f.lender||'Lender not stated'} · ₹${((f.amount_inr||0)/100000).toFixed(0)} lakh`;
  if(f.form.startsWith('Director')) return f.name||'Name not stated';
  return '—';
}
function renderFilings() {
  const query=$('filingSearch').value.trim().toLowerCase(), type=$('formFilter').value;
  const rows=filings.filter(f=>(!type||f.form===type)&&(!query||[f.id,f.form,f.financial_year,detailFor(f),f.filed].join(' ').toLowerCase().includes(query)));
  $('visibleCount').textContent=rows.length;
  $('tableStatus').textContent=rows.length===filings.length?'Showing all records':`Showing ${rows.length.toLocaleString('en-IN')} of ${filings.length.toLocaleString('en-IN')} source records`;
  $('filingRows').innerHTML=rows.length?rows.map(f=>`<tr><td>${escapeHTML(f.id)}</td><td><span class="type-pill">${escapeHTML(f.form)}</span></td><td>${escapeHTML(f.financial_year||'—')}</td><td>${formatDate(f.filed)}</td><td class="record-detail">${escapeHTML(detailFor(f))}</td><td><a class="record-link" href="#" data-record="${escapeHTML(f.id)}">Details ↗</a></td></tr>`).join(''):`<tr><td colspan="6" class="empty-state">No filings match this search. Try another filing ID, year or form type.</td></tr>`;
}
function exportOverview() {
  const text=[
    'FILESURE — COMPANY INTELLIGENCE',
    'Tarangini Packaging Private Limited (illustrative company; fictional figures)',
    'Latest period: FY2024–25',
    'Revenue: ₹11.246 crore | Profit: ₹1.023 crore | Margin: 9.1%',
    '',
    'Priority observations:',
    '1. FY2023–24 revenue is ₹8.91 lakh, compared with ₹638 lakh in FY2022–23 (approximately 98.6% lower); verify source and unit.',
    '2. No accounts filing is present for FY2020–21.',
    '3. S1081 appears twice with equivalent dates and financial values; both source rows retained.',
    '4. Loan repayment filing date precedes loan registration filing date; filing dates alone do not establish chronology.',
    '',
    'Source: supplied illustrative filings dataset. This is not a credit, legal or investment opinion.'
  ].join('\n');
  const blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='filesure-company-overview.txt';a.click();URL.revokeObjectURL(url);showToast('Overview exported.');
}
function showToast(message){const t=$('toast');t.textContent=message;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400);}
function applyDataset(json, label='uploaded dataset') {
  const next=validateDataset(json);
  filings=next;
  chartPoints=selectAccounts();
  renderFilings();drawChart();
  $('filingCount').textContent=filings.length.toLocaleString('en-IN');
  $('datasetStatus').textContent=`Loaded ${filings.length.toLocaleString('en-IN')} records · ${label}`;
  showToast(`Loaded ${filings.length.toLocaleString('en-IN')} filing records.`);
}
async function loadDefault() {
  try{
    const response=await fetch(DATA_URL);
    if(!response.ok) throw new Error(`Could not load filings.json (${response.status}).`);
    const json=await response.json();
    applyDataset(json,'supplied illustrative dataset');
  }catch(error){
    $('datasetStatus').textContent='Dataset not loaded';
    $('filingRows').innerHTML=`<tr><td colspan="6" class="loading-cell error-cell">${escapeHTML(error.message)} Open this folder through a local web server, such as VS Code Live Server. You can also use “Load JSON” to select a dataset.</td></tr>`;
    showToast('Unable to load source records.');
  }
}
function setupUpload(){
  $('datasetUpload').addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      if(file.size===0)throw new Error('The selected file is empty. Choose a JSON file containing filing records.');
      if(file.size>MAX_FILE_BYTES)throw new Error('This file is larger than 5 MB. Please select a smaller JSON file.');
      const text=await file.text();
      let json;try{json=JSON.parse(text);}catch{throw new Error('This file is not valid JSON. Check commas, quotes and brackets, then try again.');}
      applyDataset(json,file.name);
    }catch(error){showToast(error.message);$('datasetStatus').textContent=`Upload not applied · ${error.message}`;}
    event.target.value='';
  });
}
function init(){
  $('filingSearch').addEventListener('input',renderFilings);
  $('formFilter').addEventListener('change',renderFilings);
  $('downloadReport').addEventListener('click',exportOverview);
  setupUpload();
  document.querySelectorAll('[data-filter]').forEach(link=>link.addEventListener('click',()=>{
    $('filingSearch').value=link.dataset.filter;$('formFilter').value='';renderFilings();
  }));
  $('filingRows').addEventListener('click',e=>{
    const link=e.target.closest('[data-record]');if(!link)return;
    e.preventDefault();$('filingSearch').value=link.dataset.record;renderFilings();$('filingSearch').focus();
  });
  loadDefault();
  window.addEventListener('resize',()=>{if(chartPoints.length)drawChart();});
}
document.addEventListener('DOMContentLoaded',init);
