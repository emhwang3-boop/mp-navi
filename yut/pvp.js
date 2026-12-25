/* 12-24 윷놀이 사람끼리 — 방 목록·대기실·판 중 행동 주고받기 (허브 /npg/ynr/new·list·ws · 허브 배포 전이라 아직 실제로는 안 붙음)
   구슬 놀이 사람끼리 짜임: 방장 시작 · 빈자리 컴퓨터 · 끊기면 컴퓨터(방장 폰이 대신 둠) · 자리 4개 */
const zodOf=y=>(((y-4)%12)+12)%12;
export function lobby(o){ const {T,ov}=o; const hub=(o.hub||'').replace(/\/$/,''); let box=null;
  if(!o.sess||/^g1\./.test(o.sess)||!hub){ const b=ov('<h2>'+T('title')+'</h2><p style="text-align:center;font-weight:800">'+T('login')+'</p><button class="x" type="button">OK</button>'); b.querySelector('.x').onclick=()=>{ b.remove(); try{ parent.postMessage({clExit:1},'*'); }catch(e){} }; return; }
  const post=(p,b)=>fetch(hub+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.assign({sess:o.sess},b||{}))}).then(r=>r.json());
  function list(){ if(box) box.remove(); box=ov('<h2>'+T('rooms')+'</h2><div class="rl">…</div><button class="b2" type="button" id="nr">'+T('newroom')+'</button><button class="b2 b3" type="button" id="lv">'+T('leave')+'</button>');
    box.querySelector('#nr').onclick=()=>post('/npg/ynr/new').then(j=>{ if(j&&j.ok&&j.room) join(j.room); });
    box.querySelector('#lv').onclick=()=>{ box.remove(); try{ parent.postMessage({clExit:1},'*'); }catch(e){} };
    post('/npg/ynr/list').then(j=>{ const rl=box&&box.querySelector('.rl'); if(!rl) return; const a=(j&&j.rooms)||[]; rl.innerHTML=a.length?a.map(r=>'<div class="rm"><span>#'+r.room+' · '+(r.host||'').split('@')[0]+' · '+r.n+'/4</span>'+(r.st==='wait'?'<button type="button" data-r="'+r.room+'">'+T('join')+'</button>':'')+'</div>').join(''):'<p style="text-align:center">'+T('norooms')+'</p>';
      rl.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>join(b.getAttribute('data-r'))); }).catch(()=>{ const rl=box&&box.querySelector('.rl'); if(rl) rl.textContent='—'; }); }
  let ws=null, st=null, started=false, K=0; const Qa=[]; let waiter=null;
  const api={
    me:-1,
    host:()=>!!st&&st.host===st.me,
    cpuNow:s=>!!(st&&st.seats[s]&&st.seats[s].cpu),
    mine:s=>!!st&&((s===st.me&&!(st.seats[s]&&st.seats[s].cpu))||(api.cpuNow(s)&&st.host===st.me)),
    send:a=>{ try{ ws.send(JSON.stringify({t:'act',k:K,a,nt:a.s})); }catch(e){} K++; },
    wait:(s,typ)=>new Promise(res=>{ const chk=()=>{ const i=Qa.findIndex(x=>x.s===s&&x.a===typ); if(i>=0){ const a=Qa.splice(i,1)[0]; K++; res(a); return true; } if(api.mine(s)){ res(null); return true; } return false; };
      if(chk()) return; const iv=setInterval(()=>{ if(chk()) clearInterval(iv); },200); }),
    end:rk=>{ if(api.host()) try{ ws.send(JSON.stringify({t:'end',rk})); }catch(e){} },
    leave:()=>{ try{ ws.send(JSON.stringify({t:'leave'})); ws.close(); }catch(e){} }
  };
  function waitRoom(m){ if(box) box.remove(); const me=m.me;
    box=ov('<h2>#'+m.room+'</h2><p style="text-align:center;font-size:13px">'+T('waitp')+'</p>'+m.seats.map((x,i)=>'<div class="rm"><b>'+(i+1)+'</b><span>'+(x?((x.nm||'').split('@')[0]+(i===m.host?' · '+T('host'):'')+(i===me?' ('+T('me')+')':'')):'— '+T('cpu'))+'</span></div>').join('')+(m.host===me?'<button class="b2" type="button" id="st">'+T('start')+'</button>':'')+'<button class="b2 b3" type="button" id="lv">'+T('leave')+'</button>');
    const sb=box.querySelector('#st'); if(sb) sb.onclick=()=>{ try{ ws.send(JSON.stringify({t:'start'})); }catch(e){} };
    box.querySelector('#lv').onclick=()=>{ api.leave(); ws=null; list(); }; }
  function launch(m){ if(box){ box.remove(); box=null; } started=true; api.me=m.me;
    // 컴퓨터 자리 띠 = 판 씨앗으로 정함(모든 폰이 같은 값) · 사람 띠와 겹치지 않게
    let r=m.seed%2147483647||7; const rn=()=>{ r=(r*48271)%2147483647; return r/2147483647; };
    const used=new Set(m.seats.filter(x=>x&&!x.cpu&&x.z>=0).map(x=>x.z)); const zs=m.seats.map(x=>{ if(x&&x.z>=0&&!x.cpu) return x.z; let z; do{ z=Math.floor(rn()*12); }while(used.has(z)); used.add(z); return z; });
    o.start({pvp:1,me:m.me,zs,nm:m.seats.map(x=>x&&!x.cpu?String(x.nm||'').split('@')[0]:''),cpu:m.seats.map(x=>x&&x.cpu?1:0),seed:m.seed,api}); }
  function join(room){ if(ws) try{ ws.close(); }catch(e){}
    ws=new WebSocket(hub.replace(/^http/,'ws')+'/npg/ynr/ws?room='+room+'&sess='+encodeURIComponent(o.sess)+'&z='+zodOf(o.year||2000));
    ws.onmessage=ev=>{ let m; try{ m=JSON.parse(ev.data); }catch(e){ return; }
      if(m.t==='err'){ if(m.err==='full'||m.err==='play'){ ws=null; list(); } return; }
      if(m.t==='act'){ Qa.push(m.a); return; }
      if(m.t==='log'){ /* 다시 들어옴: 지난 행동은 판 시작부터 다시 둠 */ (m.log||[]).forEach(a=>Qa.push(a)); return; }
      if(m.t!=='st') return; st=m;
      if(m.ph==='wait'&&!started) waitRoom(m);
      else if(m.ph==='play'&&!started) launch(m); };
    ws.onclose=()=>{ if(started&&st&&st.ph==='play') setTimeout(()=>join(room),1000); }; }
  list(); }
