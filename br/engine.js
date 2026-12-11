/* 브리지 엔진 — 12-11 · 패 나누기·비딩(SAYC 계열 단순판, 규칙 기반)·플레이 규칙·더블 더미 계산·점수 · AI API 안 씀
   카드 c = 무늬*13 + 숫자  (무늬 0♣ 1♦ 2♥ 3♠ · 숫자 0=2 … 8=10 9=J 10=Q 11=K 12=A)
   자리 0=북 1=동 2=남 3=서 (시계 방향) · 남북 = 짝수
   호출: 0~34 = 비드(레벨 = b/5|0 +1, 스트레인 = b%5: 0♣ 1♦ 2♥ 3♠ 4NT) · 35 패스 · 36 더블 · 37 리더블 */
(function (G) {
  var P = 35, X = 36, XX = 37;
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hstr(s) { var h = 2166136261 >>> 0; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function shuffle(a, R) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function deal(R) { var d = []; for (var i = 0; i < 52; i++) d.push(i); shuffle(d, R); var H = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (i = 0; i < 52; i++) { var c = d[i]; H[i % 4][c / 13 | 0] |= 1 << (c % 13); } return H; }
  function cp(H) { return H.map(function (h) { return h.slice(); }); }
  function pc(m) { var n = 0; while (m) { m &= m - 1; n++; } return n; }
  function cnt(h) { return pc(h[0]) + pc(h[1]) + pc(h[2]) + pc(h[3]); }
  function has(h, c) { return (h[c / 13 | 0] >> (c % 13)) & 1; }
  function cards(h) { var o = []; for (var s = 3; s >= 0; s--) for (var r = 12; r >= 0; r--) if ((h[s] >> r) & 1) o.push(s * 13 + r); return o; }
  function hcp(h) { var p = 0; for (var s = 0; s < 4; s++) p += ((h[s] >> 12) & 1) * 4 + ((h[s] >> 11) & 1) * 3 + ((h[s] >> 10) & 1) * 2 + ((h[s] >> 9) & 1); return p; }
  function lens(h) { return [pc(h[0]), pc(h[1]), pc(h[2]), pc(h[3])]; }
  function bal(L) { var d = 0; for (var s = 0; s < 4; s++) { if (L[s] < 2) return false; if (L[s] == 2) d++; } return d <= 1; }
  function hi(m) { return m ? 31 - Math.clz32(m) : -1; }
  function lo(m) { return m ? 31 - Math.clz32(m & -m) : -1; }
  var VUL = [0, 1, 2, 3, 1, 2, 3, 0, 2, 3, 0, 1, 3, 0, 1, 2];   // 보드 번호(1부터)별 취약: 0 없음 1 남북 2 동서 3 모두
  function vulOf(board, seat) { var v = VUL[(board - 1) % 16]; return v == 3 || (v == 1 && seat % 2 == 0) || (v == 2 && seat % 2 == 1); }

  /* ── 점수 (듀플리케이트 표준) ── */
  function score(level, strain, dbl, vul, tricks) {
    var need = level + 6;
    if (tricks >= need) {
      var per = strain <= 1 ? 20 : 30, base = per * level + (strain == 4 ? 10 : 0), m = dbl == 2 ? 4 : dbl == 1 ? 2 : 1, cs = base * m, sc = cs;
      sc += cs >= 100 ? (vul ? 500 : 300) : 50;
      if (level == 6) sc += vul ? 750 : 500; if (level == 7) sc += vul ? 1500 : 1000;
      if (dbl) sc += dbl == 2 ? 100 : 50;
      var ot = tricks - need; sc += ot * (dbl ? (vul ? 200 : 100) * dbl : per);
      return sc;
    }
    var u = need - tricks;
    if (!dbl) return -u * (vul ? 100 : 50);
    var s2 = 0; for (var i = 1; i <= u; i++) s2 += vul ? (i == 1 ? 200 : 300) : (i == 1 ? 100 : i <= 3 ? 200 : 300);
    return -s2 * (dbl == 2 ? 2 : 1);
  }

  /* ── 트릭 승자 ── */
  function trickWin(tr, trump) { var w = 0, ls = tr[0].c / 13 | 0; for (var i = 1; i < tr.length; i++) { var a = tr[w].c, b = tr[i].c, as = a / 13 | 0, bs = b / 13 | 0; if (bs == as) { if (b > a) w = i; } else if (bs == trump && trump < 4) w = i; } return tr[w].p; }

  /* ── 더블 더미 (알파-베타 + 끝부분 표) ── 남북이 가져갈 트릭 수 · 노드 한도 넘으면 null */
  function DD(H, trump, turn, trick, lim) {
    H = cp(H); var TT = new Map(), nodes = 0, LIM = lim || 2e6, stop = false;
    var T = trick.map(function (x) { return { p: x.p, c: x.c }; });
    function key(p) { return H[0].join(",") + "|" + H[1].join(",") + "|" + H[2].join(",") + "|" + H[3].join(",") + "|" + p; }
    function moves(p) {
      var h = H[p], ls = T.length ? T[0].c / 13 | 0 : -1, ss = ls >= 0 && h[ls] ? [ls] : [0, 1, 2, 3], out = [];
      for (var k = 0; k < ss.length; k++) {
        var s = ss[k], m = h[s]; if (!m) continue; var R = H[0][s] | H[1][s] | H[2][s] | H[3][s];
        for (var j = 0; j < T.length; j++) if ((T[j].c / 13 | 0) == s) R |= 1 << (T[j].c % 13);
        var prev = false; for (var r = 12; r >= 0; r--) { if (!((R >> r) & 1)) continue; if ((m >> r) & 1) { if (!prev) out.push(s * 13 + r); prev = true; } else prev = false; }
      }
      if (T.length) {   // 순서: 이길 수 있으면 가장 싼 승리 카드부터, 아니면 낮은 카드부터
        var cur = T.slice(); out.sort(function (a, b) { var wa = winsWith(cur, a, p), wb = winsWith(cur, b, p); if (wa != wb) return wb - wa; return wa ? a % 13 - b % 13 : a % 13 - b % 13; });
      }
      return out;
    }
    function winsWith(cur, c, p) { var t = cur.concat([{ p: p, c: c }]); return trickWin(t, trump) % 2 == p % 2 ? 1 : 0; }
    function rec(p, alpha, beta) {
      if (stop) return 0;
      if (++nodes > LIM) { stop = true; return 0; }
      var k = null, a0 = alpha, b0 = beta;
      if (!T.length) {
        var left = cnt(H[p]); if (!left) return 0;
        k = key(p); var e = TT.get(k);
        if (e) { if (e[0] == e[1]) return e[0]; if (e[0] >= beta) return e[0]; if (e[1] <= alpha) return e[1]; if (e[0] > alpha) alpha = e[0]; if (e[1] < beta) beta = e[1]; }
        if (alpha >= left) return left; if (beta <= 0) return 0;
      }
      var ms = moves(p), ns = p % 2 == 0, best = ns ? -1 : 99;
      for (var i = 0; i < ms.length; i++) {
        var c = ms[i], s = c / 13 | 0; H[p][s] &= ~(1 << (c % 13)); T.push({ p: p, c: c }); var v;
        if (T.length == 4) { var w = trickWin(T, trump), add = w % 2 == 0 ? 1 : 0, sv = T; T = []; v = add + rec(w, alpha - add, beta - add); T = sv; }
        else v = rec((p + 1) % 4, alpha, beta);
        T.pop(); H[p][s] |= 1 << (c % 13);
        if (ns) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
        if (alpha >= beta) break;
      }
      if (k && !stop) { var e2 = TT.get(k) || [0, 99]; if (best <= a0) e2 = [e2[0], Math.min(e2[1], best)]; else if (best >= b0) e2 = [Math.max(e2[0], best), e2[1]]; else e2 = [best, best]; TT.set(k, e2); }
      return best;
    }
    var api = {
      val: function () { stop = false; nodes = 0; var v = rec(turn, -1, 99); return stop ? null : v; },
      each: function () {   // 지금 둘 수 있는 카드마다 남북 트릭 수 (같은 값 카드는 묶음 대표만)
        var p = turn, ms = moves(p), o = []; stop = false; nodes = 0;
        for (var i = 0; i < ms.length; i++) {
          var c = ms[i], s = c / 13 | 0; H[p][s] &= ~(1 << (c % 13)); T.push({ p: p, c: c }); var v;
          if (T.length == 4) { var w = trickWin(T, trump), add = w % 2 == 0 ? 1 : 0, sv = T; T = []; v = add + rec(w, -1, 99); T = sv; } else v = rec((p + 1) % 4, -1, 99);
          T.pop(); H[p][s] |= 1 << (c % 13); if (stop) return null; o.push({ c: c, v: v });
        }
        return o;
      }
    };
    return api;
  }
  /* ── 「빈 카드」 더블 더미 — 스퀴즈·엔드플레이 판별용 (12-11b)
     수비 두 사람에게 아무 힘 없는 빈 카드(52)를 한 장씩 더 줌 · 빈 카드는 트릭을 못 이김
     kind "d" = 빈 카드는 버릴 때만(따를 무늬가 없을 때) → 수비가 「한가한 카드」를 하나 갖는 셈. 이때 목표를 못 이루면 = 스퀴즈가 꼭 필요
     kind "l" = 빈 카드는 이끌 때만(탈출 리드) → 수비가 리드를 떠넘길 수 있는 셈. 이때 목표를 못 이루면 = 엔드플레이(스로인)가 꼭 필요
     빈 카드는 수비(동·서)만 가짐 — 남북은 카드가 먼저 떨어지면 그 트릭은 「쉼」(53) */
  function DDB(H0, trump, turn, kind, lim) {
    var H = cp(H0), B = [0, 1, 0, 1], T = [], TT = new Map(), nodes = 0, LIM = lim || 3e6, stop = false;
    function real(p) { return cnt(H[p]); }
    function lsOf() { for (var i = 0; i < T.length; i++) if (T[i].c < 52) return T[i].c / 13 | 0; return -1; }
    function win() { var ls = lsOf(); if (ls < 0) return -1; var w = -1, wc = -1; for (var i = 0; i < T.length; i++) { var c = T[i].c; if (c >= 52) continue; var s = c / 13 | 0; if (w < 0) { w = i; wc = c; continue; } var ws = wc / 13 | 0; if (s == ws) { if (c > wc) { w = i; wc = c; } } else if (s == trump && trump < 4) { w = i; wc = c; } } return T[w].p; }
    function moves(p) {
      var h = H[p], out = [], ls = lsOf(), nr = real(p), ss;
      if (!nr) return B[p] ? [52] : [53];
      if (!T.length) { ss = [0, 1, 2, 3]; if (B[p] && kind == "l") out.push(52); }
      else if (ls < 0) ss = [0, 1, 2, 3];
      else if (h[ls]) ss = [ls];
      else { ss = [0, 1, 2, 3]; if (B[p] && kind == "d") out.push(52); }
      for (var k = 0; k < ss.length; k++) { var s = ss[k], m = h[s]; if (!m) continue; var R = H[0][s] | H[1][s] | H[2][s] | H[3][s]; for (var j = 0; j < T.length; j++) if (T[j].c < 52 && (T[j].c / 13 | 0) == s) R |= 1 << (T[j].c % 13);
        var prev = false; for (var r = 12; r >= 0; r--) { if (!((R >> r) & 1)) continue; if ((m >> r) & 1) { if (!prev) out.push(s * 13 + r); prev = true; } else prev = false; } }
      return out;
    }
    function key(p) { return H[0].join(",") + "|" + H[1].join(",") + "|" + H[2].join(",") + "|" + H[3].join(",") + "|" + B.join("") + p; }
    function rec(p, alpha, beta) {
      if (stop) return 0; if (++nodes > LIM) { stop = true; return 0; }
      var k = null, a0 = alpha, b0 = beta;
      if (!T.length) { var left = real(0) + real(1) + real(2) + real(3); if (!left) return 0; var mx = Math.max(real(0), real(1), real(2), real(3));
        k = key(p); var e = TT.get(k); if (e) { if (e[0] == e[1]) return e[0]; if (e[0] >= beta) return e[0]; if (e[1] <= alpha) return e[1]; if (e[0] > alpha) alpha = e[0]; if (e[1] < beta) beta = e[1]; }
        if (alpha >= mx) return mx; if (beta <= 0) return 0; }
      var ms = moves(p), ns = p % 2 == 0, best = ns ? -1 : 99;
      if (!ms.length) return 0;
      for (var i = 0; i < ms.length; i++) {
        var c = ms[i], s = c / 13 | 0; if (c == 52) B[p] = 0; else if (c < 52) H[p][s] &= ~(1 << (c % 13)); T.push({ p: p, c: c }); var v;
        if (T.length == 4) { var w = win(), sv = T, add = w >= 0 && w % 2 == 0 ? 1 : 0, nx = w >= 0 ? w : p; T = []; v = add + rec(nx, alpha - add, beta - add); T = sv; }
        else v = rec((p + 1) % 4, alpha, beta);
        T.pop(); if (c == 52) B[p] = 1; else if (c < 52) H[p][s] |= 1 << (c % 13);
        if (ns) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
        if (alpha >= beta) break;
      }
      if (k && !stop) { var e2 = TT.get(k) || [0, 99]; if (best <= a0) e2 = [e2[0], Math.min(e2[1], best)]; else if (best >= b0) e2 = [Math.max(e2[0], best), e2[1]]; else e2 = [best, best]; TT.set(k, e2); }
      return best;
    }
    var v = rec(turn, -1, 99); return stop ? null : v;
  }
  // 같은 값(연속) 카드 묶음 — 대표 카드 c 와 같은 묶음인 내 카드들
  function equivSet(H, trick, p, c) {
    var s = c / 13 | 0, m = H[p][s], R = H[0][s] | H[1][s] | H[2][s] | H[3][s]; trick.forEach(function (x) { if ((x.c / 13 | 0) == s) R |= 1 << (x.c % 13); });
    var o = [c], r; for (r = c % 13 - 1; r >= 0; r--) { if (!((R >> r) & 1)) continue; if ((m >> r) & 1) o.push(s * 13 + r); else break; }
    return o;
  }
  function legal(h, trick) { var ls = trick.length ? trick[0].c / 13 | 0 : -1; if (ls >= 0 && h[ls]) return cards([ls == 0 ? h[0] : 0, ls == 1 ? h[1] : 0, ls == 2 ? h[2] : 0, ls == 3 ? h[3] : 0]); return cards(h); }

  /* ── 컴퓨터 카드 고르기 ── st: {H, trump, decl, trick, played(지나간 카드 마스크 4), dummyUp, lead1(첫 트릭?)} · lvl 0 약 1 보통 2 강 3 최강 */
  function remainHigher(st, c, excl) {   // c 보다 높은 같은 무늬 카드가 excl 자리 말고 남아 있나
    var s = c / 13 | 0, m = 0; for (var q = 0; q < 4; q++) if (excl.indexOf(q) < 0) m |= st.H[q][s]; return (m >> (c % 13 + 1)) != 0;
  }
  function topOf(st, s, p) {   // p 가 이 무늬 남은 카드 중 가장 높은 걸 갖고 있나
    var all = st.H[0][s] | st.H[1][s] | st.H[2][s] | st.H[3][s]; return all && (st.H[p][s] >> hi(all)) & 1;
  }
  function ruleCard(st, p, R) {
    var h = st.H[p], tr = st.trick, L = legal(h, tr), trump = st.trump, pard = (p + 2) % 4, decl = st.decl, dummy = (decl + 2) % 4, mine = p % 2 == decl % 2;
    if (L.length == 1) return L[0];
    var lowOf = function (arr) { var b = arr[0]; arr.forEach(function (c) { if (c % 13 < b % 13) b = c; }); return b; };
    var highOf = function (arr) { var b = arr[0]; arr.forEach(function (c) { if (c % 13 > b % 13) b = c; }); return b; };
    if (!tr.length) {   // 이끌기
      var Ls = lens(h);
      if (st.lead1 && !mine) {   // 첫 리드
        var best = -1, bs = -1;
        for (var s = 0; s < 4; s++) { if (!h[s] || (s == trump && trump < 4)) continue; var m = h[s], top = hi(m), seq = ((m >> (top - 1)) & 1) && top >= 10; if (seq && bs < 100) { bs = 100 + top; best = top + s * 13; } }
        if (best >= 0) return best;
        if (st.pardSuit >= 0 && h[st.pardSuit]) { var ms = h[st.pardSuit]; return st.pardSuit * 13 + (pc(ms) <= 2 ? hi(ms) : lo(ms)); }
        if (trump < 4) for (s = 0; s < 4; s++) if (s != trump && pc(h[s]) == 1 && h[trump] && hi(h[s]) < 12) return s * 13 + hi(h[s]);
        var ln = -1, lsuit = -1; for (s = 0; s < 4; s++) { if (s == trump && trump < 4) continue; if (!h[s]) continue; var bad = trump < 4 && ((h[s] >> 12) & 1) && !((h[s] >> 11) & 1); if (Ls[s] - (bad ? 3 : 0) > ln) { ln = Ls[s] - (bad ? 3 : 0); lsuit = s; } }
        if (lsuit < 0) return lowOf(L);
        var cs = cards([0, 0, 0, 0].map(function (_, i) { return i == lsuit ? h[i] : 0; })); return cs.length >= 4 ? cs[3] : cs[cs.length - 1];
      }
      // 으뜸패 빼기 (공격 쪽, 상대가 으뜸패를 가졌고 우리 쪽이 더 많을 때)
      if (mine && trump < 4 && h[trump]) { var opp = st.H[(p + 1) % 4][trump] | st.H[(p + 3) % 4][trump]; if (opp && pc(h[trump]) + pc(st.H[pard][trump]) > pc(opp)) return topOf(st, trump, p) ? trump * 13 + hi(h[trump]) : trump * 13 + lo(h[trump]); }
      for (s = 0; s < 4; s++) if (h[s] && topOf(st, s, p) && !(s == trump && trump < 4 && !mine)) return s * 13 + hi(h[s]);   // 확실한 승리 카드
      if (mine) for (s = 0; s < 4; s++) if (h[s] && topOf(st, s, pard)) return s * 13 + lo(h[s]);   // 짝 손의 승리 카드로 건너가기
      if (!mine && st.pardSuit >= 0 && h[st.pardSuit]) return st.pardSuit * 13 + lo(h[st.pardSuit]);
      var lg = -1, ls2 = -1; for (s = 0; s < 4; s++) if (h[s] && !(s == trump && trump < 4) && Ls[s] > lg) { lg = Ls[s]; ls2 = s; }
      if (ls2 < 0) return lowOf(L); return ls2 * 13 + lo(h[ls2]);
    }
    var lsuit2 = tr[0].c / 13 | 0, wp = trickWin(tr, trump), wc = tr.filter(function (x) { return x.p == wp; })[0].c, pardWin = wp == pard, follows = !!h[lsuit2];
    var beats = function (c) { return trickWin(tr.concat([{ p: p, c: c }]), trump) == p; };
    var winners = L.filter(beats), last = tr.length == 3;
    var pardSafe = pardWin && (last || !remainHigher(st, wc, [p, pard]) && !((wc / 13 | 0) != trump && trump < 4 && st.H[(p + 1) % 4][lsuit2] == 0 && st.H[(p + 1) % 4][trump]));
    var discard = function () { var cand = L.slice(); var nonTr = cand.filter(function (c) { return !((c / 13 | 0) == trump && trump < 4); }); if (nonTr.length) cand = nonTr; var nw = cand.filter(function (c) { return !topOf(st, c / 13 | 0, p) || pc(h[c / 13 | 0]) > 1; }); if (nw.length) cand = nw; return lowOf(cand); };
    if (follows) {
      if (pardSafe) return lowOf(L);
      if (tr.length == 1) { var ld = tr[0].c; if (ld % 13 >= 9 && winners.length && !(pard == dummy && mine)) return lowOf(winners); return lowOf(L); }   // 둘째 손 = 낮게 (명예 카드는 덮기)
      if (winners.length) { if (last) return lowOf(winners); var w2 = winners.filter(function (c) { return !remainHigher(st, c, [p, pard, tr[0].p == pard ? -1 : -1]) ; }); return w2.length ? lowOf(w2) : (tr.length == 2 ? highOf(winners) : lowOf(winners)); }
      return lowOf(L);
    }
    if (pardSafe) return discard();
    if (winners.length) return lowOf(winners);
    return discard();
  }
  function compCard(st, p, lvl, R) {
    var L = legal(st.H[p], st.trick); if (L.length == 1) return L[0];
    var left = cnt(st.H[p]), ddN = [0, 0, 5, 8][lvl] || 0;
    if (left <= ddN) { var e = DD(st.H, st.trump, p, st.trick, 4e5).each(); if (e) { var ns = p % 2 == 0, bv = ns ? -1 : 99; e.forEach(function (x) { if (ns ? x.v > bv : x.v < bv) bv = x.v; }); var rc = ruleCard(st, p, R), ok = e.filter(function (x) { return x.v == bv; }); for (var i = 0; i < ok.length; i++) if (equivSet(st.H, st.trick, p, ok[i].c).indexOf(rc) >= 0) return rc; var lo2 = ok[0].c; ok.forEach(function (x) { if (x.c % 13 < lo2 % 13) lo2 = x.c; }); return lo2; } }
    if (lvl == 0 && R() < 0.3) return L[Math.floor(R() * L.length)];
    return ruleCard(st, p, R);
  }

  /* ── 비딩 ── */
  function bLv(b) { return (b / 5 | 0) + 1; } function bSt(b) { return b % 5; } function mk(l, s) { return (l - 1) * 5 + s; }
  function aState(dealer, calls) {
    var o = { last: -1, lastBy: -1, dbl: 0, dblBy: -1, turn: (dealer + calls.length) % 4, done: false, passes: 0 };
    calls.forEach(function (c, i) { var by = (dealer + i) % 4; if (c < 35) { o.last = c; o.lastBy = by; o.dbl = 0; o.passes = 0; } else if (c == P) o.passes++; else { o.dbl = c == X ? 1 : 2; o.dblBy = by; o.passes = 0; } });
    o.done = (calls.length >= 4 && o.last < 0 && o.passes >= 4) || (o.last >= 0 && o.passes >= 3);
    return o;
  }
  function legalCall(dealer, calls, c) {
    var a = aState(dealer, calls); if (a.done) return false; if (c == P) return true;
    if (c < 35) return c > a.last;
    if (c == X) return a.last >= 0 && a.dbl == 0 && (a.lastBy % 2) != (a.turn % 2);
    if (c == XX) return a.last >= 0 && a.dbl == 1 && (a.dblBy % 2) != (a.turn % 2);
    return false;
  }
  function contractOf(dealer, calls) {   // {level, strain, dbl, decl} 또는 null(모두 패스)
    var a = aState(dealer, calls); if (a.last < 0) return null; var st = bSt(a.last), side = a.lastBy % 2, decl = -1;
    for (var i = 0; i < calls.length; i++) { var by = (dealer + i) % 4; if (calls[i] < 35 && bSt(calls[i]) == st && by % 2 == side) { decl = by; break; } }
    return { level: bLv(a.last), strain: st, dbl: a.dbl, decl: decl };
  }
  // 부른 것에서 보이는 정보 — 자리마다 {min: 최소 HCP, len:[4] 최소 장수, bal}
  function shown(dealer, calls) {
    var S = [0, 1, 2, 3].map(function () { return { min: 0, len: [0, 0, 0, 0], bal: false, bid: false, suits: [] }; }), opener = -1, first = {};
    for (var i = 0; i < calls.length; i++) {
      var c = calls[i], p = (dealer + i) % 4, me = S[p], pard = (p + 2) % 4, prior = calls.slice(0, i), a = aState(dealer, prior);
      if (c == P) continue;
      if (c == X) { if (a.lastBy >= 0 && a.lastBy % 2 != p % 2 && !S[pard].bid && !me.bid) { me.min = Math.max(me.min, 12); for (var s = 0; s < 4; s++) if (s != bSt(a.last) && !S[a.lastBy].len[s]) me.len[s] = Math.max(me.len[s], 3); me.tox = true; } else me.min = Math.max(me.min, 10); continue; }
      if (c == XX) { me.min = Math.max(me.min, 10); continue; }
      var l = bLv(c), s2 = bSt(c), isOpen = opener < 0;
      if (opener == pard && !me.bid && !S[(p + 1) % 4].bid && !S[(p + 3) % 4].bid) {   // 1NT·2NT·2♣ 에 대한 첫 대답
        var ob = first.ob;
        if (ob == mk(2, 0)) { if (c == mk(2, 1)) { me.bid = true; continue; } me.min = 8; if (s2 < 4) me.len[s2] = 5; me.bid = true; if (s2 < 4) me.suits.push(s2); continue; }
        if (ob == mk(1, 4) || ob == mk(2, 4)) { var base = ob == mk(2, 4) ? 4 : 0; if (s2 < 4) { me.len[s2] = l >= 4 ? 6 : 5; me.min = l == 2 ? 0 : 10 - base; } else me.min = (l == 2 ? 8 : l == 3 ? 10 : 18) - base; if (l >= 6) me.min = 18 - base; me.bid = true; if (s2 < 4) me.suits.push(s2); continue; }
      }
      if (isOpen) { opener = p; first.ob = c; if (c == mk(1, 4)) { me.min = 15; me.bal = true; me.len = [2, 2, 2, 2]; } else if (c == mk(2, 4)) { me.min = 20; me.bal = true; me.len = [2, 2, 2, 2]; } else if (c == mk(2, 0)) me.min = 22; else if (l == 2) { me.min = 5; me.len[s2] = 6; } else if (l >= 3) { me.min = 5; me.len[s2] = 7; } else { me.min = 11; me.len[s2] = s2 >= 2 ? 5 : s2 == 1 ? 4 : 3; } }
      else if (s2 == 4) { me.bal = true; var pmn = S[pard].bid ? S[pard].min : 0; me.min = Math.max(me.min, l == 1 ? (p % 2 != opener % 2 && !S[pard].bid ? 15 : 6) : Math.max(0, Math.min(l == 2 ? 11 : 13, (l >= 6 ? 33 : l >= 3 ? 25 : 23) - pmn))); for (var q = 0; q < 4; q++) me.len[q] = Math.max(me.len[q], 2); }
      else {
        var pl = S[pard].len[s2];
        if (pl >= 3 && S[pard].bid && !(S[pard].tox)) { me.len[s2] = Math.max(me.len[s2], pl >= 5 ? 3 : 4); var jump = l - (a.last >= 0 ? bLv(a.last) : 0); var need = Math.min(l >= 4 ? 12 : jump >= 2 || l == 3 ? 10 : 6, Math.max(0, (l >= 6 ? 33 : l >= 4 ? 26 : l == 3 ? 23 : 18) - S[pard].min)); me.min = Math.max(me.min, need); }
        else if (me.suits.indexOf(s2) >= 0) { me.len[s2] = Math.max(me.len[s2] + 1, 6); }
        else { me.len[s2] = Math.max(me.len[s2], p % 2 != opener % 2 && !S[pard].bid ? 5 : 4); me.min = Math.max(me.min, l == 1 ? 6 : 10); if (p % 2 != opener % 2 && !S[pard].bid) me.min = Math.max(me.min, l == 1 ? 8 : 11); }
      }
      if (me.suits.indexOf(s2) < 0 && s2 < 4) me.suits.push(s2); me.bid = true;
    }
    S.opener = opener; return S;
  }
  // 컴퓨터(그리고 추천)의 호출 — 돌려주는 값 = 호출 번호
  function choose(h, seat, dealer, calls) {
    var a = aState(dealer, calls), S = shown(dealer, calls), pard = (seat + 2) % 4, L = lens(h), pts = hcp(h), B = bal(L);
    var ok = function (c) { return legalCall(dealer, calls, c); };
    var lastBidOf = function (p) { for (var i = calls.length - 1; i >= 0; i--) if ((dealer + i) % 4 == p && calls[i] < 35) return calls[i]; return -1; };
    var cheapest = function (s) { for (var l = 1; l <= 7; l++) if (ok(mk(l, s))) return mk(l, s); return -1; };
    var opener = S.opener, myBids = calls.filter(function (c, i) { return (dealer + i) % 4 == seat && c != P; }).length, pBid = S[pard].bid;
    var oppBid = S[(seat + 1) % 4].bid || S[(seat + 3) % 4].bid;
    var longest = function (excl) { var b = -1, bl = 0; for (var s = 3; s >= 0; s--) if ((excl || []).indexOf(s) < 0 && L[s] > bl) { bl = L[s]; b = s; } return b; };
    // 1) 처음 여는 비드
    if (opener < 0) {
      if (pts >= 22) return mk(2, 0);
      if (B && pts >= 15 && pts <= 17) return mk(1, 4);
      if (B && pts >= 20 && pts <= 21) return mk(2, 4);
      var l2 = L.slice().sort(function (x, y) { return y - x; });
      if (pts >= 12 || pts + l2[0] + l2[1] >= 20) {
        if (L[3] >= 5 && L[3] >= L[2]) return mk(1, 3); if (L[2] >= 5) return mk(1, 2);
        return (L[1] > L[0] || (L[1] == L[0] && L[1] >= 4)) ? mk(1, 1) : mk(1, 0);
      }
      for (var s = 3; s >= 1; s--) if (L[s] == 6 && pts >= 5 && pts <= 10) return mk(2, s);
      return P;
    }
    var oppOpened = opener % 2 != seat % 2;
    // 2) 상대가 열었고 우리 쪽은 아직 아무것도 안 함 → 오버콜·테이크아웃 더블
    if (oppOpened && !pBid && !myBids) {
      var os = bSt(lastBidOf(opener)), lvNow = a.last >= 0 ? bLv(a.last) : 0;
      if (a.lastBy % 2 == seat % 2) return P;
      if (B && pts >= 15 && pts <= 18 && ok(mk(1, 4)) && lvNow == 1) return mk(1, 4);
      for (var s3 = 3; s3 >= 0; s3--) { if (os == s3) continue; var cb = cheapest(s3); if (cb < 0 || bLv(cb) > 2) continue; if (L[s3] >= 5 && ((bLv(cb) == 1 && pts >= 8 && pts <= 16) || (bLv(cb) == 2 && pts >= 11 && pts <= 16 && L[s3] >= (s3 >= 2 ? 5 : 6)))) { if (L.some(function (n, i) { return n > L[s3] && i != os; })) continue; return cb; } }
      if (ok(X) && lvNow <= 3 && ((pts >= 12 && os < 4 && L[os] <= 2 && [0, 1, 2, 3].every(function (q) { return q == os || L[q] >= 3; })) || pts >= 17)) return X;
      return P;
    }
    // 3) 짝이 테이크아웃 더블 → 대답
    if (S[pard].tox && !myBids && pts >= 0) {
      var rhoActed = a.lastBy % 2 != seat % 2 && calls.length && calls[calls.length - 1] != P;
      if (rhoActed && pts < 6) return P;
      var os2 = bSt(a.last); if (a.lastBy % 2 == seat % 2) return P;
      var bs = -1, bl = -1; for (var s4 = 3; s4 >= 0; s4--) if (s4 != os2 && L[s4] + (s4 >= 2 ? 0.5 : 0) > bl) { bl = L[s4] + (s4 >= 2 ? 0.5 : 0); bs = s4; }
      if (pts >= 12 && bs >= 2 && L[bs] >= 4 && ok(mk(4, bs))) return mk(4, bs);
      if (pts >= 12 && ok(mk(3, 4))) return mk(3, 4);
      var c0 = cheapest(bs); if (c0 >= 0 && pts >= 9 && ok(c0 + 5) && bLv(c0) <= 2) return c0 + 5; if (c0 >= 0 && bLv(c0) <= 3) return c0; return P;
    }
    // 4) 짝이 열고 내가 첫 대답
    if (opener == pard && !myBids) {
      var ob = lastBidOf(pard), ol = bLv(ob), osu = bSt(ob), free = calls.length && a.lastBy % 2 != seat % 2;
      var want = (function () {
        if (ob == mk(2, 0)) { if (pts >= 8) { for (var s5 = 3; s5 >= 0; s5--) if (L[s5] >= 5) return mk(s5 >= 2 ? 2 : 3, s5); return mk(2, 4); } return mk(2, 1); }
        if (ob == mk(1, 4)) { if (pts >= 18) return mk(6, 4); if (pts >= 10) { if (L[3] >= 6) return mk(4, 3); if (L[2] >= 6) return mk(4, 2); if (L[3] >= 5) return mk(3, 3); if (L[2] >= 5) return mk(3, 2); return mk(3, 4); } if (pts >= 8) return mk(2, 4); for (var s6 = 3; s6 >= 1; s6--) if (L[s6] >= 5) return mk(2, s6); return P; }
        if (ob == mk(2, 4)) { if (pts >= 12) return mk(6, 4); if (pts >= 5) { if (L[3] >= 6) return mk(4, 3); if (L[2] >= 6) return mk(4, 2); return mk(3, 4); } return P; }
        if (ol >= 2) { if (osu >= 2 && L[osu] >= 2 && pts >= 16) return mk(4, osu); if (osu == 1 && pts >= 16) return mk(3, 4); return P; }
        if (pts < 6) return P;
        if (osu >= 2 && L[osu] >= 3) { if (pts >= 13) return mk(4, osu); if (pts >= 10) return mk(3, osu); return mk(2, osu); }
        for (var s7 = 3; s7 > osu; s7--) { }
        var up = [1, 2, 3].filter(function (q) { return q > osu && L[q] >= 4; }); if (up.length) { var pick = up[0]; up.forEach(function (q) { if (L[q] > L[pick] || (L[q] == L[pick] && L[q] >= 5 && q > pick)) pick = q; }); if (pts <= 9 && pick < 2 && (L[2] >= 4 || L[3] >= 4)) pick = L[2] >= 4 ? 2 : 3; return mk(1, pick); }
        if (osu <= 1 && L[osu] >= 5 && pts <= 12) return mk(pts >= 10 ? 3 : 2, osu);
        if (pts >= 10) { for (var s8 = osu - 1; s8 >= 0; s8--) if (L[s8] >= (s8 <= 1 ? 4 : 5)) return mk(2, s8); }
        if (pts >= 13 && B) return mk(3, 4); if (pts >= 11 && B) return mk(2, 4); if (pts <= 10) return mk(1, 4);
        return mk(2, 4);
      })();
      if (want == P) return P;
      if (ok(want)) return want;
      if (free && pts >= 10 && bSt(want) < 4) { var w2 = cheapest(bSt(want)); if (w2 >= 0 && bLv(w2) <= 3) return w2; }
      if (osu < 4 && L[osu] >= 3 && pts >= 6) { var w3 = cheapest(osu); if (w3 >= 0 && bLv(w3) <= 2 + (L[osu] >= 4 ? 1 : 0)) return w3; }
      if (ok(X) && pts >= 10 && a.lastBy % 2 != seat % 2 && a.dbl == 0 && bLv(a.last) <= 2) return X;
      return P;
    }
    // 5) 그 다음 — 맞는 무늬·합친 점수로 목표 계약을 정함
    var pm = S[pard].min, est = pts + pm + (pBid ? 1 : 0), fit = -1, fl = 0;
    for (var s9 = 0; s9 < 4; s9++) { var t = L[s9] + S[pard].len[s9]; if (S[pard].len[s9] && t >= 8 && (t + (s9 >= 2 ? 1.5 : 0) > fl)) { fl = t + (s9 >= 2 ? 1.5 : 0); fit = s9; } }
    if (!pBid && myBids) { est = pts + 6; }
    var tgt;
    if (fit >= 0) { var sh = 0; for (var q2 = 0; q2 < 4; q2++) if (q2 != fit) sh += L[q2] == 0 ? 3 : L[q2] == 1 ? 2 : L[q2] == 2 ? 1 : 0; var e2 = est + sh;
      if (e2 >= 37) tgt = mk(7, fit); else if (e2 >= 33) tgt = mk(6, fit); else if (e2 >= 26 || (fit >= 2 && e2 >= 25)) tgt = fit >= 2 ? mk(4, fit) : (B && e2 < 29 ? mk(3, 4) : mk(5, fit)); else if (e2 >= 23) tgt = mk(3, fit); else tgt = mk(2, fit);
      var lott = Math.floor((L[fit] + S[pard].len[fit]) / 2) - 2; if (oppBid && bLv(tgt) < lott && e2 >= 18) tgt = mk(Math.min(lott, 4), fit);
    } else if (B || S[pard].bal) { tgt = est >= 37 ? mk(7, 4) : est >= 33 ? mk(6, 4) : est >= 25 ? mk(3, 4) : est >= 23 ? mk(2, 4) : -2; }
    else { var lsu = longest(); tgt = L[lsu] >= 6 ? mk(est >= 26 && lsu >= 2 ? 4 : est >= 23 ? 3 : 2, lsu) : -2; if (tgt == -2 && est >= 25) tgt = mk(3, 4); }
    var forced = pBid && lastBidOf(pard) >= 0 && calls.length >= 2 && calls[calls.length - 2] == lastBidOf(pard) && a.lastBy == pard && S[pard].suits.length && myBids == 1 && opener == seat && bSt(lastBidOf(pard)) < 4 && (function () { var pb = lastBidOf(pard), mine2 = S[seat].suits; return mine2.indexOf(bSt(pb)) < 0; })();
    if (lastBidOf(pard) == mk(2, 0)) forced = true;
    if (tgt == -2 || tgt === undefined) {
      if (forced) { for (var s10 = 3; s10 >= 0; s10--) if (S[pard].len[s10] && L[s10] >= 3 && ok(cheapest(s10)) && bLv(cheapest(s10)) <= 3) return cheapest(s10); if (B && ok(cheapest(4)) && bLv(cheapest(4)) <= 2) return cheapest(4); var mys = S[seat].suits[0]; if (mys >= 0 && ok(cheapest(mys)) && bLv(cheapest(mys)) <= 3) return cheapest(mys); }
      return P;
    }
    if (a.lastBy == pard && bSt(a.last) == bSt(tgt) && a.last >= tgt) return P;
    if (a.lastBy % 2 == seat % 2 && a.last >= 0 && bLv(a.last) >= 4 && tgt < mk(6, 0)) return P;
    if (ok(tgt)) {
      // 게임 목표인데 짝이 부른 무늬로 바로 가기 전, 같은 단계에서 이미 맞으면 지나침 방지
      return tgt;
    }
    if (oppBid && a.lastBy % 2 != seat % 2 && a.dbl == 0 && ok(X) && bLv(a.last) >= 3 && est >= 25 && L[bSt(a.last) % 4] >= 3) return X;
    if (forced) { var cf = cheapest(bSt(tgt)); if (cf >= 0 && bLv(cf) <= 4) return cf; }
    return P;
  }
  // 모두 컴퓨터로 비딩
  function autoAuction(H, dealer, startCalls) { var calls = (startCalls || []).slice(); for (var g = 0; g < 60; g++) { var a = aState(dealer, calls); if (a.done) break; calls.push(choose(H[a.turn], a.turn, dealer, calls)); } return calls; }

  /* ── 퍼즐 만들기 (끝부분 n장씩, 더블 더미로 목표 트릭 확인) ── lvl 0~3 */
  function greedyLine(H, trump, leader, n, smart) {   // 공격 쪽 단순 수순(높은 카드부터 / 규칙) vs 방어 더블 더미 → 남북 트릭
    var st = { H: cp(H), trump: trump, decl: 2, trick: [], lead1: false, pardSuit: -1 }, p = leader, ns = 0;
    for (var k = 0; k < n * 4; k++) {
      var c; if (p % 2 == 0) { if (smart) c = ruleCard(st, p, Math.random); else { var L = legal(st.H[p], st.trick); c = L[0]; L.forEach(function (x) { if (x % 13 > c % 13) c = x; }); } }
      else { var e = DD(st.H, trump, p, st.trick, 3e5).each(); if (!e) return -1; var bv = 99; e.forEach(function (x) { if (x.v < bv) bv = x.v; }); c = e.filter(function (x) { return x.v == bv; })[0].c; }
      st.H[p][c / 13 | 0] &= ~(1 << (c % 13)); st.trick.push({ p: p, c: c });
      if (st.trick.length == 4) { var w = trickWin(st.trick, trump); if (w % 2 == 0) ns++; st.trick = []; p = w; } else p = (p + 1) % 4;
    }
    return ns;
  }
  function makePuzzle(seed, lvl) {
    var R = rng(seed), n = [4, 5, 6, 7][lvl];
    for (var tries = 0; tries < 4000; tries++) {
      var d = []; for (var i = 0; i < 52; i++) d.push(i); shuffle(d, R);
      // 남북 쪽에 높은 카드가 조금 더 가게 — 높은 카드 위주로 고른 뒤 나눔
      var pool = d.slice(0, 4 * n + 8).sort(function (x, y) { return (y % 13) - (x % 13); }).slice(0, 4 * n); shuffle(pool, R);
      var ns = pool.filter(function (c, i) { return i % 2 == 0; }).sort(function (x, y) { return (y % 13 + R() * 9) - (x % 13 + R() * 9); }), ew = pool.filter(function (c, i) { return i % 2 == 1; });
      var H = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], give = function (p, c) { H[p][c / 13 | 0] |= 1 << (c % 13); };
      ns.forEach(function (c, i) { give(i < n ? 2 : 0, c); }); ew.forEach(function (c, i) { give(i < n ? 1 : 3, c); });
      var trump = R() < 0.4 ? 4 : Math.floor(R() * 4);
      if (trump < 4 && pc(H[0][trump] | H[2][trump]) < 2) continue;
      var dd = DD(H, trump, 2, [], 6e5); var v = dd.val(); if (v === null) continue;
      if (v < n - (lvl >= 2 ? 2 : 1) || v == 0) continue;
      var gl = greedyLine(H, trump, 2, n, false); if (gl < 0) continue;
      if (lvl == 0) { if (gl != v || v < n - 1) continue; }
      else {
        if (gl >= v) continue; var sm = greedyLine(H, trump, 2, n, true); if (sm < 0) continue;
        if (lvl >= 2 && sm >= v) continue;
        var e = DD(H, trump, 2, [], 6e5).each(); if (!e) continue; var good = e.filter(function (x) { return x.v >= v; }).length;
        if (lvl == 1 && good > Math.max(2, e.length - 1)) continue;
        if (lvl == 2 && good > 2) continue;
        if (lvl == 3 && (good != 1 || e.length < 4)) continue;
      }
      return { H: H, trump: trump, target: v, n: n, lead: 2, tries: tries };
    }
    return null;
  }

  var API = { P: P, X: X, XX: XX, rng: rng, hstr: hstr, shuffle: shuffle, deal: deal, cp: cp, pc: pc, cnt: cnt, has: has, cards: cards, hcp: hcp, lens: lens, bal: bal, vulOf: vulOf, score: score, trickWin: trickWin, DD: DD, equivSet: equivSet, legal: legal, ruleCard: ruleCard, compCard: compCard, bLv: bLv, bSt: bSt, mk: mk, aState: aState, legalCall: legalCall, contractOf: contractOf, shown: shown, choose: choose, autoAuction: autoAuction, makePuzzle: makePuzzle, greedyLine: greedyLine, DDB: DDB };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else G.BRE = API;
})(this);
