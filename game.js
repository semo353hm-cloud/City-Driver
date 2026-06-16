const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statsEl = document.getElementById('stats');
const flashEl = document.getElementById('flash');
const centerMenu = document.getElementById('centerMenu');
const missionsEl = document.getElementById('missions');
const missionListEl = document.getElementById('missionList');
const garageEl = document.getElementById('garage');
const garageStatsEl = document.getElementById('garageStats');

const keys = { up:false, down:false, left:false, right:false, brake:false };
const state = {
  paused:false, missionOpen:false, garageOpen:false, coins:0, fuel:100, time:8,
  weather:'clear', weatherTimer:0, weatherChangeEvery:18, dayTimer:0, dayLength:140,
  score:0, best:0, missionIndex:0, completed:{}, saved:false,
  upgrades:{ engine:0, brake:0, armor:0, fuel:0 }
};

const world = { w:3200, h:3200, roads:[], blocks:[], shops:[] };
const car = { x:1600, y:1600, a:-Math.PI/2, v:0, w:28, h:44, hp:100, baseMax:5.2, baseAcc:0.11, baseTurn:0.045 };
const missions = [
  { id:'pickup1', name:'Deliver to North Depot', x:2550, y:520, reward:120, desc:'Reach the blue depot in the north.' },
  { id:'pickup2', name:'Deliver to South Port', x:470, y:2650, reward:140, desc:'Reach the port at the south edge.' },
  { id:'pickup3', name:'Deliver to East Mall', x:2780, y:2350, reward:160, desc:'Reach the mall district on the east.' },
  { id:'pickup4', name:'Return to Garage', x:1600, y:1600, reward:180, desc:'Return to the city garage.' }
];
world.shops = [
  { x:1600, y:1600, r:80, type:'garage' },
  { x:820, y:720, r:70, type:'repair' },
  { x:2580, y:2480, r:70, type:'repair' }
];

function resize(){ canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); }
addEventListener('resize', resize); resize();

function rand(a,b){ return a + Math.random()*(b-a); }
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function flash(text){ flashEl.textContent = text; flashEl.style.opacity = '1'; clearTimeout(flash._t); flash._t = setTimeout(()=>flashEl.style.opacity='0',1200); }
function togglePause(){ state.paused = !state.paused; centerMenu.classList.toggle('hidden', !state.paused); if(!state.paused){ missionsEl.classList.add('hidden'); garageEl.classList.add('hidden'); state.missionOpen=false; state.garageOpen=false; } }
function openMissions(){ state.missionOpen = true; state.garageOpen = false; missionsEl.classList.remove('hidden'); garageEl.classList.add('hidden'); centerMenu.classList.add('hidden'); state.paused = true; }
function openGarage(){ state.garageOpen = true; state.missionOpen = false; garageEl.classList.remove('hidden'); missionsEl.classList.add('hidden'); centerMenu.classList.add('hidden'); state.paused = true; }
function closePanels(){ missionsEl.classList.add('hidden'); garageEl.classList.add('hidden'); centerMenu.classList.add('hidden'); state.paused = false; state.missionOpen=false; state.garageOpen=false; }

btnPause.onclick = togglePause; btnResume.onclick = togglePause; btnMission.onclick = openMissions; btnMission2.onclick = openMissions; btnGarage.onclick = openGarage; btnGarage2.onclick = openGarage; btnMissionClose.onclick = closePanels; btnGarageClose.onclick = closePanels; btnSave.onclick = saveGame; btnLoad.onclick = loadGame; btnReset.onclick = ()=>{ localStorage.removeItem('cdm-save'); location.reload(); };
upEngine.onclick = ()=>upgrade('engine'); upBrake.onclick = ()=>upgrade('brake'); upArmor.onclick = ()=>upgrade('armor'); upFuel.onclick = ()=>upgrade('fuel');

document.addEventListener('keydown', e=>{
  if(e.key==='ArrowUp'||e.key==='w'||e.key==='W') keys.up = true;
  if(e.key==='ArrowDown'||e.key==='s'||e.key==='S') keys.down = true;
  if(e.key==='ArrowLeft'||e.key==='a'||e.key==='A') keys.left = true;
  if(e.key==='ArrowRight'||e.key==='d'||e.key==='D') keys.right = true;
  if(e.key===' ') keys.brake = true;
  if(e.key==='p'||e.key==='P') togglePause();
  if(e.key==='m'||e.key==='M') openMissions();
  if(e.key==='g'||e.key==='G') openGarage();
});
document.addEventListener('keyup', e=>{
  if(e.key==='ArrowUp'||e.key==='w'||e.key==='W') keys.up = false;
  if(e.key==='ArrowDown'||e.key==='s'||e.key==='S') keys.down = false;
  if(e.key==='ArrowLeft'||e.key==='a'||e.key==='A') keys.left = false;
  if(e.key==='ArrowRight'||e.key==='d'||e.key==='D') keys.right = false;
  if(e.key===' ') keys.brake = false;
});

