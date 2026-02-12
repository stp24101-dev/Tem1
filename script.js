// -------------------------
// Timezone helper & UI for conversions
// -------------------------

const COMMON_TIMEZONES = [
  {label: 'Thailand (Bangkok)', tz: 'Asia/Bangkok'},
  {label: 'UTC', tz: 'UTC'},
  {label: 'United States (New York)', tz: 'America/New_York'},
  {label: 'United States (Los Angeles)', tz: 'America/Los_Angeles'},
  {label: 'United Kingdom (London)', tz: 'Europe/London'},
  {label: 'France (Paris)', tz: 'Europe/Paris'},
  {label: 'Japan (Tokyo)', tz: 'Asia/Tokyo'},
  {label: 'China (Shanghai)', tz: 'Asia/Shanghai'},
  {label: 'India (Kolkata)', tz: 'Asia/Kolkata'},
  {label: 'Australia (Sydney)', tz: 'Australia/Sydney'}
];

function getUserTimeZone(){
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function formatTimeInTZ(tz){
  const now = new Date();
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    year:'numeric', month:'numeric', day:'numeric', timeZone: tz, timeZoneName: 'short'
  }).format(now);
  const parts = formatted.split(', ');
  const timePart = parts[1] ? parts[1].split(' ')[0] : new Intl.DateTimeFormat([], {hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:tz}).format(now);
  const tzName = formatted.match(/GMT[+-]\d+/);
  return {time: timePart, offset: tzName ? tzName[0] : ''};
}

function updateClock(){
  const tz = getUserTimeZone();
  const {time, offset} = formatTimeInTZ(tz);
  document.getElementById('tz').textContent = tz;
  document.getElementById('time').textContent = time;
  document.getElementById('offset').textContent = offset || '—';
}

document.getElementById('copyBtn').addEventListener('click', async ()=>{
  const tz = document.getElementById('tz').textContent;
  try{
    await navigator.clipboard.writeText(tz);
    alert('คัดลอกไทม์โซน: ' + tz);
  }catch(e){
    alert('ไม่สามารถคัดลอกได้');
  }
});

document.getElementById('refreshBtn').addEventListener('click', ()=>updateClock());

// ------------- Conversion logic -------------

function getPartsFromDateTimeLocal(value){
  // value like '2026-01-05T13:45'
  if(!value) return null;
  const [d,t] = value.split('T');
  const [year, month, day] = d.split('-').map(Number);
  const [hour, minute] = t.split(':').map(Number);
  return {year, month, day, hour, minute, second:0};
}

function getTZOffsetMinutes(epochMs, tz){
  const dtf = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour12:false, year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric'});
  const parts = dtf.formatToParts(new Date(epochMs));
  const p = {};
  parts.forEach(part=>{ if(part.type !== 'literal') p[part.type] = parseInt(part.value,10); });
  const utcFromParts = Date.UTC(p.year, p.month-1, p.day, p.hour, p.minute, p.second);
  return (utcFromParts - epochMs) / 60000;
}

function tzLocalToEpoch(year, month, day, hour, minute, tz){
  // Convert a local wall-clock in timezone `tz` to epoch ms UTC using iteration
  let targetUTC = Date.UTC(year, month-1, day, hour, minute, 0);
  let t = targetUTC;
  for(let i=0;i<6;i++){
    const offsetMin = getTZOffsetMinutes(t, tz);
    const newT = targetUTC - offsetMin*60000;
    if(Math.abs(newT - t) < 1) break;
    t = newT;
  }
  return t;
}

function formatEpochInTZ(epochMs, tz){
  const dtf = new Intl.DateTimeFormat('th-TH', {timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false});
  return dtf.format(new Date(epochMs));
}

// UI state
const targets = new Set();

function populateSelects(){
  const baseSel = document.getElementById('baseTz');
  const targetSel = document.getElementById('targetSelect');
  baseSel.innerHTML = '';
  targetSel.innerHTML = '';
  const detected = getUserTimeZone() || 'Asia/Bangkok';
  COMMON_TIMEZONES.forEach(c=>{
    const o1 = document.createElement('option'); o1.value = c.tz; o1.textContent = c.label + ' — ' + c.tz; baseSel.appendChild(o1);
    const o2 = document.createElement('option'); o2.value = c.tz; o2.textContent = c.label + ' — ' + c.tz; targetSel.appendChild(o2);
  });
  // Insert detected tz at top if not present
  if(!Array.from(COMMON_TIMEZONES).some(c=>c.tz===detected)){
    const opt = document.createElement('option'); opt.value = detected; opt.textContent = detected; opt.selected = true; baseSel.prepend(opt);
  }
  baseSel.value = 'Asia/Bangkok'; // default to Thailand per requirement
}

function setBaseDateTimeNow(){
  const base = document.getElementById('baseTz').value || 'Asia/Bangkok';
  const now = new Date();
  // produce 'YYYY-MM-DDTHH:MM' for the base timezone current wall time
  const parts = new Intl.DateTimeFormat('sv-SE', {timeZone: base, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false}).format(now);
  const [date, time] = parts.split(' ');
  document.getElementById('baseDateTime').value = date + 'T' + time.slice(0,5);
  renderTargets();
}

function addTarget(tz){
  targets.add(tz);
  renderTargets();
}

function removeTarget(tz){
  targets.delete(tz);
  renderTargets();
}

function renderTargets(){
  const list = document.getElementById('targetsList');
  list.innerHTML = '';
  const baseTz = document.getElementById('baseTz').value || 'Asia/Bangkok';
  const dtVal = document.getElementById('baseDateTime').value;
  let epoch = null;
  if(dtVal){
    const p = getPartsFromDateTimeLocal(dtVal);
    epoch = tzLocalToEpoch(p.year,p.month,p.day,p.hour,p.minute, baseTz);
  }else{
    // default to now in base tz
    const nowParts = new Intl.DateTimeFormat('sv-SE', {timeZone: baseTz, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false}).formatToParts(new Date());
    const ds = nowParts.filter(x=>x.type!=='literal');
    // fallback: use setBaseDateTimeNow then recall
    setBaseDateTimeNow();
    return;
  }

  Array.from(targets).forEach(tz=>{
    const li = document.createElement('li'); li.className='tz-item';
    const left = document.createElement('div');
    const name = document.createElement('div'); name.textContent = tz; name.style.fontWeight='600';
    const meta = document.createElement('div'); meta.className='meta'; meta.textContent = formatEpochInTZ(epoch, tz);
    left.appendChild(name); left.appendChild(meta);
    const remove = document.createElement('button'); remove.className='remove-btn'; remove.textContent='ลบ'; remove.addEventListener('click', ()=>removeTarget(tz));
    li.appendChild(left); li.appendChild(remove);
    list.appendChild(li);
  });
}

// Bind events
populateSelects();
document.getElementById('useNowBtn').addEventListener('click', setBaseDateTimeNow);
document.getElementById('addTargetBtn').addEventListener('click', ()=>{
  const tz = document.getElementById('targetSelect').value;
  if(tz) addTarget(tz);
});
document.getElementById('baseDateTime').addEventListener('change', renderTargets);
document.getElementById('baseTz').addEventListener('change', ()=>{
  // when base tz changes, update baseDateTime to match current base tz wall clock but leave value if user entered
  const currentVal = document.getElementById('baseDateTime').value;
  if(!currentVal) setBaseDateTimeNow();
  renderTargets();
});

// Update clock and targets every second for 'live' feeling
setInterval(()=>{
  updateClock();
  renderTargets();
},1000);

// initial
updateClock();
setBaseDateTimeNow();
renderTargets();