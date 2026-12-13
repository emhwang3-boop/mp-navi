/* 12-13 오목 엔진 — 자유 오목(금지수 없음) 15×15 · 흑 먼저 · 5개 이상 이으면 승(6목도 승)
   컴퓨터 생각은 기기에서(서버 AI 0) · 초급·중급·고급·전문가 4단계
   ① 초급 = 공격 위주 + 무작위(수비 자주 놓침) ② 중급 = 공격·수비 탐욕(한 수 앞)
   ③ 고급 = 연속 4 공격(VCF) 탐색 + 알파베타 3수
   ④ 전문가(12-13 고침) = 연속 4(VCF)·4·3 섞은 위협(VCT) 탐색 + 상대 VCF·VCT 끊기(시간 끊긴 판정은 「모름」) + 상대 위협 칸 포함 후보 + 양쪽 위협을 함께 보는 평가 + 알파베타 1수씩 반복 심화(한 수 최대 약 2.5초)
   페이지(go/index.html)·웹워커·node 시험 모두에서 씀 */
(function (root) {
  "use strict";
  var TUNE = { b4: [0.9, 0.98], b3: [0.72, 0.62], k: [3, 3], pw: [1.8, 2.2], dw: [0.8, 0.9] };   // 초급·중급 실수 정도(자동 대국으로 맞춤)
  var N = 15, NN = 225, DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  function idx(r, c) { return r * N + c; }
  function inb(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }

  /* 5개 이상 이었는지 (방금 둔 자리 i, 색 p) */
  function isWin(b, i, p) {
    var r = (i / N) | 0, c = i % N;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], n = 1, rr, cc;
      for (rr = r + dr, cc = c + dc; inb(rr, cc) && b[idx(rr, cc)] === p; rr += dr, cc += dc) n++;
      for (rr = r - dr, cc = c - dc; inb(rr, cc) && b[idx(rr, cc)] === p; rr -= dr, cc -= dc) n++;
      if (n >= 5) return true;
    }
    return false;
  }
  function winLine(b, i, p) {   // 이긴 줄 칸들(표시용)
    var r = (i / N) | 0, c = i % N;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], a = [i], rr, cc;
      for (rr = r + dr, cc = c + dc; inb(rr, cc) && b[idx(rr, cc)] === p; rr += dr, cc += dc) a.push(idx(rr, cc));
      for (rr = r - dr, cc = c - dc; inb(rr, cc) && b[idx(rr, cc)] === p; rr -= dr, cc -= dc) a.push(idx(rr, cc));
      if (a.length >= 5) return a;
    }
    return null;
  }

  /* ── 한 칸 모양 점수: 그 칸에 p 를 두면 네 방향 각각 어떤 모양이 되나 ── */
  var W5 = 1e7, W4O = 2e5, W4 = 1.2e4, W3O = 6e3, W3 = 600, W2O = 400, W2 = 60, W1 = 8;
  var PATS = [
    ["xxxxx", W5],
    ["_xxxx_", W4O],
    ["xxxx_", W4], ["_xxxx", W4], ["xxx_x", W4], ["x_xxx", W4], ["xx_xx", W4],
    ["__xxx_", W3O], ["_xxx__", W3O], ["_xx_x_", W3O], ["_x_xx_", W3O],
    ["xxx__", W3], ["__xxx", W3], ["xx_x_", W3], ["_x_xx", W3], ["x_xx_", W3], ["_xx_x", W3], ["xx__x", W3], ["x__xx", W3], ["x_x_x", W3], ["_xxx_", W3],
    ["__xx__", W2O], ["_xx__", W2O], ["__xx_", W2O], ["_x_x_", W2O], ["_x__x_", W2],
    ["xx___", W2], ["___xx", W2], ["x_x__", W2], ["__x_x", W2],
    ["x____", W1], ["____x", W1], ["_x___", W1], ["___x_", W1], ["__x__", W1]
  ];
  function dirShape(b, r, c, d, p) {   // 가운데(4번) = 둘 칸, 앞뒤 4칸씩 → 가운데를 덮는 가장 센 모양
    if (FAST) return dirShapeF(b, r, c, d, p);
    var dr = DIRS[d][0], dc = DIRS[d][1], s = "";
    for (var k = -4; k <= 4; k++) {
      var rr = r + dr * k, cc = c + dc * k;
      if (k === 0) { s += "x"; continue; }
      if (!inb(rr, cc)) { s += "o"; continue; }
      var v = b[idx(rr, cc)]; s += v === p ? "x" : v === 0 ? "_" : "o";
    }
    for (var q = 0; q < PATS.length; q++) {
      var pt = PATS[q][0], L = pt.length, from = 0, at;
      while ((at = s.indexOf(pt, from)) >= 0) { if (at <= 4 && at + L > 4) return PATS[q][1]; from = at + 1; }
    }
    return 0;
  }
  /* 12-13 전문가 전용 빠른 판정 — dirShape 와 똑같은 결과를 표(3^8)로 미리 계산해 둠(속도만 다름) */
  var DT = (function () {
    var t = new Float64Array(6561), s = "";
    for (var code = 0; code < 6561; code++) {
      var x = code; s = "";
      for (var k = 0; k < 8; k++) { var v = x % 3; x = (x / 3) | 0; s += v === 0 ? "_" : v === 1 ? "x" : "o"; if (k === 3) s += "x"; }
      var res = 0;
      for (var q = 0; q < PATS.length && !res; q++) {
        var pt = PATS[q][0], L = pt.length, from = 0, at;
        while ((at = s.indexOf(pt, from)) >= 0) { if (at <= 4 && at + L > 4) { res = PATS[q][1]; break; } from = at + 1; }
      }
      t[code] = res;
    }
    return t;
  })();
  var POW3 = [1, 3, 9, 27, 81, 243, 729, 2187];
  function dirShapeF(b, r, c, d, p) {
    var dr = DIRS[d][0], dc = DIRS[d][1], code = 0, k2 = 0;
    for (var k = -4; k <= 4; k++) {
      if (k === 0) continue;
      var rr = r + dr * k, cc = c + dc * k, v;
      if (rr < 0 || rr >= N || cc < 0 || cc >= N) v = 2; else { var e = b[rr * N + cc]; v = e === 0 ? 0 : e === p ? 1 : 2; }
      code += v * POW3[k2++];
    }
    return DT[code];
  }
  function cellScoreF(b, i, p) {
    var r = (i / N) | 0, c = i % N, sum = 0, n4 = 0, n3 = 0;
    for (var d = 0; d < 4; d++) {
      var w = dirShapeF(b, r, c, d, p); sum += w;
      if (w >= W4) n4++; else if (w >= W3O) n3++;
    }
    if (sum >= W5) return sum;
    if (n4 >= 2 || (n4 >= 1 && n3 >= 1)) sum += W4O * 0.9;
    else if (n3 >= 2) sum += W4 * 1.5;
    return sum;
  }
  var FAST = false;   // 12-13 전문가 생각 중에만 켬(결과 같음, 속도만)
  function cellScore(b, i, p) {
    if (FAST) return cellScoreF(b, i, p);
    var r = (i / N) | 0, c = i % N, sum = 0, n4 = 0, n3 = 0;
    for (var d = 0; d < 4; d++) {
      var w = dirShape(b, r, c, d, p); sum += w;
      if (w >= W4) n4++; else if (w >= W3O) n3++;
    }
    if (sum >= W5) return sum;
    if (n4 >= 2 || (n4 >= 1 && n3 >= 1)) sum += W4O * 0.9;   // 4·4 / 4·3 = 다음 수 필승
    else if (n3 >= 2) sum += W4 * 1.5;                        // 3·3 (자유 오목이라 금지 아님)
    return sum;
  }

  /* 후보 칸 = 돌에서 2칸 안 빈칸 (빈 판이면 가운데) */
  function cands(b) {
    var a = [], seen = new Uint8Array(NN), any = false;
    for (var i = 0; i < NN; i++) if (b[i]) {
      any = true; var r = (i / N) | 0, c = i % N;
      for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) {
        var rr = r + dr, cc = c + dc; if (!inb(rr, cc)) continue; var j = idx(rr, cc);
        if (!b[j] && !seen[j]) { seen[j] = 1; a.push(j); }
      }
    }
    if (!any) a.push(idx(7, 7));
    return a;
  }
  function ranked(b, p, k, defW) {
    var o = 3 - p, a = cands(b).map(function (i) { var at = cellScore(b, i, p), df = cellScore(b, i, o); return { i: i, at: at, df: df, s: at + df * (defW == null ? 0.9 : defW) }; });
    a.sort(function (x, y) { return y.s - x.s; });
    return k ? a.slice(0, k) : a;
  }

  /* 판 전체 점수(p 입장) — 줄 훑기 */
  var LINES = (function () {
    var L = [], r, c, d;
    for (d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1];
      for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
        if (inb(r - dr, c - dc)) continue;   // 줄 시작점만
        var a = [], rr = r, cc = c; while (inb(rr, cc)) { a.push(idx(rr, cc)); rr += dr; cc += dc; }
        if (a.length >= 5) L.push(a);
      }
    }
    return L;
  })();
  var LP = [["xxxxx", W5], ["_xxxx_", W4O], ["xxxx_", W4], ["_xxxx", W4], ["xxx_x", W4], ["x_xxx", W4], ["xx_xx", W4],
    ["_xxx_", W3O], ["_xx_x_", W3O], ["_x_xx_", W3O], ["xxx__", W3], ["__xxx", W3], ["xx_x_", W3], ["_x_xx", W3], ["xx__x", W3], ["x__xx", W3],
    ["_xx_", W2O], ["_x_x_", W2O], ["xx___", W2], ["___xx", W2]];
  var LMEMO = new Map();
  function lineScore(b, p) {
    if (FAST) return lineScoreF(b, p);
    var tot = 0, f4 = 0, f3 = 0;
    for (var l = 0; l < LINES.length; l++) {
      var a = LINES[l], s = "o", has = false;
      for (var k = 0; k < a.length; k++) { var v = b[a[k]]; if (v === p) { s += "x"; has = true; } else s += v === 0 ? "_" : "o"; }
      if (!has) continue; s += "o";
      for (var q = 0; q < LP.length; q++) {
        var pt = LP[q][0], from = 0, at, n = 0;
        while ((at = s.indexOf(pt, from)) >= 0) { n++; from = at + pt.length; }
        if (n) { tot += LP[q][1] * n; if (LP[q][1] >= W4 && LP[q][1] < W5) f4 += n; else if (LP[q][1] === W3O) f3 += n; }
      }
    }
    return { s: tot, f4: f4, f3: f3 };
  }
  function lineScoreF(b, p) {   // 같은 계산, 줄 글자열별 기억
    var tot = 0, f4 = 0, f3 = 0;
    for (var l = 0; l < LINES.length; l++) {
      var a = LINES[l], s = "o", has = false;
      for (var k = 0; k < a.length; k++) { var v = b[a[k]]; if (v === p) { s += "x"; has = true; } else s += v === 0 ? "_" : "o"; }
      if (!has) continue; s += "o";
      var m = LMEMO.get(s);
      if (!m) {
        var t1 = 0, a4 = 0, a3 = 0;
        for (var q = 0; q < LP.length; q++) {
          var pt = LP[q][0], from = 0, at, n = 0;
          while ((at = s.indexOf(pt, from)) >= 0) { n++; from = at + pt.length; }
          if (n) { t1 += LP[q][1] * n; if (LP[q][1] >= W4 && LP[q][1] < W5) a4 += n; else if (LP[q][1] === W3O) a3 += n; }
        }
        m = [t1, a4, a3]; if (LMEMO.size > 200000) LMEMO.clear(); LMEMO.set(s, m);
      }
      tot += m[0]; f4 += m[1]; f3 += m[2];
    }
    return { s: tot, f4: f4, f3: f3 };
  }
  function evalBoard(b, p) {   // p = 둘 차례
    var me = lineScore(b, p), op = lineScore(b, 3 - p);
    if (me.s >= W5) return 1e9; if (op.s >= W5) return -1e9;
    if (me.f4) return 5e8;                       // 내 차례에 4가 있으면 이김
    if (op.f4 >= 2 || (op.f4 && op.f3)) return -4e8;
    if (me.f3 && !op.f4) return 3e8;             // 열린 3 → 열린 4
    return me.s - op.s * 1.15;
  }

  /* ── 연속 4 공격(VCF): p 가 4만 계속 두어 이기는 길 ── */
  function fourMoves(b, p) {   // 두면 4 이상(또는 5)이 되는 칸
    var a = [];
    for (var i = 0; i < NN; i++) {
      if (b[i]) continue; var r = (i / N) | 0, c = i % N, near = false;
      for (var d = 0; d < 4 && !near; d++) for (var k = -4; k <= 4 && !near; k++) { if (!k) continue; var rr = r + DIRS[d][0] * k, cc = c + DIRS[d][1] * k; if (inb(rr, cc) && b[idx(rr, cc)] === p) near = true; }
      if (!near) continue;
      for (d = 0; d < 4; d++) { if (dirShape(b, r, c, d, p) >= W4) { a.push(i); break; } }
    }
    return a;
  }
  function fiveSpot(b, p) {    // 두면 바로 5가 되는 칸 하나(없으면 -1)
    for (var i = 0; i < NN; i++) { if (b[i]) continue; b[i] = p; var w = isWin(b, i, p); b[i] = 0; if (w) return i; }
    return -1;
  }
  function fiveSpots(b, p) { var a = []; for (var i = 0; i < NN; i++) { if (b[i]) continue; b[i] = p; if (isWin(b, i, p)) a.push(i); b[i] = 0; } return a; }
  var VTO = false;   // 12-13 VCF·VCT 가 시간에 끊겼는지(끊겼으면 -1 은 「없음」이 아니라 「모름」)
  function vcf(b, p, depth, deadline) {   // 이기는 첫 수(없으면 -1)
    if (deadline && Date.now() > deadline) { VTO = true; return -1; }
    if (depth <= 0) return -1;
    var w = fiveSpot(b, p); if (w >= 0) return w;
    if (fiveSpot(b, 3 - p) >= 0) return -1;   // 상대가 먼저 5를 만들 수 있으면 4 공격 안 통함
    var F = fourMoves(b, p);
    for (var q = 0; q < F.length; q++) {
      var m = F[q]; b[m] = p;
      var ds = fiveSpots(b, p);
      if (ds.length >= 2) { b[m] = 0; return m; }           // 막을 곳이 둘 = 이김
      if (ds.length === 1) {
        var x = ds[0]; b[x] = 3 - p;
        var oppWin = isWin(b, x, 3 - p);
        var ok = !oppWin && vcf(b, p, depth - 1, deadline) >= 0;
        b[x] = 0; b[m] = 0; if (ok) return m;
      } else b[m] = 0;
    }
    return -1;
  }

  /* 12-13 전문가 평가 — 둘 차례(p)의 열린 삼만 보고 「거의 이김」으로 치지 않고 상대 위협(넷·열린 삼)을 함께 봄 */
  function evalBoard3(b, p) {
    var me = lineScore(b, p), op = lineScore(b, 3 - p);
    if (me.s >= W5) return 1e9; if (op.s >= W5) return -1e9;
    if (me.f4) return 5e8;                                   // 내 차례에 4 → 5
    if (op.f4 >= 2 || (op.f4 && op.f3)) return -4e8;         // 막을 곳이 둘
    if (op.f4) return me.s * 0.6 - op.s * 1.2;               // 넷은 막아야 함 — 내 삼은 한 박자 늦음
    if (me.f3) return op.f3 ? 1e6 + me.s - op.s * 0.8 : 3e8; // 상대 삼이 있으면 먼저 4를 만들어도 끝이 아님
    if (op.f3 >= 2) return -2e8;                             // 상대 3·3 = 하나만 막을 수 있음
    return me.s - op.s * 1.15;
  }
  /* 12-13 넷·삼 섞은 위협 공격(VCT): p 가 넷 또는 열린 삼만 두어 이기는 첫 수(없으면 -1, 시간에 끊기면 VTO) */
  function lineCells(i) { var a = [], r = (i / N) | 0, c = i % N; for (var d = 0; d < 4; d++) for (var k = -4; k <= 4; k++) { if (!k) continue; var rr = r + DIRS[d][0] * k, cc = c + DIRS[d][1] * k; if (inb(rr, cc)) a.push(idx(rr, cc)); } return a; }
  function vct(b, p, depth, deadline) {
    if (Date.now() > deadline) { VTO = true; return -1; }
    var o = 3 - p, w = fiveSpot(b, p); if (w >= 0) return w;
    if (depth <= 0 || fiveSpot(b, o) >= 0) return -1;
    var A = cands(b).map(function (i) { return { i: i, s: cellScore(b, i, p) }; }).filter(function (x) { return x.s >= W3O; });
    A.sort(function (x, y) { return y.s - x.s; }); if (A.length > 10) A.length = 10;
    for (var q = 0; q < A.length; q++) {
      var m = A[q].i; b[m] = p;
      var fs = fiveSpots(b, p), D;
      if (fs.length >= 2) { b[m] = 0; return m; }
      if (fs.length === 1) D = fs;
      else {   // 열린 삼 → 막을 칸 = m 의 줄 위에서 p 가 두면 넷 이상이 되는 칸 + 상대가 넷으로 받아치는 칸
        var big = false; D = [];
        lineCells(m).forEach(function (j) { if (!b[j]) { var cs = cellScore(b, j, p); if (cs >= W4O) big = true; if (cs >= W4 && D.indexOf(j) < 0) D.push(j); } });
        if (!big) { b[m] = 0; continue; }
        fourMoves(b, o).forEach(function (j) { if (D.indexOf(j) < 0) D.push(j); });
      }
      var all = true;
      for (var e = 0; e < D.length && all; e++) {
        var x = D[e]; b[x] = o;
        if (isWin(b, x, o) || vct(b, p, depth - 1, deadline) < 0) all = false;
        b[x] = 0;
      }
      b[m] = 0; if (all) return m;
      if (Date.now() > deadline) { VTO = true; return -1; }
    }
    return -1;
  }
  /* 상대 p 의 VCF·VCT 가 있나: 1 있음 · 0 없음 · -1 모름(시간 끊김) */
  function oppWins(b, p, ms) {
    VTO = false; var dl = Date.now() + ms;
    if (vcf(b, p, 12, dl) >= 0) return 1; var t1 = VTO;
    VTO = false; if (vct(b, p, 4, dl + ms) >= 0) return 1;
    return (t1 || VTO) ? -1 : 0;
  }

  /* ── 알파베타 ── */
  function search(b, p, depth, alpha, beta, K, deadline, st) {
    st.n++;
    if (deadline && (st.n & 255) === 0 && Date.now() > deadline) st.out = true;
    if (st.out) return 0;
    if (depth === 0) return st.ex ? evalBoard3(b, p) : evalBoard(b, p);
    var list = ranked(b, p, K);
    if (!list.length) return 0;
    if (list[0].at >= W5) return 1e9 - (10 - depth);
    // 상대 5 위협이면 막는 수만
    var o5 = fiveSpots(b, 3 - p); if (o5.length) { if (o5.length >= 2) return -1e9 + (10 - depth); list = [{ i: o5[0] }]; }
    var best = -2e9;
    for (var q = 0; q < list.length; q++) {
      var m = list[q].i; b[m] = p;
      var v = isWin(b, m, p) ? 1e9 - (10 - depth) : -search(b, 3 - p, depth - 1, -beta, -alpha, K, deadline, st);
      b[m] = 0;
      if (st.out) return best > -2e9 ? best : 0;
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  function rootSearch(b, p, depth, K, deadline) {
    var list = ranked(b, p, K), st = { n: 0, out: false }, best = list[0].i, bv = -2e9;
    for (var q = 0; q < list.length; q++) {
      var m = list[q].i; b[m] = p;
      var v = isWin(b, m, p) ? 1e9 : -search(b, 3 - p, depth - 1, -2e9, -bv, K, deadline, st);
      b[m] = 0; if (st.out) return { m: bv > -2e9 ? best : -1, v: bv, out: true };
      if (v > bv) { bv = v; best = m; }
    }
    return { m: best, v: bv, out: false };
  }

  /* ── 수 고르기 (lv 0~3, rnd = 0~1 난수 함수) ── */
  function choose(b0, p, lv, rnd) {
    rnd = rnd || Math.random; var b = b0.slice(), o = 3 - p, n = 0;
    for (var i = 0; i < NN; i++) if (b[i]) n++;
    if (n === 0) return idx(7, 7);
    if (n === 1 && lv >= 1) {   // 첫 응수 = 흑 돌 옆(대각 또는 곧은)
      var s = b.indexOf(1), r0 = (s / N) | 0, c0 = s % N, opts = [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [1, 0], [0, -1], [-1, 0]].filter(function (d) { return inb(r0 + d[0], c0 + d[1]); });
      var dd = opts[Math.floor(rnd() * Math.min(opts.length, lv >= 2 ? 4 : 8))]; return idx(r0 + dd[0], c0 + dd[1]);
    }
    var my5 = fiveSpot(b, p); if (my5 >= 0) return my5;          // 이기는 수(모든 단계)
    var op5 = fiveSpot(b, o);
    if (lv <= 1) {
      // 12-13 사장님 「보통 사람 상대 초급 약 55%·중급 60~65%」 — 넷(사)은 대부분 막고, 열린 삼은 가끔 놓치고, 바보 같은 수는 안 둠
      var P = lv === 0 ? { blk4: TUNE.b4[0], blk3: TUNE.b3[0], k: TUNE.k[0], pw: TUNE.pw[0], dw: TUNE.dw[0] } : { blk4: TUNE.b4[1], blk3: TUNE.b3[1], k: TUNE.k[1], pw: TUNE.pw[1], dw: TUNE.dw[1] };
      if (op5 >= 0 && rnd() < P.blk4) return op5;
      var Lr = ranked(b, p, 8, P.dw);
      if (Lr[0].at >= W4O) return Lr[0].i;                                     // 내 열린 4·4-3 은 놓치지 않음
      var th = Lr.filter(function (x) { return x.df >= W4O; });                 // 상대 열린 4·4-3 이 될 자리(열린 삼 막기)
      if (th.length && rnd() < P.blk3) return th[0].i;
      var pick = Math.floor(Math.pow(rnd(), P.pw) * Math.min(P.k, Lr.length)); return Lr[pick].i;
    }
    if (op5 >= 0) return op5;                                                   // 상대 5 막기
    if (lv === 3) return expert(b, p);
    var t0 = Date.now(), dl = t0 + (lv === 3 ? 2200 : 700);
    var w = vcf(b, p, lv === 3 ? 14 : 6, dl); if (w >= 0) return w;   // 내 연속 4 승리
    var L = ranked(b, p, lv === 3 ? 12 : 9, lv === 3 ? 1.1 : 0.9);
    if (L[0].at >= W4O) return L[0].i;                                  // 열린 4·4-4·4-3 만들기
    // 상대 열린 4(또는 4-3) 위협 막기는 탐색이 처리 · 상대 VCF 가 있으면 그 길을 끊는 수만 후보로
    if (lv === 3) {
      var ov = vcf(b, o, 12, Date.now() + 500);
      if (ov >= 0) {
        var safe = [], cl = ranked(b, p, 16);
        for (var q = 0; q < cl.length && Date.now() < dl + 600; q++) { var m = cl[q].i; b[m] = p; var still = fiveSpot(b, p) < 0 && vcf(b, o, 12, Date.now() + 150) >= 0; b[m] = 0; if (!still) safe.push(cl[q]); }
        if (safe.length) { if (safe.length === 1) return safe[0].i; L = safe.slice(0, 10); }
      }
      var best = L[0].i;
      for (var d = 2; d <= 6; d += 2) {   // 반복 심화 — 끝까지 다 본 깊이의 답만 씀(시간이 끊긴 반쪽 결과는 버림) · 지난 깊이 최선을 맨 앞에
        var r = rootSearchList(b, p, d, L, 10, dl); if (r.out) break; if (r.m >= 0) best = r.m; if (r.v >= 9e8 || r.v <= -9e8) break;
        L = [{ i: best }].concat(L.filter(function (x) { return x.i !== best; }));
      }
      return best;
    }
    var r2 = rootSearchList(b, p, 3, L, 8, dl); return r2.m >= 0 ? r2.m : L[0].i;
  }
  /* 12-13 전문가 — 한 수 최대 약 2.5초(VCF 0.35 · VCT 0.55 · 상대 위협 1.0 · 탐색 1.95 · 마지막 확인 2.45초까지) */
  function expert(b, p) { FAST = true; try { return expert0(b, p); } finally { FAST = false; } }
  function expert0(b, p) {
    var o = 3 - p, t0 = Date.now(), dl = t0 + 1950;
    var w = vcf(b, p, 14, t0 + 350); if (w >= 0) return w;                       // 내 연속 4 승리
    var L = ranked(b, p, 14, 1.1);
    if (L[0].at >= W4O) return L[0].i;                                            // 열린 4·4-4·4-3
    cands(b).forEach(function (i) {                                               // 상대 위협 칸(넷·열린 삼이 될 칸)은 반드시 후보에
      if (L.some(function (x) { return x.i === i; })) return;
      var df = cellScore(b, i, o); if (df >= W3O) L.push({ i: i, at: cellScore(b, i, p), df: df, s: df });
    });
    VTO = false; w = vct(b, p, 6, t0 + 550); if (w >= 0) return w;              // 내 넷·삼 섞은 승리
    var th = oppWins(b, o, 100);
    if (th !== 0) {   // 상대 승리 길이 있거나 모름 → 그 길을 끊는 수만
      var safe = [], unk = [], cl = ranked(b, p, 18);
      L.forEach(function (x) { if (!cl.some(function (y) { return y.i === x.i; })) cl.push(x); });
      for (var q = 0; q < cl.length && Date.now() < t0 + 1000; q++) {
        var m = cl[q].i; b[m] = p;
        var r = fiveSpot(b, p) >= 0 ? 0 : oppWins(b, o, 25);
        b[m] = 0; if (r === 0) safe.push(cl[q]); else if (r < 0) unk.push(cl[q]);
      }
      var pool = safe.length ? safe : unk;   // 시간 끊긴 판정은 「안전」 아님 — 확실히 안전한 수가 없을 때만 씀
      if (pool.length === 1 && safe.length) return pool[0].i;
      if (pool.length) L = pool.slice(0, 12);
    }
    if (L.length > 14) L = L.slice(0, 14);
    var best = L[0].i;
    for (var d = 1; d <= 9; d++) {   // 반복 심화 1수씩 — 끝까지 다 본 깊이의 답만 씀 · 지난 깊이 최선을 맨 앞에
      var rr = rootSearchList(b, p, d, L, 10, dl, true); if (rr.out) break; if (rr.m >= 0) best = rr.m; if (rr.v >= 9e8 || rr.v <= -9e8) break;
      L = [{ i: best }].concat(L.filter(function (x) { return x.i !== best; }));
    }
    // 12-13 마지막 확인 — 고른 수를 두면 상대에게 연속 4 승리(VCF)가 생기는지 보고, 생기면 다음 후보로(남은 시간 안에서)
    var C = [best].concat(L.map(function (x) { return x.i; }).filter(function (i) { return i !== best; }));
    for (var c = 0; c < C.length && Date.now() < t0 + 2450; c++) {
      var mm = C[c]; b[mm] = p; var bad = fiveSpot(b, p) < 0 && vcf(b, o, 14, Math.min(Date.now() + 120, t0 + 2450)) >= 0; b[mm] = 0;
      if (!bad) return mm;
    }
    return best;
  }
  function rootSearchList(b, p, depth, list, K, deadline, ex) {
    var st = { n: 0, out: false, ex: !!ex }, best = -1, bv = -2e9;
    for (var q = 0; q < list.length; q++) {
      var m = list[q].i; b[m] = p;
      var v = isWin(b, m, p) ? 1e9 : -search(b, 3 - p, depth - 1, -2e9, -bv, K, deadline, st);
      b[m] = 0; if (st.out) break;
      if (v > bv) { bv = v; best = m; }
    }
    return { m: best, v: bv, out: st.out };
  }

  var GE = { TUNE: TUNE, N: N, NN: NN, isWin: isWin, winLine: winLine, choose: choose, cellScore: cellScore, vcf: vcf, ranked: ranked };
  root.GE = GE;
  if (typeof module !== "undefined" && module.exports) module.exports = GE;
  /* 웹워커로 불렸을 때: {b, p, lv, id} → {i, id} */
  if (typeof importScripts === "function" && typeof document === "undefined") {
    root.onmessage = function (e) { var d = e.data || {}; var i = choose(d.b, d.p, d.lv); root.postMessage({ i: i, id: d.id }); };
  }
})(typeof self !== "undefined" ? self : this);