document.querySelectorAll('#touchControls [data-k]').forEach(b=>{
  const k = b.dataset.k;
  const set = v => keys[k] = v;
  b.addEventListener('pointerdown', ()=>set(true));
  addEventListener('pointerup', ()=>set(false));
  b.addEventListener('pointerleave', ()=>set(false));
});

function currentMission(){ return missions[state.missionIndex] || null; }
function upgradeCost(type){ return { engine:80 + state.upgrades.engine*70, brake:70 + state.upgrades.brake*60, armor:90 + state.upgrades.armor*80, fuel:60 + state.upgrades.fuel*50 }[type]; }
function upgrade(type){ const cost = upgradeCost(type); if(state.coins < cost) return flash('Not enough coins'); state.coins -= cost; state.upgrades[type]++; if(type==='armor') car.hp = Math.min(100, car.hp + 18); if(type==='fuel') state.fuel = Math.min(100, state.fuel + 25); flash(type.toUpperCase() + ' upgraded'); saveGame(); }

function saveGame(){ localStorage.setItem('cdm-save', JSON.stringify({ state, car, completed:state.completed, missionIndex:state.missionIndex })); flash('Saved'); }
function loadGame(){ const raw = localStorage.getItem('cdm-save'); if(!raw) return flash('No save'); const s = JSON.parse(raw); Object.assign(state, s.state); Object.assign(car, s.car); state.completed = s.completed || {}; state.missionIndex = s.missionIndex || 0; flash('Loaded'); }

function updateWeather(dt){
  state.weatherTimer += dt;
  if(state.weatherTimer >= state.weatherChangeEvery){
    state.weatherTimer = 0;
    const r = Math.random();
    state.weather = r < 0.45 ? 'clear' : r < 0.72 ? 'rain' : 'fog';
    state.weatherChangeEvery = rand(15, 30);
    if(state.weather === 'rain'){ flash('Rain started'); }
    else if(state.weather === 'fog'){ flash('Fog rolled in'); }
    else { flash('Clear sky'); }
  }
}

function updateDayNight(dt){ state.dayTimer = (state.dayTimer + dt) % state.dayLength; state.time = 6 + (state.dayTimer / state.dayLength) * 24; }
function lightFactor(){ const t = state.time; if(t < 5 || t > 20) return 0.35; if(t < 7) return 0.35 + (t - 5) / 2 * 0.65; if(t < 18) return 1; if(t < 20) return 1 - (t - 18) / 2 * 0.65; return 0.35; }

function drawRoads(camx, camy){
  ctx.fillStyle = '#17212b'; ctx.fillRect(0,0,innerWidth,innerHeight);
  ctx.save(); ctx.translate(-camx, -camy);
  ctx.fillStyle = '#0f151c'; ctx.fillRect(0,0,world.w,world.h);
  ctx.fillStyle = '#26313d';
  for(let i=0;i<world.w;i+=240){ ctx.fillRect(i,0,80,world.h); }
  for(let j=0;j<world.h;j+=240){ ctx.fillRect(0,j,world.w,80); }
  ctx.fillStyle = '#3a4754';
  for(let i=0;i<world.w;i+=240){ ctx.fillRect(i+30,0,20,world.h); }
  for(let j=0;j<world.h;j+=240){ ctx.fillRect(0,j+30,world.w,20); }
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.setLineDash([18,18]); ctx.lineWidth = 4;
  for(let i=40;i<world.w;i+=240){ ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i,world.h); ctx.stroke(); }
  for(let j=40;j<world.h;j+=240){ ctx.beginPath(); ctx.moveTo(0,j); ctx.lineTo(world.w,j); ctx.stroke(); }
  ctx.setLineDash([]); ctx.restore();
}

function rectsCollide(ax,ay,aw,ah,bx,by,bw,bh){ return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }

function updateCar(dt){
  const maxSpeed = car.baseMax + state.upgrades.engine * 0.55;
  const acc = car.baseAcc + state.upgrades.engine * 0.012;
  const turn = car.baseTurn + state.upgrades.brake * 0.003;
  const brakePower = 0.09 + state.upgrades.brake * 0.01;
  if(keys.up && state.fuel > 0) car.v += acc;
  if(keys.down) car.v -= acc * 0.7;
  if(keys.brake) car.v *= (1 - brakePower);
  car.v *= 0.985;
  car.v = clamp(car.v, -2.5, maxSpeed);
  const steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
  car.a += steer * turn * (0.3 + Math.min(Math.abs(car.v), 4.5) / 5) * Math.sign(car.v || 1);
  car.x += Math.cos(car.a) * car.v * 3;
  car.y += Math.sin(car.a) * car.v * 3;
  car.x = clamp(car.x, 20, world.w - 20);
  car.y = clamp(car.y, 20, world.h - 20);
  state.fuel = Math.max(0, state.fuel - Math.abs(car.v) * 0.0045 * dt * 60 * (1 - state.upgrades.fuel * 0.06));
  if(state.fuel <= 0) car.v *= 0.96;
}

function checkMission(){
  const m = currentMission(); if(!m || state.completed[m.id]) return;
  const d = Math.hypot(car.x - m.x, car.y - m.y);
  if(d < 85){ state.completed[m.id] = true; state.coins += m.reward; state.score += m.reward; flash(m.name + ' complete +'+m.reward); state.missionIndex++; if(state.missionIndex >= missions.length) state.missionIndex = 0; saveGame(); }
}

function checkShops(){
  for(const s of world.shops){
    const d = Math.hypot(car.x - s.x, car.y - s.y);
    if(d < s.r){
      if(s.type === 'repair' && car.hp < 100){ car.hp = 100; state.coins = Math.max(0, state.coins - 20); flash('Repaired'); }
      if(s.type === 'garage'){ state.coins += 2; }
    }
  }
}

function drawWorld(camx, camy){
  drawRoads(camx, camy);
  ctx.save(); ctx.translate(-camx, -camy);
  for(const s of world.shops){ ctx.beginPath(); ctx.fillStyle = s.type === 'garage' ? '#2cd6ff' : '#ff8a2c'; ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill(); }
  const m = currentMission();
  if(m && !state.completed[m.id]){ ctx.strokeStyle = '#3cf'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(m.x, m.y, 60, 0, Math.PI*2); ctx.stroke(); }
  ctx.restore();
}

function drawCar(camx, camy){
  const x = car.x - camx, y = car.y - camy;
  ctx.save(); ctx.translate(x, y); ctx.rotate(car.a + Math.PI/2);
  const dmg = car.hp / 100;
  ctx.fillStyle = dmg > 0.66 ? '#e74848' : dmg > 0.33 ? '#c93d3d' : '#7f2727';
  ctx.fillRect(-14, -22, 28, 44);
  ctx.fillStyle = '#f5f7fb'; ctx.fillRect(-10, -14, 20, 12);
  ctx.fillStyle = '#1a2230'; ctx.fillRect(-14, -22, 5, 44); ctx.fillRect(9, -22, 5, 44);
  if(dmg < 0.6){ ctx.fillStyle = 'rgba(180,180,180,.8)'; ctx.fillRect(-3,-30,6,8); }
  ctx.restore();
}

function drawWeather(){
  if(state.weather === 'rain'){
    ctx.fillStyle = 'rgba(150,190,255,.2)';
    for(let i=0;i<90;i++){
      const x = (i*133 + performance.now()*0.5) % innerWidth;
      const y = (i*211 + performance.now()*1.1) % innerHeight;
      ctx.fillRect(x, y, 2, 12);
    }
  }
  if(state.weather === 'fog'){
    const g = ctx.createLinearGradient(0,0,0,innerHeight);
    g.addColorStop(0, 'rgba(220,230,240,.10)');
    g.addColorStop(1, 'rgba(220,230,240,.28)');
    ctx.fillStyle = g; ctx.fillRect(0,0,innerWidth,innerHeight);
  }
}

function drawHUD(){
  const m = currentMission();
  statsEl.textContent = `Coins: ${state.coins} | Fuel: ${state.fuel.toFixed(0)} | HP: ${car.hp.toFixed(0)} | Weather: ${state.weather} | Time: ${state.time.toFixed(1)} | Mission: ${m ? m.name : 'None'}`;
  garageStatsEl.innerHTML = `Coins: <b>${state.coins}</b><br>Engine: ${state.upgrades.engine}<br>Brakes: ${state.upgrades.brake}<br>Armor: ${state.upgrades.armor}<br>Fuel: ${state.upgrades.fuel}<br><br>Costs:<br>Engine ${upgradeCost('engine')} • Brakes ${upgradeCost('brake')} • Armor ${upgradeCost('armor')} • Fuel ${upgradeCost('fuel')}`;
  missionListEl.innerHTML = missions.map((mm, i)=>`<div class="item ${state.completed[mm.id] ? 'done' : ''}"><b>${i+1}. ${mm.name}</b><br>${mm.desc}<br>Reward: ${mm.reward} coins ${state.completed[mm.id] ? '✓ done' : ''}</div>`).join('');
}

let last = performance.now();
function loop(now){
  const dt = Math.min(32, now - last) / 16.6667; last = now;
  if(!state.paused){ updateWeather(dt); updateDayNight(dt); updateCar(dt); checkMission(); checkShops(); }
  const camx = clamp(car.x - innerWidth/2, 0, world.w - innerWidth); const camy = clamp(car.y - innerHeight/2, 0, world.h - innerHeight);
  drawWorld(camx, camy); drawCar(camx, camy); drawWeather();
  ctx.fillStyle = `rgba(5,10,16,${1-lightFactor()})`; ctx.fillRect(0,0,innerWidth,innerHeight);
  drawHUD();
  requestAnimationFrame(loop);
}
loadGame(); requestAnimationFrame(loop);