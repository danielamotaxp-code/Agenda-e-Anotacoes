/* Agenda Jurídica — site estático. Dados em data/*.json, atualizados pelo Claude via GitHub. */
(function () {
  'use strict';
  var BASE = ['CUL', 'TEO', 'HIST', 'CID', 'DHF', 'LAB', 'FIL', 'SOC', 'LIB'];
  var ORDER = BASE.slice();
  var STATUS = { 'confirmada': 'Confirmada', 'prevista': 'Prevista', 'a-confirmar': 'A confirmar', 'a-definir': 'A definir' };
  var SECOES = [
    ['provas', 'Provas'], ['atividades', 'Atividades Avaliativas'], ['trabalhos', 'Trabalhos'],
    ['extensao', 'Trabalhos de Extensão'], ['seminarios', 'Seminários'], ['estudos', 'Estudos Dirigidos'],
    ['globais', 'Avaliações Globais'], ['reavaliacoes', 'Reavaliações']
  ];
  var WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var S = { agenda: null, disc: [], notes: {}, cal: null, calSel: null, tab: {}, fc: {}, q: '' };
  var app = document.getElementById('app');

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function LSget(k, d) { try { var v = localStorage.getItem('aj:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function LSset(k, v) { try { localStorage.setItem('aj:' + k, JSON.stringify(v)); } catch (e) { } }
  function pd(s) { if (!s) return null; var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function addD(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function dm(s) { var d = pd(s); return d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '—'; }
  function dmy(s) { var d = pd(s); return d ? dm(s) + '/' + d.getFullYear() : '—'; }
  function wd(s) { var d = pd(s); return d ? WD[d.getDay()] : ''; }
  function days(s) { var d = pd(s); return d ? Math.round((d - today()) / 864e5) : null; }
  function endOf(e) { return e.fim || e.data; }
  function isPast(e) { return e.data && pd(endOf(e)) < today(); }
  function cvar(sig) { return 'var(--' + sig + ',var(--navy))'; }
  function discInfo(sig) { for (var i = 0; i < S.disc.length; i++) if (S.disc[i].sigla === sig) return S.disc[i]; return { sigla: sig, nome: '', professor: '' }; }
  function sigChip(sig) { return '<span class="sig" style="--c:' + cvar(sig) + '">' + esc(sig) + '</span>'; }
  function byDate(a, b) { var x = a.data || '9999', y = b.data || '9999'; return x < y ? -1 : x > y ? 1 : ORDER.indexOf(a.disc) - ORDER.indexOf(b.disc); }
  function evs() { return ((S.agenda && S.agenda.eventos) || []).filter(function (e) { return ORDER.indexOf(e.disc) >= 0; }); }
  function semList() { return S.sems || [{ id: 1, nome: '1º semestre', status: 'atual' }]; }
  function semInfo(id) { return semList().filter(function (x) { return x.id === id; })[0] || { id: id, nome: id + 'º semestre' }; }
  function setSem(id) {
    S.sem = id; LSset('sem', id);
    var ds = S.allDisc.filter(function (d) { return (d.semestre || 1) === id; });
    ORDER = ds.map(function (d) { return d.sigla; }).sort(function (a, b) { var x = BASE.indexOf(a), y = BASE.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    var sm = document.getElementById('brand-sem'); if (sm) sm.textContent = 'Turma PUC Minas · ' + semInfo(id).nome;
  }
  function stPill(e) {
    var d = days(e.data);
    if (e.status === 'confirmada' && d !== null && d >= 0 && d <= 3) return '<span class="pill st-soon">' + (d === 0 ? 'hoje' : d === 1 ? 'amanhã' : 'em ' + d + ' dias') + '</span>';
    return '<span class="pill st-' + esc(e.status) + '">' + esc(STATUS[e.status] || e.status) + '</span>';
  }
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
  /* Markdown próprio (sem dependências): títulos, listas, citações, tabelas, **negrito**, *itálico*, ==marca-texto==, links. */
  var CALL = { conceito: 'Conceito', atencao: 'Atenção', dica: 'Dica de prova', lei: 'Na lei', exemplo: 'Exemplo', autor: 'Autor e obra', resumo: 'Em resumo', pergunta: 'Pergunta para pensar', citacao: 'Citação', obra: 'Resumo da obra' };
  var ICO = { conceito: '◆', atencao: '!', dica: '★', lei: '§', exemplo: '→', autor: '✎', resumo: '≡', pergunta: '?', citacao: '❝', obra: '📖' };
  function inl(s) {
    return esc(s)
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/==([^=]+)==/g, '<mark>$1</mark>')
      .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function md(src) {
    var L = String(src || '').replace(/\r/g, '').split('\n'), out = [], i = 0;
    function cells(l) { return l.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); }
    while (i < L.length) {
      var l = L[i];
      if (!l.trim()) { i++; continue; }
      var h = l.match(/^(#{1,6})\s+(.*)$/);
      if (h) { var n = h[1].length; out.push(n <= 2 ? '<h3 class="h-big">' + inl(h[2]) + '</h3>' : n === 3 ? '<h3>' + inl(h[2]) + '</h3>' : '<h4>' + inl(h[2]) + '</h4>'); i++; continue; }
      if (/^\s*\|/.test(l) && L[i + 1] && /^\s*\|?\s*:?-{2,}/.test(L[i + 1])) {
        var head = cells(l), body = []; i += 2;
        while (i < L.length && /^\s*\|/.test(L[i])) { body.push(cells(L[i])); i++; }
        out.push('<div class="tbl"><table><thead><tr>' + head.map(function (c) { return '<th>' + inl(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          body.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inl(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>');
        continue;
      }
      if (/^>\s?/.test(l)) {
        var q = []; while (i < L.length && /^>\s?/.test(L[i])) { q.push(L[i].replace(/^>\s?/, '')); i++; }
        var co = q[0].match(/^\[!(\w+)\]\s*(.*)$/);
        if (co) {
          var k = co[1].toLowerCase(), lab = CALL[k] || co[1];
          q.shift();
          out.push('<div class="callout co-' + esc(k) + '"><div class="co-h"><span class="co-i" aria-hidden="true">' + (ICO[k] || '•') + '</span>' + esc(lab) + (co[2] ? ': ' + inl(co[2]) : '') + '</div><div class="co-b">' + md(q.join('\n')) + '</div></div>');
        } else out.push('<blockquote>' + md(q.join('\n')) + '</blockquote>');
        continue;
      }
      var lm = l.match(/^(\s*)([-*]|\d+\.)\s+/);
      if (lm) {
        var ord = /\d/.test(lm[2]), items = [];
        while (i < L.length) {
          var m = L[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          if (m && m[1].length < 2) { items.push(m[3]); i++; }
          else if (m && items.length) { items[items.length - 1] += '\n' + L[i].trim(); i++; }
          else if (L[i].trim() && /^\s{2,}/.test(L[i]) && items.length) { items[items.length - 1] += ' ' + L[i].trim(); i++; }
          else break;
        }
        out.push((ord ? '<ol>' : '<ul>') + items.map(function (it) {
          var parts = it.split('\n'), first = inl(parts.shift());
          var sub = parts.length ? '<ul>' + parts.map(function (p) { return '<li>' + inl(p.replace(/^([-*]|\d+\.)\s+/, '')) + '</li>'; }).join('') + '</ul>' : '';
          return '<li>' + first + sub + '</li>';
        }).join('') + (ord ? '</ol>' : '</ul>'));
        continue;
      }
      var p = [];
      while (i < L.length && L[i].trim() && !/^(#{1,6}\s|>|\s*([-*]|\d+\.)\s|\s*\|)/.test(L[i])) { p.push(L[i].trim()); i++; }
      if (!p.length) { p.push(L[i].trim()); i++; }
      out.push('<p>' + inl(p.join(' ')) + '</p>');
    }
    return out.join('');
  }
  function rowHTML(e, opts) {
    opts = opts || {};
    var date = e.data ? (e.fim ? dm(e.data) + '–' + dm(e.fim) : dm(e.data)) : '—';
    var sub = e.data ? (e.fim ? 'período' : wd(e.data)) : 'sem data';
    var extra = [];
    if (e.detalhes) extra.push(esc(e.detalhes));
    if (e.grupo) extra.push(esc(e.grupo));
    var inner = '<div class="d">' + date + '<small>' + sub + '</small></div>' +
      (opts.noSig ? '<span></span>' : sigChip(e.disc)) +
      '<div class="t"><b>' + esc(e.titulo) + '</b>' + (extra.length ? '<p>' + extra.join(' · ') + '</p>' : '') + '</div>' +
      '<div class="meta">' + stPill(e) + (e.pontos ? '<span class="pts">' + esc(e.pontos) + '</span>' : '') + '</div>';
    return '<details class="row-x' + (isPast(e) && !opts.noDim ? ' dim' : '') + '" style="--c:' + cvar(e.disc) + '"><summary class="row">' + inner + '<svg class="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg></summary>' + evBody(e) + '</details>';
  }
  function evBody(e) {
    var d = discInfo(e.disc), h = '<div class="evd">';
    h += '<div class="evd-meta"><span><b>Disciplina:</b> ' + esc(d.nome || e.disc) + '</span>' +
      '<span><b>Data:</b> ' + (e.data ? dmy(e.data) + ' (' + wd(e.data) + ')' + (e.fim ? ' a ' + dmy(e.fim) : '') : 'a definir') + '</span>' +
      '<span><b>Valor:</b> ' + (e.pontos ? esc(e.pontos) : 'não informado') + '</span>' +
      '<span><b>Situação:</b> ' + esc(STATUS[e.status] || e.status) + '</span></div>';
    h += '<p style="margin:0 0 8px"><a class="btn sm" href="#/agenda/editar/' + esc(e.id) + '">✎ Editar este item</a></p>';
    if (e.descricao_md) h += '<div class="prose">' + md(e.descricao_md) + '</div>';
    else h += '<p class="muted">Sem orientações publicadas ainda. ' + (e.detalhes ? esc(e.detalhes) : '') + '</p>';
    var links = (e.arquivos || []).slice();
    if (e.canvas) links.unshift({ titulo: 'Abrir a tarefa no Canvas', url: e.canvas, canvas: 1 });
    if (links.length) h += '<div class="evd-files"><b>Arquivos e links</b>' + links.map(function (a) { return '<a target="_blank" rel="noopener" href="' + esc(a.url) + '">' + esc(a.titulo) + ' ↗</a>'; }).join('') + '</div>';
    var rsL = resList().filter(function (r) { return r.evento === e.id; }), pdL = arqList().filter(function (a) { return a.evento === e.id; });
    var fL = pdL.filter(function (a) { return a.tipo !== 'resumo'; });
    if (fL.length) h += '<div class="evd-arqs"><b>Arquivos desta atividade</b><div class="card mats">' + fL.map(function (a) { return arqRow(a); }).join('') + '</div></div>';
    if (rsL.length || pdL.length) h += '<div class="evd-files"><b>Para estudar</b>' + rsL.map(function (r, i) { return '<a href="#/resumos/' + esc(r.id) + '">' + (i ? esc(r.titulo) : 'Resumo desta avaliação') + ' →</a>'; }).join('') +
      pdL.filter(function (a) { return a.tipo === 'resumo'; }).map(function (a) { return '<a href="#/arquivo/' + esc(a.id) + '">📝 ' + esc(a.titulo) + '</a>'; }).join('') +
      '<a href="#/anotacoes/' + e.disc.toLowerCase() + '/revisao">Questões de revisão →</a></div>';
    return h + '</div>';
  }
  function rows(list, opts) { return list.length ? '<div class="card rows">' + list.map(function (e) { return rowHTML(e, opts); }).join('') + '</div>' : '<div class="card empty">Nada por aqui.</div>'; }

  /* ---------- dados ---------- */
  function getJSON(path) {
    var v = Math.floor(Date.now() / 60000);
    return fetch(path + '?v=' + v, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function loadNotes(sig) {
    if (!S.notes[sig]) S.notes[sig] = { anotacoes: [], questoes: [] };
    return Promise.resolve(S.notes[sig]);
  }

  /* ---------- acesso da turma (conteúdo criptografado) ---------- */
  function b64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function toB64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function derive(user, pass, pkg) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(user.trim().toLowerCase() + ':' + pass), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(pkg.salt), iterations: pkg.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt', 'encrypt']); });
  }
  function open(key, pkg) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(pkg.iv) }, key, b64(pkg.data))
      .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }
  function usar(bundle) {
    S.agenda = bundle.agenda; applyPending(); loadEdicoes(); fetchUps(); S.disc = (bundle.disciplinas && bundle.disciplinas.disciplinas) || [];
    S.allDisc = S.disc; S.sems = (bundle.disciplinas && bundle.disciplinas.semestres) || null;
    var cur = semList().filter(function (x) { return x.status === 'atual'; })[0];
    setSem(LSget('sem', cur ? cur.id : 1));
    S.notes = bundle.anotacoes || {};
    S.mat = bundle.materiais || null;
    S.res = bundle.resumos || null;
    S.arq = bundle.arquivos || null;
    S.pc = bundle.calendario || null;
    S.pcs = bundle.calendarios || null;
    document.body.classList.remove('locked');
    var fu = document.getElementById('foot-upd');
    if (fu) fu.innerHTML = 'Agenda atualizada em ' + dmy(S.agenda.atualizadoEm) + '. <button class="linkbtn" data-act="sair">Sair deste aparelho</button>';
    render();
  }
  function loginView(msg) {
    document.body.classList.add('locked');
    app.innerHTML = '<div class="page login"><form class="card loginbox" id="login" autocomplete="on">' +
      '<span class="eyebrow">Acesso da turma</span><h1>Direito</h1><p class="lead">Agenda, anotações e materiais exclusivos da turma. Entre com o acesso divulgado no grupo.</p>' +
      (msg ? '<p class="err" role="alert">' + esc(msg) + '</p>' : '') +
      '<label>Usuário<input class="input" id="lg-user" name="username" autocomplete="username" required value="Direito"></label>' +
      '<label>Senha<input class="input" id="lg-pass" name="password" type="password" autocomplete="current-password" required></label>' +
      '<label class="chk"><input type="checkbox" id="lg-rem" checked> Lembrar neste aparelho</label>' +
      '<button class="btn primary" type="submit" id="lg-btn">Entrar</button></form></div>';
    var p = document.getElementById('lg-pass'); if (p) p.focus();
  }
  var PKG = null;
  function iniciar() {
    getJSON('data/conteudo.json').then(function (pkg) {
      PKG = pkg;
      var saved = LSget('key', null);
      if (!saved) return loginView();
      crypto.subtle.importKey('raw', b64(saved), { name: 'AES-GCM' }, true, ['decrypt', 'encrypt'])
        .then(function (k) { S.key = k; return open(k, pkg); })
        .then(usar, function () { try { localStorage.removeItem('aj:key'); } catch (e) { } loginView('O acesso mudou. Entre de novo com a senha atual.'); });
    }).catch(function () {
      app.innerHTML = '<div class="page"><div class="card empty">Não foi possível carregar a agenda agora. Recarregue a página em instantes.</div></div>';
    });
  }
  document.addEventListener('submit', function (ev) {
    if (ev.target.id !== 'login') return;
    ev.preventDefault();
    var u = document.getElementById('lg-user').value, pw = document.getElementById('lg-pass').value, rem = document.getElementById('lg-rem').checked;
    var btn = document.getElementById('lg-btn'); btn.disabled = true; btn.textContent = 'Entrando…';
    var key;
    derive(u, pw, PKG).then(function (k) { key = k; S.key = k; return open(k, PKG); }).then(function (bundle) {
      if (rem) crypto.subtle.exportKey('raw', key).then(function (raw) { LSset('key', toB64(raw)); });
      usar(bundle);
    }, function () { loginView('Usuário ou senha incorretos.'); });
  });

  /* ---------- visão geral ---------- */
  function vHome() {
    var t = today(), wEnd = addD(t, 6), E = evs();
    var future = E.filter(function (e) { return e.data && !isPast(e); }).sort(byDate);
    var week = future.filter(function (e) { return pd(e.data) <= wEnd; });
    var provas = future.filter(function (e) { return e.secao === 'provas'; });
    var globais = E.filter(function (e) { return e.secao === 'globais'; });
    var tbd = E.filter(function (e) { return !e.data; });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Agenda · Visão geral</span><h1>Agenda da turma</h1><hr class="rule"><p class="lead">Hoje é ' + WD[t.getDay()] + ', ' + dmy(iso(t)) + '. Prazos, provas e avaliações de todas as disciplinas.</p></div>';
    h += '<div class="stats">' + [[provas.length, 'provas datadas a fazer'], [globais.length, 'avaliações globais'], [week.length, 'itens nos próximos 7 dias'], [tbd.length, 'itens a definir']].map(function (s) { return '<div class="card stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') + '</div>';
    h += '<section><h2>Próximos 7 dias</h2>' + rows(week) + '</section>';
    h += '<section><div class="bar" style="justify-content:space-between"><h2>Próximos prazos</h2><button class="btn" data-act="ics"><svg viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/></svg>Exportar calendário (.ics)</button></div>' + rows(future.slice(0, 12)) + '</section></div>';
    return h;
  }

  /* ---------- editor da agenda (grava no repositório privado via GitHub) ---------- */
  var GHPUB = 'danielamotaxp-code/Agenda-e-Anotacoes';
  var TIPOS = [['prova', 'Prova'], ['atividade', 'Atividade'], ['entrega', 'Entrega'], ['seminario', 'Seminário'], ['apresentacao', 'Apresentação'], ['visita', 'Visita'], ['global', 'Avaliação global'], ['reavaliacao', 'Reavaliação'], ['publicacao', 'Publicação']];
  var EDF = ['id', 'disc', 'tipo', 'status', 'secao', 'titulo', 'detalhes', 'pontos', 'data', 'fim', 'grupo', 'vinculo', 'descricao_md', 'arquivos', 'canvas'];
  function applyOp(list, o) {
    var i = -1; for (var k = 0; k < list.length; k++) if (list[k].id === (o.ev ? o.ev.id : o.id)) { i = k; break; }
    if (o.op === 'del') { if (i >= 0) list.splice(i, 1); return; }
    if (i >= 0) list[i] = o.ev; else list.push(o.ev);
  }
  function streamBytes(u8, T) { return new Response(new Blob([u8]).stream().pipeThrough(T)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  // edição = op JSON comprimida e criptografada com a chave da turma; o texto público é só ruído
  function sealOp(o) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return streamBytes(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw'))
      .then(function (z) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, S.key, z); })
      .then(function (ct) { var all = new Uint8Array(12 + ct.byteLength); all.set(iv, 0); all.set(new Uint8Array(ct), 12); return toB64(all); });
  }
  function openOp(b) {
    var all = b64(b);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, S.key, all.subarray(12))
      .then(function (z) { return streamBytes(new Uint8Array(z), new DecompressionStream('deflate-raw')); })
      .then(function (u) { return JSON.parse(new TextDecoder().decode(u)); });
  }
  function loadEdicoes() {
    if (!S.key || !window.DecompressionStream) return;
    getJSON('data/edicoes.json').then(function (E) {
      var done = (S.agenda && S.agenda.edicoesAplicadas) || [];
      var L = (E.ops || []).filter(function (x) { return done.indexOf(x.n) < 0; });
      return Promise.all(L.map(function (x) { return openOp(x.c).catch(function () { return null; }); })).then(function (ops) {
        var n = 0; ops.forEach(function (o) { if (o && (o.ev || o.id)) { applyOp(S.agenda.eventos, o); n++; } });
        if (n) render();
      });
    }).catch(function () { });
  }
  function pendList() { var P = LSget('pend', []), now = Date.now(); return P.filter(function (p) { return now - p.ts < 20 * 60000; }); }
  function applyPending() { if (!S.agenda) return; var P = pendList(); LSset('pend', P); P.forEach(function (p) { applyOp(S.agenda.eventos, p); }); }
  function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30); }
  function opt(list, v) { return list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function vEditor(id) {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Agenda · editar</span><h1>Editar a agenda</h1><hr class="rule"><p class="lead">Crie itens novos ou corrija os existentes (por exemplo, trocar "data a definir" pela data certa).</p></div>' +
      '<div class="card ed-how"><b>Como funciona:</b> ao salvar, abre uma aba do GitHub com a alteração já preenchida (em código, ninguém lê). Clique em <b>Create</b> (ou "Submit new issue") e pronto: em cerca de 2 minutos a mudança aparece no site para a turma. Só a conta dona do site consegue publicar; se o GitHub pedir login, entre na sua conta.</div>';
    if (id) return h + edForm(id === 'novo' ? null : evs().filter(function (e) { return e.id === id; })[0]) + '</div>';
    var P = pendList();
    if (P.length) h += '<div class="card ed-pend"><b>Publicando…</b> ' + P.length + ' alteração(ões) enviada(s) nos últimos minutos. Já aparecem aqui para você; para a turma, aparecem uns 2 minutos depois de você clicar em <b>Create</b> no GitHub.</div>';
    h += '<div class="bar"><a class="btn primary" href="#/agenda/editar/novo">+ Novo item</a><input id="ed-q" class="inp" type="search" placeholder="Buscar item para editar" value="' + esc(S.edq || '') + '" style="flex:1;min-width:0"></div>';
    var L = evs().slice().sort(function (a, b) { return (a.data || '9999') < (b.data || '9999') ? -1 : 1; });
    var q = (S.edq || '').toLowerCase();
    if (q) L = L.filter(function (e) { return (e.disc + ' ' + e.titulo + ' ' + (e.detalhes || '')).toLowerCase().indexOf(q) >= 0; });
    var semData = L.filter(function (e) { return !e.data || e.status === 'a-definir' || e.status === 'a-confirmar'; });
    function rowE(e) { return '<a class="mat ed-row" href="#/agenda/editar/' + esc(e.id) + '"><span class="mat-t">' + esc(e.disc) + '</span><span class="mat-n">' + esc(e.titulo) + '<small class="mt">' + (e.data ? dmy(e.data) + (e.fim ? ' a ' + dmy(e.fim) : '') : 'sem data') + ' · ' + esc(STATUS[e.status] || e.status) + (e.pontos ? ' · ' + esc(e.pontos) : '') + '</small></span><span class="mat-go">Editar ›</span></a>'; }
    if (semData.length && !q) h += '<section class="unit"><h3>Sem data ou a confirmar</h3><div class="card mats">' + semData.map(rowE).join('') + '</div></section>';
    h += '<section class="unit"><h3>Todos os itens</h3><div class="card mats">' + L.map(rowE).join('') + '</div></section>';
    return h + '</div>';
  }
  function edForm(e) {
    var n = !e; e = e || { disc: ORDER[0], tipo: 'atividade', status: 'confirmada', secao: 'atividades', arquivos: [] };
    var h = '<form class="card ed-form" id="ed-form" data-id="' + esc(e.id || '') + '"><h3>' + (n ? 'Novo item' : 'Editar: ' + esc(e.titulo)) + '</h3><div class="ed-grid">' +
      '<label>Disciplina<select name="disc">' + opt(ORDER.map(function (s) { return [s, s + ' · ' + (discInfo(s).nome || '')]; }), e.disc) + '</select></label>' +
      '<label>Categoria na agenda<select name="secao">' + opt(SECOES, e.secao) + '</select></label>' +
      '<label class="full">Título<input class="inp" name="titulo" required value="' + esc(e.titulo || '') + '" placeholder="Ex.: Entrega do Estudo Dirigido 3"></label>' +
      '<label>Data<input class="inp" type="date" name="data" value="' + esc(e.data || '') + '"></label>' +
      '<label>Até (se for um período)<input class="inp" type="date" name="fim" value="' + esc(e.fim || '') + '"></label>' +
      '<label>Situação<select name="status">' + opt([['confirmada', 'Confirmada'], ['prevista', 'Prevista'], ['a-confirmar', 'A confirmar'], ['a-definir', 'A definir (sem data)']], e.status) + '</select></label>' +
      '<label>Tipo<select name="tipo">' + opt(TIPOS, e.tipo) + '</select></label>' +
      '<label>Valor<input class="inp" name="pontos" value="' + esc(e.pontos || '') + '" placeholder="Ex.: 10 pts"></label>' +
      '<label>Grupo / observação curta<input class="inp" name="grupo" value="' + esc(e.grupo || '') + '" placeholder="Opcional"></label>' +
      '<label class="full">Resumo (aparece na lista)<input class="inp" name="detalhes" value="' + esc(e.detalhes || '') + '" placeholder="Ex.: Entregar manuscrito no início da aula."></label>' +
      '<label class="full">Orientações completas <small>(pode usar **negrito** e listas com -)</small><textarea class="inp" name="descricao_md" rows="7">' + esc(e.descricao_md || '') + '</textarea></label>' +
      '<label class="full">Link da tarefa no Canvas<input class="inp" name="canvas" value="' + esc(e.canvas || '') + '" placeholder="Opcional"></label>' +
      '</div><div class="bar"><button class="btn primary" type="submit">' + (n ? 'Criar item' : 'Salvar alterações') + '</button><a class="btn" href="#/agenda/editar">Cancelar</a>' + (n ? '' : '<span style="flex:1"></span><button class="btn bad" type="button" data-ed="del">Excluir item</button>') + '</div><p class="muted ed-msg" id="ed-msg"></p></form>';
    return h;
  }
  function edSubmit(form) {
    var f = new FormData(form), id = form.dataset.id, old = id ? evs().filter(function (e) { return e.id === id; })[0] : null;
    var ev = old ? JSON.parse(JSON.stringify(old)) : {}; if (!old) EDF.forEach(function (k) { ev[k] = k === 'arquivos' ? [] : null; });
    ['disc', 'secao', 'titulo', 'status', 'tipo', 'pontos', 'grupo', 'detalhes', 'descricao_md', 'canvas', 'data', 'fim'].forEach(function (k) { var v = (f.get(k) || '').trim(); ev[k] = v === '' ? null : v; });
    if (!ev.titulo) return;
    if (ev.data && ev.status === 'a-definir') ev.status = 'confirmada';
    if (!ev.data) { ev.fim = null; if (ev.status === 'confirmada') ev.status = 'a-definir'; }
    if (ev.fim && ev.data && ev.fim < ev.data) { document.getElementById('ed-msg').textContent = 'A data final não pode ser antes da inicial.'; return; }
    if (!ev.id) ev.id = ev.disc.toLowerCase() + '-' + slug(ev.titulo) + '-' + Date.now().toString(36).slice(-4);
    edSend({ op: 'set', ev: ev, ts: Date.now() }, (old ? 'Agenda (site): edita ' : 'Agenda (site): novo item ') + ev.disc + ' · ' + ev.titulo);
  }
  function edSend(o, msg) {
    var m = document.getElementById('ed-msg'); if (m) m.textContent = 'Preparando…';
    sealOp(o).then(function (c) {
      var body = 'Edição criptografada da agenda (não edite este texto).\n\n```\nAGENDA-EDIT-v1\n' + c + '\n```';
      var url = 'https://github.com/' + GHPUB + '/issues/new?title=' + encodeURIComponent('Edição da agenda') + '&body=' + encodeURIComponent(body);
      if (url.length > 7800) { if (m) m.textContent = 'O texto ficou longo demais para enviar de uma vez. Encurte as orientações e tente de novo.'; return; }
      var P = pendList(); P.push(o); LSset('pend', P); applyOp(S.agenda.eventos, o);
      var f = document.getElementById('ed-form');
      f.innerHTML = '<h3>Falta só um clique</h3><p>A alteração está pronta. Toque no botão abaixo: abre o GitHub com tudo preenchido. Lá, clique em <b>Create</b> (ou "Submit new issue"). Em cerca de 2 minutos aparece no site para a turma.</p><div class="bar"><a class="btn primary" id="ed-go" target="_blank" rel="noopener" href="' + esc(url) + '">Abrir o GitHub e publicar</a><a class="btn" href="#/agenda/editar">Voltar à lista</a></div><p class="muted" style="font-size:13px">Neste aparelho a mudança já aparece. Se o GitHub pedir login, entre na sua conta (a dona do site).</p>';
    }, function () { if (m) m.textContent = 'Não foi possível preparar a edição. Saia e entre de novo no site com a senha da turma.'; });
  }



  /* ---------- calendário PUC Minas ---------- */
  var PCT = { feriado: 'Feriado / sem aula', recesso: 'Recesso dos professores', letivo: 'Início e fim de semestre, prazos', evento: 'Evento da PUC' };
  // calendário do ano ligado ao semestre escolhido (semestres[].calendario); sem isso, o calendário original
  function pcCal() { var a = semInfo(S.sem).calendario; return (a && S.pcs && S.pcs[a]) || S.pc; }
  function pcList() { var c = pcCal(); return (c && c.eventos) || []; }
  function pcOn(dI) { return pcList().filter(function (e) { return dI >= e.data && dI <= (e.fim || e.data); }); }
  function pcData(e) { return e.fim ? dm(e.data) + ' a ' + dm(e.fim) : dm(e.data); }
  function pcBanner() {
    var c = pcCal();
    if (!c) return '';
    var tI = iso(today());
    var prox = pcList().filter(function (e) { return (e.fim || e.data) >= tI && e.tipo !== 'recesso'; }).slice(0, 4);
    return '<a class="card pc-banner" href="#/puc"><div><span class="eyebrow">Em destaque</span><h2>' + esc(c.titulo) + '</h2><p>Feriados, recessos, início e fim de semestre.</p></div><ul>' +
      (prox.length ? prox.map(function (e) { return '<li class="pc-' + e.tipo + '"><b>' + pcData(e) + '</b> ' + esc(e.titulo) + '</li>'; }).join('') : '<li>Calendário do ano encerrado.</li>') +
      '</ul><span class="go">Ver o calendário do ano →</span></a>';
  }
  function vPuc() {
    var c = pcCal();
    if (!c) return '<div class="page"><div class="card empty">Calendário ainda não publicado.</div></div>';
    var tI = iso(today()), byM = {};
    pcList().forEach(function (e) { var m = +e.data.slice(5, 7) - 1; (byM[m] = byM[m] || []).push(e); });
    var h = '<div class="page"><div class="head"><span class="eyebrow">PUC Minas · ' + c.ano + '</span><h1>Calendário acadêmico</h1><hr class="rule"><p class="lead">' + esc(c.obs || '') + '</p>' +
      '<div class="bar">' + (S.pc && c.ano === S.pc.ano && arqInfo('cronograma-globais-1sem') ? '<button class="btn primary" data-arq="cronograma-globais-1sem">Cronograma de globais 1° semestre (PDF)</button>' : '') + '<a class="btn primary" href="' + esc(c.fonte) + '" target="_blank" rel="noopener">Abrir o PDF oficial da PUC</a><a class="btn" href="' + esc(c.pagina) + '" target="_blank" rel="noopener">Página do calendário</a></div></div>';
    h += '<div class="legend pc-legend">' + Object.keys(PCT).map(function (k) { return '<span class="pc-' + k + '"><i></i>' + PCT[k] + '</span>'; }).join('') + '</div>';
    h += '<div class="pc-grid">';
    for (var m = 0; m < 12; m++) {
      var L = byM[m] || [];
      h += '<section class="card pc-mes' + ((c.ano + '-' + String(m + 1).padStart(2, '0')) === tI.slice(0, 7) ? ' atual' : '') + '"><h3>' + MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + '</h3><ul>' +
        (L.length ? L.map(function (e) { var past = (e.fim || e.data) < tI; return '<li class="pc-' + e.tipo + (past ? ' past' : '') + '"><b>' + pcData(e) + '</b><span>' + esc(e.titulo) + '</span></li>'; }).join('') : '<li class="vazio">Sem datas especiais.</li>') + '</ul></section>';
    }
    return h + '</div></div>';
  }

  /* ---------- início: os três espaços ---------- */
  function countMat(sig) {
    var M = S.mat && S.mat.disciplinas && S.mat.disciplinas[sig];
    return M ? M.modulos.reduce(function (a, m) { return a + m.itens.filter(function (i) { return i.tipo !== 'H'; }).length; }, 0) : 0;
  }
  function vInicio() {
    var t = today(), next = evs().filter(function (e) { return e.data && !isPast(e); }).sort(byDate).slice(0, 3);
    var nNotas = 0, nPerg = 0, nMat = 0;
    ORDER.forEach(function (s) { var d = discInfo(s); nNotas += d.notas || 0; nPerg += d.perguntas || 0; nMat += countMat(s); });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Turma de Direito · PUC Minas</span><h1>Direito</h1><hr class="rule"><p class="lead">Hoje é ' + WD[t.getDay()] + ', ' + dmy(iso(t)) + '. Escolha o semestre e um dos espaços.</p></div>' + semBar();
    if (!ORDER.length) return h + pcBanner() + '<div class="card empty sem-empty"><h2>' + esc(semInfo(S.sem).nome) + '</h2><p>Este semestre ainda não começou. Quando as disciplinas chegarem, vamos programar juntos a agenda, as anotações, os resumos e os materiais deste semestre.</p><button class="btn primary" data-sem="' + (semList().filter(function (x) { return x.status === 'atual'; })[0] || { id: 1 }).id + '">Voltar ao semestre atual</button></div></div>';
    h += pcBanner();
    h += '<div class="spaces">';
    h += '<a class="card space sp-agenda" href="#/agenda"><span class="eyebrow">Espaço 1</span><h2>Agenda</h2><p>Calendário, provas, trabalhos, avaliações globais e avisos para o WhatsApp.</p><ul>' +
      (next.length ? next.map(function (e) { return '<li><b>' + dm(e.data) + '</b> ' + esc(e.disc) + ' · ' + esc(e.titulo) + '</li>'; }).join('') : '<li>Nenhum prazo próximo.</li>') + '</ul><span class="go">Abrir a agenda →</span></a>';
    h += '<a class="card space sp-notes" href="#/anotacoes"><span class="eyebrow">Espaço 2</span><h2>Anotações</h2><p>Resumos das aulas por disciplina e perguntas de revisão para as provas.</p><ul><li><b>' + nNotas + '</b> anotações</li><li><b>' + nPerg + '</b> perguntas de revisão</li></ul><span class="go">Abrir o caderno →</span></a>';
    var R = resList().slice().sort(resSort).filter(function (r) { var d = resDate(r); return d && pd(d) >= today(); }).slice(0, 3);
    h += '<a class="card space sp-res" href="#/resumos"><span class="eyebrow">Espaço 3</span><h2>Resumos para provas</h2><p>Um resumo por avaliação e os resumos do ano para as globais.</p><ul>' +
      (R.length ? R.map(function (r) { return '<li><b>' + dm(resDate(r)) + '</b> ' + esc(r.disc) + ' · ' + esc(r.titulo) + '</li>'; }).join('') : '<li>' + resList().length + ' resumos</li>') + '</ul><span class="go">Abrir os resumos →</span></a>';
    h += '<a class="card space sp-mat" href="#/materiais"><span class="eyebrow">Espaço 4</span><h2>Materiais do Canvas</h2><p>Os módulos de cada disciplina com os arquivos para abrir e baixar aqui; vídeos e tarefas abrem no Canvas.</p><ul><li><b>' + nMat + '</b> itens em ' + ORDER.length + ' disciplinas</li>' + (S.mat ? '<li>Atualizado em ' + dmy(S.mat.atualizadoEm) + '</li>' : '') + '</ul><span class="go">Abrir os materiais →</span></a>';
    h += '<a class="card space sp-mat" href="#/biblioteca"><span class="eyebrow">Espaço 5</span><h2>Biblioteca</h2><p>Todos os textos, livros e slides da turma em um só lugar, com busca.</p><ul><li><b>' + arqList().length + '</b> arquivos para baixar</li></ul><span class="go">Abrir a biblioteca →</span></a>';
    h += '<a class="card space sp-pdf" href="#/pdf"><span class="eyebrow">Espaço 6</span><h2>Baixar em PDF</h2><p>Anotações, questões e resumos de cada disciplina em PDF, atualizados até a última data publicada.</p><ul><li><b>' + nPerg + '</b> questões · <b>' + resList().length + '</b> resumos</li></ul><span class="go">Gerar PDF →</span></a>';
    return h + '</div></div>';
  }
  function semBar() {
    return '<nav class="sems" aria-label="Semestres">' + semList().map(function (x) {
      var n = S.allDisc.filter(function (d) { return (d.semestre || 1) === x.id; }).length;
      return '<button class="sem' + (x.id === S.sem ? ' on' : '') + (n ? '' : ' fut') + '" data-sem="' + x.id + '"><b>' + esc(x.nome) + '</b><small>' + (n ? n + ' disciplinas' + (x.periodo ? ' · ' + esc(x.periodo) : '') : 'em breve') + '</small></button>';
    }).join('') + '</nav>';
  }
  function agendaNav(sub) {
    return '<nav class="subnav" aria-label="Agenda">' + [['', 'Visão geral'], ['calendario', 'Calendário'], ['atividades', 'Atividades'], ['disciplinas', 'Por disciplina'], ['encerradas', 'Encerradas'], ['avisos', 'Avisos'], ['editar', '✎ Editar']].map(function (x) {
      return '<a href="#/agenda' + (x[0] ? '/' + x[0] : '') + '"' + ((sub || '') === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + '</a>';
    }).join('') + '</nav>';
  }

  /* ---------- materiais do Canvas ---------- */
  function vMatHome() {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Materiais do Canvas</span><h1>Materiais por disciplina</h1><hr class="rule"><p class="lead">Tudo o que os professores publicaram no Canvas, organizado pelos módulos de cada disciplina. Os links abrem no Canvas com o seu login da PUC.</p></div><div class="grid">';
    ORDER.forEach(function (s) {
      var d = discInfo(s), M = S.mat && S.mat.disciplinas && S.mat.disciplinas[s], n = countMat(s);
      h += '<a class="card dcard" style="--c:' + cvar(s) + ';text-decoration:none;color:inherit" href="#/materiais/' + s.toLowerCase() + '">' + sigChip(s) + '<div class="nm">' + esc(d.nome || s) + '</div>' +
        (d.professor ? '<div class="meta">' + esc(d.professor) + '</div>' : '') +
        '<div class="next">' + (n ? '<b>' + n + '</b> itens em ' + M.modulos.filter(function (m) { return m.itens.length; }).length + ' módulos' : 'Nenhum material publicado') + '</div></a>';
    });
    return h + '</div>' + (S.mat ? '<p class="muted" style="font-size:13px">Lista copiada do Canvas em ' + dmy(S.mat.atualizadoEm) + '. Itens novos aparecem aqui quando a lista é atualizada.</p>' : '') + '</div>';
  }
  function vMatDisc(sig) {
    var d = discInfo(sig), M = S.mat && S.mat.disciplinas && S.mat.disciplinas[sig];
    return '<div class="page" style="--c:' + cvar(sig) + '"><div class="head dhead"><span class="eyebrow"><a href="#/materiais">Materiais do Canvas</a> · ' + esc(sig) + (d.professor ? ' · ' + esc(d.professor) : '') + '</span><h1>' + esc(d.nome || sig) + '</h1></div>' + livrosResHTML(sig) + upsHTML(sig) + arqHTML(sig) + matHTML(M) +
      '<p class="muted" style="font-size:14px">Mesma disciplina em outros espaços: <a href="#/anotacoes/' + sig.toLowerCase() + '">Anotações</a> · <a href="#/agenda/disciplinas#' + sig + '">Datas na agenda</a></p></div>';
  }

  /* ---------- calendário ---------- */
  function vCal() {
    if (!S.cal) { var t = today(); S.cal = { y: t.getFullYear(), m: t.getMonth() }; if (!S.calSel) S.calSel = iso(t); }
    var y = S.cal.y, m = S.cal.m, first = new Date(y, m, 1), start = addD(first, -first.getDay());
    var E = evs().filter(function (e) { return e.data; });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Calendário</span></div>';
    h += '<div class="cal-head"><h2>' + MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + ' de ' + y + '</h2><div class="bar"><button class="btn" data-cal="-1" aria-label="Mês anterior">‹</button><button class="btn" data-cal="0">Hoje</button><button class="btn" data-cal="1" aria-label="Próximo mês">›</button></div></div>';
    h += '<div class="card" style="overflow:hidden"><div class="cal">' + WD.map(function (w) { return '<div class="wd">' + w + '</div>'; }).join('');
    var tISO = iso(today());
    for (var w = 0; w < 6; w++) {
      var ws = addD(start, w * 7); if (w > 3 && ws.getMonth() !== m) break;
      var we = addD(ws, 6), wsI = iso(ws), weI = iso(we);
      var multi = E.filter(function (e) { return e.fim && e.data <= weI && e.fim >= wsI; });
      for (var d = 0; d < 7; d++) {
        var day = addD(ws, d), dI = iso(day);
        var cls = 'day' + (day.getMonth() !== m ? ' out' : '') + (dI === tISO ? ' today' : '') + (S.calSel === dI ? ' sel' : '');
        var pcs = pcOn(dI).filter(function (e) { return e.tipo === 'feriado'; });
        if (pcs.length) cls += ' hol';
        var inner = '<span class="n">' + day.getDate() + '</span>' + pcs.map(function (e) { return '<div class="pcev" title="' + esc(e.titulo) + '">' + esc(e.titulo) + '</div>'; }).join('');
        multi.forEach(function (e) {
          if (dI < e.data || dI > e.fim) { inner += '<div class="band ghost" style="--c:transparent;background:transparent">.</div>'; return; }
          var st = dI === e.data, en = dI === e.fim, showT = st || d === 0;
          inner += '<div class="band' + (st ? ' start' : '') + (en ? ' end' : '') + '" style="--c:' + cvar(e.disc) + (e.status !== 'confirmada' ? ';opacity:.6' : '') + '" title="' + esc(e.disc + ' · ' + e.titulo) + '">' + (showT ? esc(e.disc + ' · ' + e.titulo) : '&nbsp;') + '</div>';
        });
        E.filter(function (e) { return !e.fim && e.data === dI; }).forEach(function (e) {
          inner += '<div class="ev' + (e.status !== 'confirmada' ? ' soft' : '') + '" style="--c:' + cvar(e.disc) + '" title="' + esc(e.disc + ' · ' + e.titulo) + '"><i></i><span>' + esc(e.disc) + ' · ' + esc(e.titulo) + '</span></div>';
        });
        h += '<button class="' + cls + '" data-day="' + dI + '" aria-label="' + dmy(dI) + '">' + inner + '</button>';
      }
    }
    h += '</div></div>';
    h += '<div class="legend">' + ORDER.map(function (s) { return '<span><i class="sig" style="--c:' + cvar(s) + ';min-width:0;padding:0;width:10px;height:10px;border-radius:50%"></i>' + s + '</span>'; }).join('') + (S.pc ? '<span><i style="display:inline-block;width:10px;height:10px;background:#C0392B;border-radius:2px;margin-right:4px"></i>feriado / recesso da PUC</span>' : '') + '<span>○ prevista / a confirmar</span><span>faixa = período de vários dias</span></div>';
    if (S.calSel) {
      var sel = E.filter(function (e) { return S.calSel >= e.data && S.calSel <= endOf(e); }).sort(byDate);
      var pcd = pcOn(S.calSel);
      h += '<section><h2>' + WD[pd(S.calSel).getDay()] + ', ' + dmy(S.calSel) + '</h2>' + (pcd.length ? '<div class="pc-dia">' + pcd.map(function (e) { return '<p class="pc-' + e.tipo + '"><b>PUC Minas:</b> ' + esc(e.titulo) + '</p>'; }).join('') + '</div>' : '') + rows(sel) + '</section>';
    } else h += '<p class="muted">Clique num dia para ver os detalhes.</p>';
    return h + '</div>';
  }

  /* ---------- encerradas ---------- */
  function vPast() {
    var E = evs().filter(function (e) { return e.data && isPast(e); }).sort(function (a, b) { return byDate(b, a); });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Agenda · Encerradas</span><h1>Atividades encerradas</h1><p class="lead">Tudo o que já passou neste semestre, da mais recente para a mais antiga. Toque em uma atividade para ver o que foi pedido.</p></div>';
    if (!E.length) return h + '<div class="card empty">Nenhuma atividade encerrada ainda.</div></div>';
    var months = [];
    E.forEach(function (e) { var k = e.data.slice(0, 7); if (months.indexOf(k) < 0) months.push(k); });
    months.forEach(function (k) {
      var L = E.filter(function (e) { return e.data.slice(0, 7) === k; });
      h += '<section><h2>' + MESES[+k.slice(5, 7) - 1].replace(/^./, function (c) { return c.toUpperCase(); }) + ' de ' + k.slice(0, 4) + ' <span class="muted" style="font-size:16px">(' + L.length + ')</span></h2>' + rows(L, { noDim: true }) + '</section>';
    });
    return h + '</div>';
  }

  /* ---------- atividades ---------- */
  var F = { q: '', disc: '', secao: '', status: '', past: false };
  function vAtiv() {
    var E = evs().filter(function (e) {
      if (F.disc && e.disc !== F.disc) return false;
      if (F.secao && e.secao !== F.secao) return false;
      if (F.status && e.status !== F.status) return false;
      if (!F.past && isPast(e)) return false;
      if (F.q) { var s = (e.titulo + ' ' + (e.detalhes || '') + ' ' + (e.descricao_md || '') + ' ' + e.disc).toLowerCase(); if (s.indexOf(F.q.toLowerCase()) < 0) return false; }
      return true;
    }).sort(byDate);
    var groups = [
      ['Prazos', E.filter(function (e) { return e.data && e.secao !== 'globais' && e.secao !== 'reavaliacoes'; })],
      ['Avaliações globais', E.filter(function (e) { return e.secao === 'globais'; })],
      ['Reavaliações', E.filter(function (e) { return e.secao === 'reavaliacoes'; })],
      ['A definir', E.filter(function (e) { return !e.data && e.secao !== 'globais' && e.secao !== 'reavaliacoes'; })]
    ];
    var h = '<div class="page"><div class="head"><span class="eyebrow">Atividades</span><h1>Todas as atividades</h1></div>';
    h += '<div class="bar"><input class="input" id="f-q" type="search" placeholder="Buscar atividade" value="' + esc(F.q) + '">' +
      sel('f-disc', F.disc, [['', 'Todas as disciplinas']].concat(ORDER.map(function (s) { return [s, s]; }))) +
      sel('f-secao', F.secao, [['', 'Todos os tipos']].concat(SECOES)) +
      sel('f-status', F.status, [['', 'Toda situação']].concat(Object.keys(STATUS).map(function (k) { return [k, STATUS[k]]; }))) +
      '<label class="chip"><input type="checkbox" id="f-past" ' + (F.past ? 'checked' : '') + '> Incluir passadas</label></div>';
    groups.forEach(function (g) { if (g[1].length) h += '<section><h2>' + g[0] + ' <span class="muted" style="font-size:16px">(' + g[1].length + ')</span></h2>' + rows(g[1]) + '</section>'; });
    if (!E.length) h += '<div class="card empty">Nenhuma atividade com esses filtros.</div>';
    return h + '</div>';
  }
  function sel(id, val, opts) { return '<select class="select" id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }

  /* ---------- disciplinas ---------- */
  function nextOf(sig) { return evs().filter(function (e) { return e.disc === sig && e.data && !isPast(e); }).sort(byDate)[0]; }
  function vDisc() {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Agenda · Por disciplina</span><h1>Datas por disciplina</h1></div><div class="bar chips">' +
      ORDER.map(function (s) { return '<a class="chip" href="#/agenda/disciplinas#' + s + '" data-jump="' + s + '">' + s + '</a>'; }).join('') + '</div>';
    ORDER.forEach(function (s) {
      var d = discInfo(s), list = evs().filter(function (e) { return e.disc === s; }).sort(byDate);
      var pts = list.reduce(function (a, e) { var n = parseFloat(e.pontos); return a + (isNaN(n) || e.vinculo ? 0 : n); }, 0);
      h += '<section id="d-' + s + '" style="--c:' + cvar(s) + '"><div class="dhead"><span class="eyebrow">' + esc(s) + (d.professor ? ' · ' + esc(d.professor) : '') + '</span><h2>' + esc(d.nome || s) + '</h2>' +
        '<p class="muted" style="margin:4px 0 0;font-size:14px">' + (list.length ? list.length + ' atividades · ' + pts + ' pts mapeados' : 'Nenhuma data cadastrada na agenda') + '</p></div>' +
        (list.length ? rows(list, { noSig: true }) : '') + '</section>';
    });
    return h + '</div>';
  }

  /* ---------- anotações ---------- */
  function discCardNotes(s) {
    var d = discInfo(s), nx = nextOf(s);
    return '<a class="card dcard" style="--c:' + cvar(s) + ';text-decoration:none;color:inherit" href="#/anotacoes/' + s.toLowerCase() + '">' + sigChip(s) +
      '<div class="nm">' + esc(d.nome || 'Nome a confirmar') + '</div><div class="meta">' + (d.notas ? d.notas + ' anotações · ' + (d.perguntas || 0) + ' perguntas' : 'Aguardando material') + '</div>' +
      '<div class="next">' + (nx ? 'Próxima: <b>' + dm(nx.data) + '</b> · ' + esc(nx.titulo) : 'Sem próxima data definida') + '</div></a>';
  }
  function vNotesHome() {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Anotações</span><h1>Caderno de estudos</h1><hr class="rule"><p class="lead">Resumos organizados a partir das aulas, com perguntas de revisão para as provas.</p></div>';
    h += '<div class="bar"><input class="input" id="nq" type="search" placeholder="Buscar em todas as anotações (ex.: pretor, glosadores)" value="' + esc(S.q) + '"></div><div id="nres"></div>';
    return h + '<div class="grid">' + ORDER.map(discCardNotes).join('') + '</div></div>';
  }
  function searchNotes(q) {
    var box = document.getElementById('nres'); if (!box) return;
    if (!q.trim()) { box.innerHTML = ''; return; }
    var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var t = norm(q.trim());
    Promise.all(ORDER.filter(function (s) { return discInfo(s).notas; }).map(loadNotes)).then(function () {
      var res = [];
      ORDER.forEach(function (s) {
        var N = S.notes[s]; if (!N) return;
        (N.anotacoes || []).forEach(function (n) { var p = (n.titulo + ' ' + n.conteudo_md).replace(/[#*_>|=`]/g, ' '); var i = norm(p).indexOf(t); if (i >= 0) res.push([s, n.titulo, p.substr(Math.max(0, i - 50), 160), '#/anotacoes/' + s.toLowerCase() + '/n/' + n.id]); });
        (N.questoes || []).forEach(function (x) { var p = x.pergunta + ' ' + x.resposta_md.replace(/[#*_>|=`]/g, ' '); if (norm(p).indexOf(t) >= 0) res.push([s, 'Pergunta: ' + x.pergunta, '', '#/anotacoes/' + s.toLowerCase() + '/revisao']); });
      });
      box.innerHTML = '<div class="card rows">' + (res.length ? res.slice(0, 40).map(function (r) { return '<a class="row" style="text-decoration:none;color:inherit;grid-template-columns:auto minmax(0,1fr)" href="' + r[3] + '">' + sigChip(r[0]) + '<div class="t"><b>' + esc(r[1]) + '</b>' + (r[2] ? '<p>…' + esc(r[2]) + '…</p>' : '') + '</div></a>'; }).join('') : '<div class="empty">Nada encontrado.</div>') + '</div>';
    });
  }
  /* ---------- arquivos da turma (PDFs criptografados) ---------- */
  function arqList(sig) { return ((S.arq && S.arq.arquivos) || []).filter(function (a) { return !sig || a.disc === sig; }); }
  var ARQICO = { livro: '📘', leis: '§', pdf: '📄', resumo: '📝' };
  var PAPEL = { texto: 'Texto', ed: 'Estudo dirigido', slides: 'Slides', livro: 'Livro', plano: 'Plano de ensino', atividade: 'Atividade', lei: 'Lei e documento', anotacao: 'Anotações de aula', apostila: 'Apostila', unidade: 'Unidade digital', tarefa: 'Orientações', resumo: 'Resumo', leis: 'Artigos citados' };
  function arqRow(a, tag) {
    var p = a.papel || (a.tipo === 'resumo' ? 'resumo' : a.tipo === 'leis' ? 'leis' : a.tipo === 'livro' ? 'livro' : 'texto');
    return '<div class="mat mat-local"><span class="pp pp-' + p + '">' + esc(PAPEL[p] || 'Arquivo') + '</span><span class="mat-n"><a href="#/arquivo/' + esc(a.id) + '">' + esc(a.titulo) + '</a>' + (a.autor ? '<small class="au">' + esc(a.autor) + '</small>' : '') + '<small class="mt">' + (a.paginas ? a.paginas + ' p.' : 'PDF') + (tag ? ' · ' + tag : '') + '</small></span><span class="mat-act"><a class="btn sm" href="#/arquivo/' + esc(a.id) + '">Abrir</a><button class="btn sm primary" data-arq="' + esc(a.id) + '">Baixar</button></span></div>';
  }
  var ARQGRP = [['resumo', 'Resumos e provas resolvidas'], ['leis', 'Artigos e leis citados'], ['livro', 'Livros'], ['material', 'Outros arquivos da disciplina']];
  function arqGroup(a) { return a.tipo === 'resumo' || a.tipo === 'leis' || a.tipo === 'livro' ? a.tipo : 'material'; }
  function arqRows(L) {
    return '<div class="card mats">' + L.map(function (a) { return arqRow(a, a.modulo ? esc(a.modulo) : ''); }).join('') + '</div>';
  }
  function arqHTML(sig, all) {
    var L = arqList(sig).filter(function (a) { return all || !a.linked; }); if (!L.length) return '';
    var h = '<section class="arqs">';
    ARQGRP.forEach(function (g) { var G = L.filter(function (a) { return arqGroup(a) === g[0]; }); if (G.length) h += '<h3>' + g[1] + '</h3>' + arqRows(G); });
    return h + '</section>';
  }
  function arqCards(L) {
    return '<div class="arq-grid">' + L.map(function (a) {
      return '<div class="card arq"><span class="arq-ico" aria-hidden="true">' + (ARQICO[a.tipo] || '📄') + '</span><div class="arq-b"><a class="arq-t" href="#/arquivo/' + esc(a.id) + '">' + esc(a.titulo) + '</a>' +
        (a.descricao ? '<p>' + esc(a.descricao) + '</p>' : '') + '<small>PDF' + (a.paginas ? ' · ' + a.paginas + ' páginas' : '') + (a.data ? (a.tipo === 'resumo' ? ' · gerado em ' : ' · enviado no grupo em ') + dm(a.data) : '') + '</small>' +
        '<div class="arq-act"><a class="btn primary" href="#/arquivo/' + esc(a.id) + '">Abrir</a><button class="btn" data-arq="' + esc(a.id) + '">Baixar</button></div></div></div>';
    }).join('') + '</div>';
  }
  /* ---------- livro protegido: aviso + onde achar + resumo ---------- */
  function bookCard(x) {
    var R = x.resumo && resList(true).filter(function (r) { return r.id === x.resumo; })[0];
    var A = x.arq && arqInfo(x.arq);
    var h = '<div class="mat mat-local mat-book book"><span class="pp pp-livro">' + (x.disc ? esc(x.disc) : 'Livro') + '</span><span class="mat-n"><b>' + esc(x.titulo) + '</b>' + (x.autor ? '<small class="au">' + esc(x.autor) + '</small>' : '') + (x.obs ? '<small class="mt">' + esc(x.obs) + '</small>' : '');
    var bk = bookKey(x.titulo), U = (S.ups || []).filter(function (m) { return m.b === bk; });
    var dsc = x.disc || (route()[0] === 'materiais' ? (route()[1] || '').toUpperCase() : '');
    if (U.length) h += '<span class="book-ok"><b>Livro adicionado à plataforma.</b> ' + U.map(function (m) { return '<button class="btn sm primary" data-up="' + esc(m.file) + '">Baixar: ' + esc(m.t) + '</button>'; }).join(' ') + '</span>';
    else h += '<span class="book-aviso"><b>Por que o livro não está aqui?</b> O PDF que circulou nos grupos é, muito provavelmente, uma cópia pirata de uma obra protegida por direito autoral, então ele não é hospedado na plataforma.<br><a class="btn sm" href="#/meus-arquivos/' + bk + '/' + esc(dsc || '-') + '/' + encodeURIComponent(x.titulo) + '">Adicionar o livro à plataforma</a></span>';
    h += '<span class="book-onde"><b>Onde acessar:</b> ' + esc(x.onde || 'Biblioteca da PUC Minas, Minha Biblioteca ou livrarias.') + (x.canvas ? ' <a href="' + esc(x.canvas) + '" target="_blank" rel="noopener">Abrir no Canvas ↗</a>' : '') + '</span>';
    if (R || A) h += '<span class="book-res"><b>Apesar disso, aqui vem um resumo do livro:</b><br>' + (R ? '<a class="btn sm primary" href="#/resumos/' + esc(R.id) + '">Ler o resumo</a> ' : '') + (A ? '<button class="btn sm" data-arq="' + esc(A.id) + '">Baixar resumo (PDF)</button>' : '') + '</span>';
    return h + '</span><span></span></div>';
  }
  /* ---------- meus arquivos: envio feito pela própria aluna, criptografado no navegador ---------- */
  // O arquivo é cifrado com a chave da turma (mesmo formato dos .bin). O nome do arquivo no GitHub
  // carrega o título, a disciplina e o tipo, também cifrados: o repositório público só vê ruído.
  var UPDIR = 'data/uploads/';
  var UPMAX = 25 * 1024 * 1024;
  function b64u(u8) { return toB64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64(s); }
  function upName(meta) { return sealOp(meta).then(function (b) { return 'f-' + b64u(b64(b)) + '.bin'; }); }
  function upMeta(fname) { return openOp(toB64(unb64u(fname.replace(/^f-/, '').replace(/\.bin$/, '')))); }
  function bookKey(t) { var h = 5381; t = String(t || '').toLowerCase(); for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
  function fetchUps() {
    if (!S.key) return Promise.resolve([]);
    return fetch(UPDIR + 'index.txt', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var N = t.split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return /^f-.+\.bin$/.test(x); });
      return Promise.all(N.map(function (n) { return upMeta(n).then(function (m) { m.file = n; return m; }).catch(function () { return null; }); }));
    }).then(function (L) {
      var had = S.ups; S.ups = (L || []).filter(Boolean).sort(function (a, b) { return (b.em || '').localeCompare(a.em || ''); });
      if ((had ? had.length : 0) !== S.ups.length && /^#\/(materiais|biblioteca)/.test(location.hash)) render();
      return S.ups;
    }).catch(function () { S.ups = S.ups || []; return S.ups; });
  }
  function livrosResHTML(sig) {
    var L = resList(true).filter(function (r) { return r.livro && r.disc === sig; });
    if (!L.length) return '';
    return '<section class="unit"><h3>Resumos dos livros <small class="muted">· ' + L.length + '</small></h3><div class="card mats">' + L.map(function (r) {
      var P = arqList().filter(function (a) { return a.resumo === r.id; });
      return '<div class="mat mat-local"><span class="pp pp-livro">Livro</span><span class="mat-n"><b>' + esc(r.titulo) + '</b>' + (r.abrange && r.abrange.length ? '<small class="mt">' + esc(r.abrange.join(' · ')) + '</small>' : '') + '</span><span class="mat-act"><a class="btn sm primary" href="#/resumos/' + esc(r.id) + '">Ler</a>' + P.map(function (a) { return '<button class="btn sm" data-arq="' + esc(a.id) + '">PDF' + (P.length > 1 ? ': ' + esc(a.titulo.split(' · ')[0]) : '') + '</button>'; }).join('') + '</span></div>';
    }).join('') + '</div></section>';
  }
  function upsHTML(sig) {
    var L = (S.ups || []).filter(function (m) { return m.d === sig && !m.b; });
    var h = '<section class="unit"><h3>Adicionados por você <small class="muted">· ' + L.length + '</small></h3>';
    if (L.length) h += '<div class="card mats">' + L.map(function (m) { return '<div class="mat mat-local"><span class="pp">' + esc((m.x || 'arq').toUpperCase()) + '</span><span class="mat-n"><b>' + esc(m.t) + '</b><small class="mt">' + (m.s ? (m.s / 1048576).toFixed(1) + ' MB' : '') + (m.em ? ' · adicionado em ' + dmy(m.em) : '') + '</small></span><span class="mat-act"><button class="btn sm primary" data-up="' + esc(m.file) + '">Baixar</button></span></div>'; }).join('') + '</div>';
    return h + '<p style="margin-top:8px"><a class="btn sm" href="#/meus-arquivos/-/' + sig + '">+ Adicionar arquivo a ' + esc(discInfo(sig).nome || sig) + '</a></p></section>';
  }
  function vMeus(bk, bd, bt) {
    if (bk === '-') bk = ''; bt = bt ? decodeURIComponent(bt) : ''; bd = (bd || '').toUpperCase();
    var opts = ORDER.map(function (s) { return '<option value="' + s + '"' + (s === bd ? ' selected' : '') + '>' + esc(s) + ' · ' + esc(discInfo(s).nome || s) + '</option>'; }).join('') + '<option value="">Geral</option>';
    var h = '<div class="page"><div class="head"><span class="eyebrow">Biblioteca da turma</span><h1>Meus arquivos</h1><hr class="rule"><p class="lead">Espaço para você mesma adicionar arquivos à plataforma (PDF, Word, imagens…). O arquivo vai para <b>Materiais</b> da disciplina escolhida (ou fica só aqui, se for "Geral"). O arquivo é embaralhado com a senha da turma aqui no seu aparelho, antes de ir para o GitHub: só quem tem o acesso da turma consegue abrir.</p></div>';
    h += '<section class="unit"><h3>' + (bk ? 'Adicionar o livro à plataforma' : 'Adicionar arquivo') + '</h3><div class="card" style="padding:16px">' + (bk ? '<p style="margin-top:0">Livro: <b>' + esc(bt) + '</b>. Depois de enviado, ele aparece no cartão do livro em Materiais e na Biblioteca, com o botão para baixar.</p><input type="hidden" id="up-b" value="' + esc(bk) + '">' : '');
    h += '<label class="fl">Arquivo (até 25 MB)<input id="up-f" type="file" class="inp"></label>';
    h += '<label class="fl">Título<input id="up-t" class="inp" placeholder="Ex.: Leviatã (livro completo)" value="' + esc(bt ? bt + ' (livro completo)' : '') + '"></label>';
    h += '<label class="fl">Disciplina<select id="up-d" class="inp">' + opts + '</select></label>';
    h += '<button class="btn primary" id="up-go" type="button">1. Preparar arquivo</button><div id="up-st" style="margin-top:12px"></div></div></section>';
    h += '<section class="unit"><h3>Arquivos adicionados</h3><div id="uplist" class="card empty">Carregando…</div><p class="muted" style="font-size:13px">Para apagar um arquivo, abra a pasta no GitHub, clique nele e use o ícone de lixeira.</p></section>';
    setTimeout(loadUploads, 0);
    return h + '</div>';
  }
  S.ups = null;
  function loadUploads(force) {
    var box = document.getElementById('uplist'); if (!box || !S.key) return;
    fetchUps().then(function (L) {
      if (!L.length) { box.innerHTML = 'Nenhum arquivo adicionado ainda.'; return; }
      box.className = 'card mats';
      box.innerHTML = L.map(function (m) {
        return '<div class="mat mat-local"><span class="pp">' + esc(m.d || 'Geral') + '</span><span class="mat-n"><b>' + esc(m.t) + '</b><small class="mt">' + esc(m.n || '') + (m.s ? ' · ' + (m.s / 1048576).toFixed(1) + ' MB' : '') + (m.em ? ' · adicionado em ' + dmy(m.em) : '') + '</small></span><span class="mat-act"><button class="btn sm primary" data-up="' + esc(m.file) + '">Baixar</button></span></div>';
      }).join('');
    }).catch(function () { box.innerHTML = 'Não foi possível carregar a lista agora.'; });
  }
  function upGo() {
    var st = document.getElementById('up-st'), f = document.getElementById('up-f').files[0], t = document.getElementById('up-t').value.trim(), d = document.getElementById('up-d').value;
    if (!f) { st.textContent = 'Escolha um arquivo.'; return; }
    if (f.size > UPMAX) { st.textContent = 'Este arquivo tem ' + (f.size / 1048576).toFixed(1) + ' MB. O GitHub aceita até 25 MB por arquivo pelo site; tente comprimir o PDF (ex.: ilovepdf.com) ou dividir em partes.'; return; }
    t = (t || f.name.replace(/\.[^.]+$/, '')).slice(0, 70);
    st.textContent = 'Embaralhando o arquivo…';
    var ex = (f.name.match(/\.([a-z0-9]{1,5})$/i) || [, ''])[1].toLowerCase();
    var bEl = document.getElementById('up-b'); var meta = { t: t, d: d, x: ex, s: f.size, em: new Date().toISOString().slice(0, 10) }; if (bEl && bEl.value) meta.b = bEl.value;
    var iv = crypto.getRandomValues(new Uint8Array(12));
    Promise.all([f.arrayBuffer().then(function (buf) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, S.key, buf); }), upName(meta)]).then(function (R) {
      var ct = R[0], name = R[1];
      if (name.length > 230) { meta.t = meta.t.slice(0, 40); return upName(meta).then(function (n2) { return [ct, n2]; }); }
      return [ct, name];
    }).then(function (R) {
      var blob = new Blob([iv, R[0]], { type: 'application/octet-stream' }), u = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = u; a.download = R[1]; document.body.appendChild(a); a.click(); a.remove();
      st.innerHTML = '<p><b>Pronto!</b> O arquivo embaralhado foi baixado no seu aparelho (nome começando com <code>f-</code>). Se não baixou, <a href="' + u + '" download="' + esc(R[1]) + '">clique aqui</a>.</p>' +
        '<p><b>2.</b> Abra a pasta no GitHub (logada na sua conta), <b>arraste o arquivo baixado</b> para a página e clique em <b>Commit changes</b>.</p>' +
        '<p><a class="btn primary" target="_blank" rel="noopener" href="https://github.com/' + GHPUB + '/upload/main/' + UPDIR + '">2. Abrir o GitHub e enviar</a></p>' +
        '<p class="muted" style="font-size:13px">Em uns 2 minutos o arquivo aparece na lista abaixo, para toda a turma. Não mude o nome do arquivo.</p>';
    }).catch(function (e) { st.textContent = 'Não deu certo: ' + (e && e.message || e); });
  }
  function upDown(file) {
    var m = (S.ups || []).filter(function (x) { return x.file === file; })[0] || {};
    fetch(UPDIR + file).then(function (r) { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
      .then(function (buf) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 0, 12) }, S.key, new Uint8Array(buf, 12)); })
      .then(function (pt) { var MT = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', epub: 'application/epub+zip' }; var u = URL.createObjectURL(new Blob([pt], { type: MT[m.x] || 'application/octet-stream' })); var a = document.createElement('a'); a.href = u; a.download = (m.t || 'arquivo').replace(/[\\/:*?"<>|]/g, '') + (m.x ? '.' + m.x : ''); document.body.appendChild(a); a.click(); a.remove(); })
      .catch(function () { alertBox('Não foi possível baixar este arquivo.'); });
  }
  function alertBox(t) { var st = document.getElementById('uplist'); if (st) st.insertAdjacentHTML('beforebegin', '<p class="muted">' + esc(t) + '</p>'); }
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('#up-go')) { ev.preventDefault(); upGo(); return; }
    var u = ev.target.closest('[data-up]'); if (u) { ev.preventDefault(); upDown(u.dataset.up); }
  });
  /* ---------- biblioteca: todos os arquivos ---------- */
  var BQ = { q: '', d: '' };
  function vBiblioteca() {
    var L = arqList().filter(function (a) { return ORDER.indexOf(a.disc) >= 0; });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Biblioteca da turma</span><h1>Biblioteca</h1><hr class="rule"><p class="lead">Todos os textos, livros, slides e atividades do Canvas e dos grupos da turma, para abrir e baixar aqui mesmo. ' + L.length + ' arquivos.</p><p><a class="btn primary" href="#/meus-arquivos">Meus arquivos: adicionar e baixar arquivos enviados por você</a></p></div>';
    h += '<div class="bar"><input id="bq" class="inp" type="search" placeholder="Buscar por título ou autor" value="' + esc(BQ.q) + '" style="flex:1;min-width:0"></div>';
    h += '<div class="chips" style="margin-bottom:14px"><button class="chip" data-bd="" aria-pressed="' + (!BQ.d) + '">Todas</button>' + ORDER.map(function (s) { return '<button class="chip" data-bd="' + s + '" aria-pressed="' + (BQ.d === s) + '">' + esc(s) + '</button>'; }).join('') + '</div><div id="blist">' + bibList(L) + '</div>';
    var X = (S.arq && S.arq.livros_externos) || [];
    if (X.length) h += '<section class="unit"><h3>Livros: aviso e resumo</h3><p class="muted" style="font-size:14px;margin-top:-4px">Os PDFs destes livros que circularam nos grupos são, muito provavelmente, cópias piratas de obras protegidas por direito autoral, por isso não ficam para download aqui. Cada livro diz onde está o original e traz um resumo feito para a turma.</p><div class="card mats">' + X.filter(function (x) { return ORDER.indexOf(x.disc) >= 0; }).map(bookCard).join('') + '</div></section>';
    return h + '</div>';
  }
  function bibList(L) {
    var q = BQ.q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var F = L.filter(function (a) { return (!BQ.d || a.disc === BQ.d) && (!q || (a.titulo + ' ' + (a.descricao || '') + ' ' + (a.modulo || '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(q) >= 0); });
    if (!F.length) return '<div class="card empty">Nenhum arquivo encontrado.</div>';
    var h = '';
    ORDER.forEach(function (s) { var G = F.filter(function (a) { return a.disc === s; }); if (!G.length) return; h += '<section class="unit" style="--c:' + cvar(s) + '"><h3>' + sigChip(s) + ' ' + esc(discInfo(s).nome || s) + ' <small class="muted">· ' + G.length + '</small></h3>' + arqRows(G) + '</section>'; });
    return h;
  }
  S.blobs = {}; S.bufs = {};
  function arqBuf(id) {
    if (S.bufs[id]) return Promise.resolve(S.bufs[id]);
    if (!S.key) return Promise.reject(new Error('sem chave'));
    return fetch('data/arquivos/' + id + '.bin', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
      .then(function (buf) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 0, 12) }, S.key, new Uint8Array(buf, 12)); })
      .then(function (pt) { S.bufs[id] = pt; return pt; });
  }
  function arqBlob(id) {
    if (S.blobs[id]) return Promise.resolve(S.blobs[id]);
    return arqBuf(id).then(function (pt) { var a = arqInfo(id) || {}; var u = URL.createObjectURL(new Blob([pt], { type: a.mime || 'application/pdf' })); S.blobs[id] = u; return u; });
  }
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  function pdfjs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (ok, no) {
      var sc = document.createElement('script'); sc.src = PDFJS + 'pdf.min.js';
      sc.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(window.pdfjsLib); };
      sc.onerror = no; document.head.appendChild(sc);
    });
  }
  function arqRender(id, box) {
    return Promise.all([pdfjs(), arqBuf(id)]).then(function (r) {
      return r[0].getDocument({ data: new Uint8Array(r[1].slice(0)) }).promise;
    }).then(function (doc) {
      box.innerHTML = '<p class="muted arq-n">' + doc.numPages + ' páginas</p>';
      var W = Math.min(box.clientWidth || 900, 900), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var obs = 'IntersectionObserver' in window ? new IntersectionObserver(function (ents) {
        ents.forEach(function (e) { if (e.isIntersecting) { obs.unobserve(e.target); draw(+e.target.dataset.p, e.target); } });
      }, { rootMargin: '600px 0px' }) : null;
      function draw(n, holder) {
        doc.getPage(n).then(function (pg) {
          var v1 = pg.getViewport({ scale: 1 }), sc = W / v1.width, vp = pg.getViewport({ scale: sc * dpr });
          var c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = '100%';
          holder.innerHTML = ''; holder.style.aspectRatio = ''; holder.appendChild(c);
          pg.render({ canvasContext: c.getContext('2d'), viewport: vp });
        });
      }
      for (var i = 1; i <= doc.numPages; i++) {
        var hd = document.createElement('div'); hd.className = 'arq-pg'; hd.dataset.p = i; hd.style.aspectRatio = '210 / 297';
        box.appendChild(hd);
        if (obs) obs.observe(hd); else draw(i, hd);
      }
    });
  }
  function arqInfo(id) { return arqList().filter(function (a) { return a.id === id; })[0]; }
  function arqNome(a) { return a.titulo.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ') + '.' + (a.ext || 'pdf'); }
  function arqBaixar(id) {
    var a = arqInfo(id); if (!a) return;
    toast('Preparando o arquivo…');
    arqBlob(id).then(function (u) {
      var l = document.createElement('a'); l.href = u; l.download = arqNome(a); document.body.appendChild(l); l.click(); l.remove();
      toast('Se o download não começar, toque em "Ver o PDF" e use Compartilhar → Salvar em Arquivos.');
    },
      function () { toast('Não foi possível abrir o arquivo. Saia e entre de novo com a senha da turma.'); });
  }
  function vArquivo(id) {
    var a = arqInfo(id);
    if (!a) return '<div class="page"><div class="card empty">Arquivo não encontrado. <a href="#/">Voltar ao início</a></div></div>';
    var back = a.resumo ? '#/resumos/' + a.resumo : (a.origem ? '#/materiais/' + a.disc.toLowerCase() : '#/anotacoes/' + a.disc.toLowerCase());
    setTimeout(function () {
      var box = document.getElementById('arqv'); if (!box) return;
      arqRender(id, box).catch(function () {
        arqBlob(id).then(function (u) {
          var b = document.getElementById('arqv'); if (b) b.innerHTML = '<iframe title="' + esc(a.titulo) + '" src="' + u + '"></iframe>';
        }, function () { var b = document.getElementById('arqv'); if (b) b.innerHTML = '<div class="card empty">Não foi possível abrir o arquivo. Saia deste aparelho e entre de novo com a senha da turma.</div>'; });
      });
      arqBlob(id).then(function (u) { var nt = document.getElementById('arq-tab'); if (nt) { nt.href = u; nt.removeAttribute('aria-disabled'); } });
    }, 0);
    return '<div class="page arqpage" style="--c:' + cvar(a.disc) + '"><div class="head dhead"><span class="eyebrow"><a href="' + back + '">Anotações · ' + esc(a.disc) + '</a> · Arquivos da turma</span><h1>' + esc(a.titulo) + '</h1>' +
      (a.descricao ? '<p class="lead">' + esc(a.descricao) + '</p>' : '') + '</div>' +
      '<div class="bar"><button class="btn primary" data-arq="' + esc(a.id) + '">Baixar PDF</button><a class="btn" id="arq-tab" target="_blank" rel="noopener" aria-disabled="true">Abrir em tela cheia</a><a class="btn" href="' + back + '">' + (a.resumo ? 'Voltar ao resumo' : a.origem ? 'Voltar aos materiais' : 'Voltar às anotações') + '</a></div>' +
      '<div class="arqv" id="arqv"><div class="card empty">Abrindo o arquivo…</div></div>' +
      '</div>';
  }
  function vNotebook(sig, sub, arg) {
    var d = discInfo(sig), N = S.notes[sig];
    if (!N) { loadNotes(sig).then(render); return '<div class="page"><p class="muted">Carregando anotações…</p></div>'; }
    var notas = (N.anotacoes || []).slice().sort(function (a, b) { return a.ordem - b.ordem; });
    var qs = (N.questoes || []).slice().sort(function (a, b) { return a.ordem - b.ordem; });
    var pz = evs().filter(function (e) { return e.disc === sig; }).sort(byDate);
    var tab = sub === 'revisao' ? sub : 'notas';
    var done = LSget('done', {}), nd = notas.filter(function (n) { return done[n.id]; }).length;
    var h = '<div class="page" style="--c:' + cvar(sig) + '"><div class="head dhead"><span class="eyebrow"><a href="#/anotacoes">Anotações</a> · ' + esc(sig) + (d.professor ? ' · ' + esc(d.professor) : '') + '</span><h1>' + esc(d.nome || 'Nome a confirmar') + '</h1>' +
      (d.descricao ? '<p class="lead">' + esc(d.descricao) + '</p>' : '') +
      (notas.length ? '<div class="prog"><span class="track"><i style="width:' + Math.round(nd / notas.length * 100) + '%"></i></span>' + nd + ' de ' + notas.length + ' revisadas</div>' : '') + '</div>';
    h += '<div class="bar"><button class="btn" data-pdf="notas" data-sig="' + sig + '">Anotações em PDF</button><button class="btn" data-pdf="questoes" data-sig="' + sig + '">Questões em PDF</button>' + (resList().some(function (r) { return r.disc === sig; }) ? '<a class="btn" href="#/resumos">Resumos para provas</a>' : '') + '</div>';
    h += arqHTML(sig);
    var base = '#/anotacoes/' + sig.toLowerCase();
    h += '<div class="tabs" role="tablist">' + [['notas', 'Anotações', notas.length, base], ['revisao', 'Revisão', qs.length, base + '/revisao']].map(function (t) {
      return '<button role="tab" aria-selected="' + (tab === t[0]) + '" data-go="' + t[3] + '">' + t[1] + '<span class="n">' + t[2] + '</span></button>';
    }).join('') + '</div>';
    if (tab === 'notas') {
      if (!notas.length) h += '<div class="card empty">Ainda sem anotações desta disciplina. Elas aparecem aqui assim que o material do grupo for processado.</div>';
      var units = []; notas.forEach(function (n) { if (units.indexOf(n.unidade || '') < 0) units.push(n.unidade || ''); });
      units.forEach(function (u) {
        h += '<section class="unit">' + (u ? '<h3>' + esc(u) + '</h3>' : '');
        notas.filter(function (n) { return (n.unidade || '') === u; }).forEach(function (n) {
          var open = arg === n.id;
          h += '<details class="note" id="n-' + esc(n.id) + '"' + (open ? ' open' : '') + '><summary><svg class="chev" viewBox="0 0 20 20"><path d="M7 4l6 6-6 6"/></svg><span class="nt">' + esc(n.titulo) + (n.subtitulo ? '<small>' + esc(n.subtitulo) + '</small>' : '') + '</span><label class="done" onclick="event.stopPropagation()"><input type="checkbox" data-done="' + esc(n.id) + '"' + (done[n.id] ? ' checked' : '') + '>revisado</label></summary><div class="prose">' + (open ? md(n.conteudo_md) : '') + '</div></details>';
        });
        h += '</section>';
      });
    } else h += flashHTML(sig, qs);
    if (N.atualizadoEm) h += '<p class="muted" style="font-size:13px">Anotações atualizadas em ' + dmy(N.atualizadoEm.slice(0, 10)) + (N.fonte ? ' · fonte: ' + esc(N.fonte) : '') + '</p>';
    var nx = nextOf(sig);
    h += '<p class="muted" style="font-size:14px">Mesma disciplina em outros espaços: <a href="#/materiais/' + sig.toLowerCase() + '">Materiais do Canvas</a> · <a href="#/agenda/disciplinas#' + sig + '">Datas na agenda</a>' + (nx ? ' (próxima: ' + dm(nx.data) + ', ' + esc(nx.titulo) + ')' : '') + '</p>';
    return h + '</div>';
  }
  var TIPO = { F: 'Arquivo', P: 'Página', L: 'Link', Q: 'Questionário', A: 'Tarefa', D: 'Fórum' };
  function ext(t) { var m = String(t).match(/\.([a-z0-9]{2,4})$/i); return m ? m[1].toUpperCase() : ''; }
  function matHTML(M) {
    if (!M || !M.modulos.length) return '<div class="card empty">Nenhum material encontrado no Canvas desta disciplina.</div>';
    var base = (S.mat && S.mat.base) || 'https://pucminas.instructure.com';
    var h = '<div class="bar" style="justify-content:space-between"><p class="muted" style="margin:0;font-size:14px">Arquivos com <b>Abrir</b> e <b>Baixar</b> ficam aqui na plataforma. Os itens com ↗ (vídeos, links e tarefas) abrem no Canvas. Atualizado em ' + dmy(S.mat.atualizadoEm) + '.</p>' +
      '<span class="bar" style="margin:0"><a class="btn" target="_blank" rel="noopener" href="' + esc(base + '/login') + '">Entrar no Canvas ↗</a><a class="btn" target="_blank" rel="noopener" href="' + esc(base + '/courses/' + M.curso) + '">Abrir disciplina no Canvas ↗</a></span></div>';
    M.modulos.forEach(function (m) {
      if (!m.itens.length) return;
      h += '<section class="unit"><h3>' + esc(m.nome) + '</h3><div class="card mats">';
      var MA = m.arq && arqInfo(m.arq);
      if (MA) h += '<div class="mat mat-local mat-unit"><span class="pp pp-unidade">Unidade digital</span><span class="mat-n"><a href="#/arquivo/' + esc(MA.id) + '"><b>Conteúdo completo da unidade</b></a><small class="mt">' + m.itens.filter(function (x) { return x.tipo === 'P'; }).length + ' páginas do Canvas em um PDF' + (MA.paginas ? ' · ' + MA.paginas + ' p.' : '') + '</small></span><span class="mat-act"><a class="btn sm" href="#/arquivo/' + esc(MA.id) + '">Abrir</a><button class="btn sm primary" data-arq="' + esc(MA.id) + '">Baixar</button></span></div>';
      var others = m.itens.filter(function (x) { return !(x.arq && arqInfo(x.arq)) && !(x.tipo === 'P' && m.arq) && x.tipo !== 'H'; });
      var needHdr = others.length && m.itens.some(function (x) { return x.arq; });
      m.itens.forEach(function (it) {
        if (it.tipo === 'H') { h += '<div class="mat-h">' + esc(it.titulo) + '</div>'; return; }
        var e = it.tipo === 'F' ? ext(it.titulo) : '';
        var title = e ? it.titulo.replace(/\.[a-z0-9]{2,4}$/i, '') : it.titulo;
        if (it.tipo === 'B') { h += bookCard({ titulo: it.titulo, autor: it.info, onde: it.onde, canvas: it.canvas, resumo: it.resumo, arq: it.arq }); return; }
        var A = it.arq && arqInfo(it.arq);
        if (A) { h += arqRow(A, A.origem === 'whatsapp' ? 'enviado no grupo' : ''); return; }
        if (it.tipo === 'P' && m.arq) return;
        if (needHdr) { h += '<div class="mat-h">No Canvas (vídeos, links e atividades)</div>'; needHdr = false; }
        h += '<a class="mat" target="_blank" rel="noopener" href="' + esc(base + it.url) + '"><span class="mat-t mat-' + it.tipo + '">' + esc(e || TIPO[it.tipo] || 'Item') + '</span><span class="mat-n">' + esc(title) + '</span><span class="mat-go" aria-hidden="true">↗</span></a>';
      });
      h += '</div></section>';
    });
    return h;
  }
  function fcState(sig, qs) {
    var temas = []; qs.forEach(function (q) { if (temas.indexOf(q.tema || 'Geral') < 0) temas.push(q.tema || 'Geral'); });
    var st = S.fc[sig] || (S.fc[sig] = { tema: temas[0] || '', order: null, i: 0, show: false });
    if (temas.indexOf(st.tema) < 0) st.tema = temas[0] || '';
    var pool = qs.filter(function (q) { return (q.tema || 'Geral') === st.tema; });
    if (!st.order || st.order.length !== pool.length) st.order = pool.map(function (q) { return q.id; });
    if (st.i >= st.order.length) st.i = 0;
    return { st: st, temas: temas, qs: qs };
  }
  function flashHTML(sig, qs) {
    if (!qs.length) return '<div class="card empty">Sem perguntas de revisão ainda.</div>';
    var f = fcState(sig, qs), st = f.st, q = qs.filter(function (x) { return x.id === st.order[st.i]; })[0];
    var sc = LSget('score', {})[sig] || { ok: 0, no: 0 };
    var h = '<div class="bar"><div class="chips">' + f.temas.map(function (t) { return '<button class="chip" data-tema="' + esc(t) + '" aria-pressed="' + (st.tema === t) + '">' + esc(t) + '</button>'; }).join('') + '</div><span style="flex:1"></span><button class="chip" data-fc="shuffle">Embaralhar</button></div>';
    if (!q) return h;
    h += '<div class="card flash"><div class="src"><span>Pergunta ' + (st.i + 1) + ' de ' + st.order.length + '</span><span>' + esc(q.fonte || '') + '</span></div><div class="q">' + esc(q.pergunta) + '</div>';
    if (st.show) h += '<div class="ans"><div class="prose">' + md(q.resposta_md) + '</div>' + (q.ref ? '<p class="muted" style="font-size:13px;margin:6px 0 0">Ver anotação: ' + esc(q.ref) + '</p>' : '') + '</div>';
    h += '<div class="acts">' + (st.show ? '<button class="btn good" data-fc="ok">Acertei</button><button class="btn bad" data-fc="no">Revisar de novo</button>' : '<button class="btn primary" data-fc="show">Mostrar resposta</button>') +
      '<span style="flex:1"></span><button class="btn" data-fc="prev"' + (st.i === 0 ? ' disabled' : '') + '>Anterior</button><button class="btn" data-fc="next">Próxima</button></div></div>';
    return h + '<p class="muted" style="font-size:13px">' + sc.ok + ' acertos · ' + sc.no + ' para revisar (salvo só neste aparelho)</p>';
  }

  /* ---------- resumos para provas ---------- */
  function resList(all) { return ((S.res && S.res.resumos) || []).filter(function (r) { return ORDER.indexOf(r.disc) >= 0 && (all || !r.livro); }); }
  function resEv(r) { return r.evento ? evs().filter(function (e) { return e.id === r.evento; })[0] : null; }
  function resDate(r) { var e = resEv(r); return (e && e.data) || r.data || null; }
  function resSort(a, b) { var x = resDate(a) || '9999', y = resDate(b) || '9999'; return x < y ? -1 : x > y ? 1 : ORDER.indexOf(a.disc) - ORDER.indexOf(b.disc); }
  function resCard(r) {
    var e = resEv(r), dt = resDate(r), n = days(dt);
    var when = dt ? dm(dt) + ' (' + wd(dt) + ')' + (n !== null && n >= 0 ? ' · ' + (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'em ' + n + ' dias') : '') : 'Data a definir';
    return '<a class="card dcard res-card" style="--c:' + cvar(r.disc) + ';text-decoration:none;color:inherit" href="#/resumos/' + esc(r.id) + '">' + sigChip(r.disc) +
      '<div class="nm">' + esc(r.titulo) + '</div><div class="meta">' + esc(discInfo(r.disc).nome) + '</div>' +
      '<div class="next"><b>' + esc(when) + '</b>' + (e && e.pontos ? ' · ' + esc(e.pontos) : '') + (e && e.status && e.status !== 'confirmada' ? ' · ' + esc(STATUS[e.status] || e.status) : '') + '</div>' +
      (r.pronto === false ? '<span class="pill st-a-definir">Em construção</span>' : '') + '</a>';
  }
  function vResHome() {
    var L = resList().slice().sort(resSort);
    var up = L.filter(function (r) { var d = resDate(r); return r.tipo !== 'global' && (!d || pd(d) >= today()); });
    var gl = L.filter(function (r) { return r.tipo === 'global'; });
    var past = L.filter(function (r) { var d = resDate(r); return r.tipo !== 'global' && d && pd(d) < today(); });
    var h = '<div class="page"><div class="head"><span class="eyebrow">Resumos para provas</span><h1>Resumos para provas</h1><hr class="rule"><p class="lead">Um resumo para cada avaliação: o que cai, os conceitos-chave e o que costuma confundir. As globais juntam o semestre inteiro. Tudo é refeito a cada atualização do Canvas e dos grupos.</p></div>';
    h += '<div class="bar"><a class="btn" href="#/pdf">Baixar em PDF</a></div>';
    h += '<section><h2>Próximas provas</h2>' + (up.length ? '<div class="grid">' + up.map(resCard).join('') + '</div>' : '<div class="card empty">Nenhuma prova próxima com resumo.</div>') + '</section>';
    h += '<section><h2>Avaliações globais</h2>' + (gl.length ? '<div class="grid">' + gl.map(resCard).join('') + '</div>' : '<div class="card empty">Ainda sem resumos de globais.</div>') + '</section>';
    if (past.length) h += '<section><h2>Provas já feitas</h2><div class="grid">' + past.map(resCard).join('') + '</div></section>';
    return h + (S.res && S.res.atualizadoEm ? '<p class="muted" style="font-size:13px">Resumos atualizados em ' + dmy(S.res.atualizadoEm.slice(0, 10)) + '.</p>' : '') + '</div>';
  }
  function vResumo(id) {
    var r = resList(true).filter(function (x) { return x.id === id; })[0];
    if (!r) return '<div class="page"><div class="card empty">Resumo não encontrado. <a href="#/resumos">Voltar aos resumos</a></div></div>';
    var e = resEv(r), dt = resDate(r), sig = r.disc;
    var h = '<div class="page" style="--c:' + cvar(sig) + '"><div class="head dhead"><span class="eyebrow"><a href="#/resumos">Resumos para provas</a> · ' + esc(sig) + '</span><h1>' + esc(r.titulo) + '</h1>' +
      '<p class="lead">' + esc(discInfo(sig).nome) + ' · ' + (dt ? dmy(dt) + ' (' + wd(dt) + ')' : 'data a definir') + (e && e.pontos ? ' · ' + esc(e.pontos) : '') + '</p></div>';
    var rpdfs = arqList().filter(function (a) { return a.resumo === r.id; }), rpdf = rpdfs[0];
    h += '<div class="bar">' + (rpdfs.length > 1 ? rpdfs.map(function (a) { return '<button class="btn primary" data-arq="' + esc(a.id) + '">Baixar: ' + esc(a.titulo.replace(/ \(PDF\)$/, '')) + '</button>'; }).join('') + '<button class="btn" data-pdf="resumo" data-id="' + esc(r.id) + '">Imprimir tudo</button>' : rpdf ? '<button class="btn primary" data-arq="' + esc(rpdf.id) + '">Baixar PDF pronto</button><a class="btn" href="#/arquivo/' + esc(rpdf.id) + '">Ver o PDF</a><button class="btn" data-pdf="resumo" data-id="' + esc(r.id) + '">Imprimir</button>' : '<button class="btn primary" data-pdf="resumo" data-id="' + esc(r.id) + '">Baixar este resumo em PDF</button>') + '<a class="btn" href="#/anotacoes/' + sig.toLowerCase() + '/revisao">Treinar com as perguntas</a><a class="btn" href="#/anotacoes/' + sig.toLowerCase() + '">Anotações completas</a></div>';
    if (r.abrange && r.abrange.length) h += '<div class="card res-scope"><b>O que cai</b><ul>' + r.abrange.map(function (a) { return '<li>' + inl(a) + '</li>'; }).join('') + '</ul></div>';
    h += '<article class="card prose res-body">' + md(r.conteudo_md) + '</article>';
    return h + '<p class="muted" style="font-size:13px">Resumo atualizado em ' + dmy((r.atualizadoEm || (S.res && S.res.atualizadoEm) || '').slice(0, 10)) + (r.fonte ? ' · ' + esc(r.fonte) : '') + '</p></div>';
  }

  /* ---------- PDFs (impressão → Salvar como PDF) ---------- */
  function lastDate(sig) {
    var N = S.notes[sig] || {}, ds = [N.atualizadoEm];
    resList().forEach(function (r) { if (r.disc === sig) ds.push(r.atualizadoEm); });
    ds = ds.filter(Boolean).map(function (s) { return s.slice(0, 10); }).sort();
    return ds[ds.length - 1] || null;
  }
  function pNotas(sig) {
    var N = S.notes[sig] || {}, notas = (N.anotacoes || []).slice().sort(function (a, b) { return a.ordem - b.ordem; });
    if (!notas.length) return '<p class="p-empty">Ainda sem anotações desta disciplina.</p>';
    var h = '<section class="p-toc"><h2>Sumário</h2><ol>', u = null, k = 0;
    notas.forEach(function (n) { if ((n.unidade || '') !== u) { if (u !== null) h += '</ol></li>'; u = n.unidade || ''; h += '<li class="p-toc-u"><b>' + esc(u || 'Geral') + '</b><ol>'; } k++; h += '<li>' + esc(n.titulo) + (n.subtitulo ? ' <span>· ' + esc(n.subtitulo) + '</span>' : '') + '</li>'; });
    h += '</ol></li></ol></section>';
    u = null; k = 0;
    notas.forEach(function (n) {
      if ((n.unidade || '') !== u) { u = n.unidade || ''; h += '<h2 class="p-unit">' + esc(u || 'Geral') + '</h2>'; }
      k++;
      h += '<section class="p-note"><header class="p-nh"><span class="p-num">' + k + '</span><div><h3>' + esc(n.titulo) + '</h3>' + (n.subtitulo ? '<p class="p-sub">' + esc(n.subtitulo) + '</p>' : '') + '</div></header><div class="prose">' + md(n.conteudo_md) + '</div></section>';
    });
    return h;
  }
  function pQuest(sig) {
    var qs = ((S.notes[sig] || {}).questoes || []).slice().sort(function (a, b) { return a.ordem - b.ordem; });
    if (!qs.length) return '<p class="p-empty">Ainda sem perguntas de revisão desta disciplina.</p>';
    var temas = []; qs.forEach(function (q) { var t = q.tema || 'Geral'; if (temas.indexOf(t) < 0) temas.push(t); });
    var h = '<section class="p-howto"><b>Como usar:</b> responda às perguntas da Parte A sem consultar nada; depois confira na Parte B, que traz as respostas comentadas na mesma numeração.</section>';
    h += '<h2 class="p-unit">Parte A · Perguntas</h2>';
    var i = 0;
    temas.forEach(function (t) {
      h += '<h3 class="p-tema">' + esc(t) + '</h3><ol class="p-qlist" start="' + (i + 1) + '">';
      qs.filter(function (q) { return (q.tema || 'Geral') === t; }).forEach(function (q) { i++; h += '<li>' + esc(q.pergunta) + '</li>'; });
      h += '</ol>';
    });
    h += '<div class="p-break"></div><h2 class="p-unit">Parte B · Respostas comentadas</h2>';
    i = 0;
    temas.forEach(function (t) {
      h += '<h3 class="p-tema">' + esc(t) + '</h3>';
      qs.filter(function (q) { return (q.tema || 'Geral') === t; }).forEach(function (q) {
        i++;
        h += '<section class="p-q"><div class="p-qq"><span class="p-num">' + i + '</span><b>' + esc(q.pergunta) + '</b></div><div class="p-ans prose">' + md(q.resposta_md) + '</div>' + (q.fonte || q.ref ? '<p class="p-src">' + (q.ref ? 'Ver anotação: ' + esc(q.ref) : '') + (q.ref && q.fonte ? ' · ' : '') + (q.fonte ? 'Fonte: ' + esc(q.fonte) : '') + '</p>' : '') + '</section>';
      });
    });
    return h;
  }
  function pResumo(r) {
    var dt = resDate(r), e = resEv(r);
    return '<section class="p-res"><header class="p-rh"><span class="p-eye">' + (r.tipo === 'global' ? 'Avaliação global' : 'Avaliação') + '</span><h2>' + esc(r.titulo) + '</h2><p>' + (dt ? dmy(dt) + ' (' + wd(dt) + ')' : 'Data a definir') + (e && e.pontos ? ' · ' + esc(e.pontos) : '') + '</p></header>' +
      (r.abrange && r.abrange.length ? '<div class="callout co-resumo"><div class="co-h"><span class="co-i">≡</span>O que cai</div><div class="co-b"><ul>' + r.abrange.map(function (a) { return '<li>' + inl(a) + '</li>'; }).join('') + '</ul></div></div>' : '') +
      '<div class="prose">' + md(r.conteudo_md) + '</div></section>';
  }
  function pResumos(sig) {
    var L = resList().filter(function (r) { return r.disc === sig; }).sort(resSort);
    return L.length ? L.map(function (r, i) { return (i ? '<div class="p-break"></div>' : '') + pResumo(r); }).join('') : '<p class="p-empty">Ainda sem resumos de prova desta disciplina.</p>';
  }
  var KIND = { notas: ['Anotações das aulas', pNotas], questoes: ['Questões de revisão', pQuest], resumos: ['Resumos para provas', pResumos] };
  function printDoc(title, body, running) {
    var root = document.getElementById('printroot');
    if (!root) { root = document.createElement('div'); root.id = 'printroot'; document.body.appendChild(root); }
    root.innerHTML = '<div class="pdoc">' + body + '<p class="p-foot">Direito · Turma PUC Minas · ' + esc(semInfo(S.sem).nome) + ' · gerado em ' + dmy(iso(today())) + '. Material de estudo da turma, feito a partir das aulas, do Canvas e dos grupos. Confira sempre com os professores.</p></div>';
    var st = document.getElementById('pagestyle'); if (!st) { st = document.createElement('style'); st.id = 'pagestyle'; document.head.appendChild(st); }
    st.textContent = '@page{@top-right{content:"' + String(running || title).replace(/["\\]/g, '') + '";font:8pt sans-serif;color:#888}@bottom-right{content:counter(page);font:8pt sans-serif;color:#888}}@page:first{@top-right{content:none}@bottom-right{content:none}}';
    var old = document.title; document.title = title.replace(/[\\/:*?"<>|]/g, '-');
    document.body.classList.add('printing');
    var done = function () { document.body.classList.remove('printing'); document.title = old; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); setTimeout(done, 1500); }, 80);
  }
  function cover(t, sig, extra) {
    var d = discInfo(sig), ld = lastDate(sig), N = S.notes[sig] || {};
    var nn = (N.anotacoes || []).length, nq = (N.questoes || []).length, nr = resList().filter(function (r) { return r.disc === sig; }).length;
    return '<header class="p-cover" style="--c:' + cvar(sig) + '"><div class="p-band"><span>' + esc(sig) + '</span></div><span class="p-eye">' + esc(t) + '</span><h1>' + esc(d.nome || sig) + '</h1>' +
      '<p class="p-prof">' + esc(d.professor || '') + '</p><dl class="p-facts"><div><dt>Semestre</dt><dd>' + esc(semInfo(S.sem).nome) + '</dd></div><div><dt>Atualizado até</dt><dd>' + (ld ? dmy(ld) : '—') + '</dd></div><div><dt>Conteúdo</dt><dd>' + nn + ' anotações · ' + nq + ' questões · ' + nr + ' resumos</dd></div></dl>' +
      (extra ? '<p class="p-extra">' + esc(extra) + '</p>' : '') + '<p class="p-brand">Direito · Turma PUC Minas</p></header>';
  }
  function makePDF(kind, sig, id) {
    if (kind === 'resumo') {
      var r = resList(true).filter(function (x) { return x.id === id; })[0]; if (!r) return;
      printDoc(r.disc + ' - ' + r.titulo, cover('Resumo para prova · ' + r.titulo, r.disc) + pResumo(r), r.disc + ' · ' + r.titulo); return;
    }
    var sigs = sig ? [sig] : ORDER.filter(function (s) { return kind === 'resumos' ? resList().some(function (r) { return r.disc === s; }) : (S.notes[s] && ((S.notes[s].anotacoes || []).length || (S.notes[s].questoes || []).length)); });
    var kinds = kind === 'tudo' ? ['resumos', 'notas', 'questoes'] : [kind];
    var body = sigs.map(function (s, i) {
      return '<div class="p-disc' + (i ? ' p-break' : '') + '">' + (kind === 'tudo' ? cover('Material completo: resumos, anotações e questões', s) : cover(KIND[kind][0], s)) +
        kinds.map(function (k, j) { return (kind === 'tudo' ? '<div class="p-break"></div><h1 class="p-part" style="--c:' + cvar(s) + '">' + esc(KIND[k][0]) + '</h1>' : '') + KIND[k][1](s); }).join('') + '</div>';
    }).join('');
    var label = kind === 'tudo' ? 'Material completo' : KIND[kind][0];
    var name = (sig || 'Todas as disciplinas') + ' - ' + label + ' - ' + dmy(iso(today())).replace(/\//g, '-');
    printDoc(name, body || '<p>Nada para baixar ainda.</p>', (sig ? discInfo(sig).nome : 'Todas as disciplinas') + ' · ' + label);
  }
  function vPDF() {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Baixar em PDF</span><h1>Baixar em PDF</h1><hr class="rule"><p class="lead">Gere o PDF do que está publicado até a última atualização. Ao tocar no botão, abre a janela de impressão: escolha <b>Salvar como PDF</b> (no celular, use Compartilhar ou Imprimir → Salvar PDF).</p></div>';
    h += '<div class="card rows pdf-rows">';
    h += '<div class="pdf-row all"><div class="t"><b>Todas as disciplinas</b><p>Um único PDF com tudo</p></div><div class="pdf-b">' + [['notas', 'Anotações'], ['questoes', 'Questões'], ['resumos', 'Resumos'], ['tudo', 'Tudo']].map(function (k) { return '<button class="btn" data-pdf="' + k[0] + '" data-sig="">' + k[1] + '</button>'; }).join('') + '</div></div>';
    ORDER.forEach(function (s) {
      var d = discInfo(s), N = S.notes[s] || {}, nn = (N.anotacoes || []).length, nq = (N.questoes || []).length, nr = resList().filter(function (r) { return r.disc === s; }).length, ld = lastDate(s);
      h += '<div class="pdf-row" style="--c:' + cvar(s) + '">' + sigChip(s) + '<div class="t"><b>' + esc(d.nome || s) + '</b><p>' + nn + ' anotações · ' + nq + ' questões · ' + nr + ' resumos' + (ld ? ' · atualizado até ' + dmy(ld) : '') + '</p></div><div class="pdf-b">' +
        '<button class="btn" data-pdf="notas" data-sig="' + s + '"' + (nn ? '' : ' disabled') + '>Anotações</button>' +
        '<button class="btn" data-pdf="questoes" data-sig="' + s + '"' + (nq ? '' : ' disabled') + '>Questões</button>' +
        '<button class="btn" data-pdf="resumos" data-sig="' + s + '"' + (nr ? '' : ' disabled') + '>Resumos</button>' +
        '<button class="btn primary" data-pdf="tudo" data-sig="' + s + '"' + (nn + nq + nr ? '' : ' disabled') + '>Tudo</button></div></div>';
    });
    return h + '</div></div>';
  }

  /* ---------- avisos ---------- */
  var A = { de: '', ate: '', disc: '', tbd: true, past: false };
  function avisoText() {
    var E = evs().filter(function (e) {
      if (A.disc && e.disc !== A.disc) return false;
      if (!e.data) return A.tbd;
      if (!A.past && isPast(e)) return false;
      if (A.de && endOf(e) < A.de) return false;
      if (A.ate && e.data > A.ate) return false;
      return true;
    }).sort(byDate);
    var out = ['*AVISOS* ⚠️'];
    SECOES.forEach(function (s) {
      var list = E.filter(function (e) { return e.secao === s[0]; }); if (!list.length) return;
      out.push('', '*' + s[1] + '*');
      list.forEach(function (e) {
        var when = e.data ? (e.fim ? dm(e.data) + ' (' + wd(e.data) + ') a ' + dm(e.fim) + ' (' + wd(e.fim) + ')' : dm(e.data) + ' (' + wd(e.data) + ')') : 'Data a definir';
        out.push('• ' + e.disc + ' — ' + when + ' — ' + e.titulo + (e.pontos ? ' — ' + e.pontos : ''));
        if (e.detalhes) out.push('   ↳ ' + e.detalhes);
        if (e.grupo) out.push('   ↳ ' + e.grupo);
        if (e.status === 'prevista') out.push('   ↳ Data PREVISTA, ainda não confirmada.');
        if (e.status === 'a-confirmar') out.push('   ↳ Data A CONFIRMAR.');
      });
    });
    if (out.length === 1) out.push('', 'Nenhum item no período escolhido.');
    return out.join('\n');
  }
  function vAvisos() {
    var h = '<div class="page"><div class="head"><span class="eyebrow">Avisos</span><h1>Aviso para o WhatsApp</h1><p class="lead">Texto pronto para colar no grupo. Por padrão traz todo o restante do semestre.</p></div>';
    h += '<div class="card" style="padding:16px"><div class="form">' +
      '<label>De<input class="input" type="date" id="a-de" value="' + A.de + '"></label>' +
      '<label>Até<input class="input" type="date" id="a-ate" value="' + A.ate + '"></label>' +
      '<label>Disciplina' + sel('a-disc', A.disc, [['', 'Todas']].concat(ORDER.map(function (s) { return [s, s]; }))) + '</label>' +
      '<label class="chk"><input type="checkbox" id="a-tbd"' + (A.tbd ? ' checked' : '') + '> Incluir itens a definir</label>' +
      '<label class="chk"><input type="checkbox" id="a-past"' + (A.past ? ' checked' : '') + '> Incluir passados</label></div></div>';
    var txt = avisoText();
    h += '<div class="bar"><button class="btn primary" data-act="copy">Copiar texto</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">Enviar no WhatsApp</a></div>';
    return h + '<div class="aviso" id="aviso">' + esc(txt) + '</div></div>';
  }

  /* ---------- .ics ---------- */
  function ics() {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agenda Juridica//PT-BR', 'CALSCALE:GREGORIAN'];
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var escI = function (s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); };
    evs().filter(function (e) { return e.data; }).forEach(function (e) {
      L.push('BEGIN:VEVENT', 'UID:' + e.id + '@agenda-juridica', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + e.data.replace(/-/g, ''),
        'DTEND;VALUE=DATE:' + iso(addD(pd(endOf(e)), 1)).replace(/-/g, ''), 'SUMMARY:' + escI(e.disc + ' · ' + e.titulo + (e.status !== 'confirmada' ? ' (' + (STATUS[e.status] || e.status) + ')' : '')),
        'DESCRIPTION:' + escI([e.pontos, e.detalhes, e.grupo].filter(Boolean).join(' — ')), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar' })); a.download = 'agenda-juridica.ics'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- roteamento ---------- */
  var OLD = { calendario: 'agenda/calendario', atividades: 'agenda/atividades', disciplinas: 'agenda/disciplinas', avisos: 'agenda/avisos' };
  function route() {
    var raw = location.hash.replace(/^#\/?/, '') || '';
    var parts = raw.split('#'); S.anchor = parts[1] || '';
    var r = parts[0].split('/');
    if (OLD[r[0]]) { location.replace('#/' + OLD[r[0]]); return OLD[r[0]].split('/'); }
    return r;
  }
  function isSig(x) { return x && ORDER.indexOf(x.toUpperCase()) >= 0; }
  function render() {
    if (!S.agenda) return;
    var r = route(), h;
    document.querySelectorAll('#nav a').forEach(function (a) { if (a.dataset.r === r[0]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (r[0] === 'agenda') {
      var sub = r[1] || '';
      h = sub === 'editar' ? vEditor(r[2]) : sub === 'calendario' ? vCal() : sub === 'atividades' ? vAtiv() : sub === 'disciplinas' ? vDisc() : sub === 'encerradas' ? vPast() : sub === 'avisos' ? vAvisos() : vHome();
      h = h.replace('<div class="page">', '<div class="page">' + agendaNav(sub));
    }
    else if (r[0] === 'anotacoes' && isSig(r[1])) h = vNotebook(r[1].toUpperCase(), r[2], r[3]);
    else if (r[0] === 'anotacoes') h = vNotesHome();
    else if (r[0] === 'materiais' && isSig(r[1])) h = vMatDisc(r[1].toUpperCase());
    else if (r[0] === 'materiais') h = vMatHome();
    else if (r[0] === 'resumos' && r[1]) h = vResumo(r[1]);
    else if (r[0] === 'resumos') h = vResHome();
    else if (r[0] === 'pdf') h = vPDF();
    else if (r[0] === 'puc') h = vPuc();
    else if (r[0] === 'biblioteca') h = vBiblioteca();
    else if (r[0] === 'meus-arquivos') h = vMeus(r[1], r[2], r[3]);
    else if (r[0] === 'arquivo' && r[1]) h = vArquivo(r[1]);
    else h = vInicio();
    var focusId = document.activeElement && document.activeElement.id, pos = focusId && document.activeElement.selectionStart;
    app.innerHTML = h;
    if (focusId && document.getElementById(focusId)) { var el = document.getElementById(focusId); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { } }
    if (r[0] === 'anotacoes' && !r[1] && S.q) searchNotes(S.q);
    if (r[2] === 'n' && r[3]) { var n = document.getElementById('n-' + r[3]); if (n) setTimeout(function () { n.scrollIntoView({ block: 'start' }); }, 30); }
    if (S.anchor) { var an = document.getElementById('d-' + S.anchor); if (an) setTimeout(function () { an.scrollIntoView({ block: 'start' }); }, 30); }
    var title = { arquivo: 'Arquivo da turma', agenda: 'Agenda', anotacoes: 'Anotações', materiais: 'Materiais do Canvas', resumos: 'Resumos para provas', pdf: 'Baixar em PDF', puc: 'Calendário PUC Minas', biblioteca: 'Biblioteca', 'meus-arquivos': 'Meus arquivos' }[r[0]];
    document.title = (title ? title + ' · ' : '') + 'Direito · Turma PUC Minas';
  }
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); if (/^#\/(materiais|biblioteca)/.test(location.hash)) fetchUps(); });

  document.addEventListener('click', function (ev) {
    var ed = ev.target.closest('[data-ed]');
    if (ed) {
      var k = ed.dataset.ed;
      if (k === 'del') { if (ed.dataset.sure) { var fid = document.getElementById('ed-form').dataset.id; var old = evs().filter(function (e) { return e.id === fid; })[0]; edSend({ op: 'del', id: fid, ts: Date.now() }, 'Agenda (site): exclui ' + (old ? old.disc + ' · ' + old.titulo : fid)); } else { ed.dataset.sure = '1'; ed.textContent = 'Clique de novo para confirmar a exclusão'; } return; }
    }
    var bd = ev.target.closest('[data-bd]'); if (bd) { BQ.d = bd.dataset.bd; render(); return; }
    var t = ev.target.closest('[data-arq],[data-sem],[data-pdf],[data-act],[data-cal],[data-day],[data-go],[data-tema],[data-fc]'); if (!t) return;
    var r = route(), sig = (r[1] || '').toUpperCase();
    if (t.dataset.sem) { setSem(+t.dataset.sem); S.notes = S.notes; location.hash = '#/'; render(); return; }
    if (t.dataset.arq) { arqBaixar(t.dataset.arq); return; }
    if (t.dataset.pdf) { makePDF(t.dataset.pdf, t.dataset.sig, t.dataset.id); return; }
    if (t.dataset.act === 'sair') { try { localStorage.removeItem('aj:key'); } catch (e) { } location.hash = ''; location.reload(); }
    else if (t.dataset.act === 'ics') ics();
    else if (t.dataset.act === 'copy') {
      var txt = avisoText();
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Texto copiado'); }, function () {
        var rg = document.createRange(); rg.selectNodeContents(document.getElementById('aviso')); var s = getSelection(); s.removeAllRanges(); s.addRange(rg); toast('Texto selecionado: use Ctrl+C');
      });
    }
    else if (t.dataset.cal !== undefined) { var k = +t.dataset.cal; if (k === 0) { var d = today(); S.cal = { y: d.getFullYear(), m: d.getMonth() }; S.calSel = iso(d); } else { var nm = new Date(S.cal.y, S.cal.m + k, 1); S.cal = { y: nm.getFullYear(), m: nm.getMonth() }; } render(); }
    else if (t.dataset.day) { S.calSel = t.dataset.day; var dd = pd(t.dataset.day); if (dd.getMonth() !== S.cal.m) S.cal = { y: dd.getFullYear(), m: dd.getMonth() }; render(); }
    else if (t.dataset.go) location.hash = t.dataset.go;
    else if (t.dataset.tema) { S.fc[sig] = { tema: t.dataset.tema, order: null, i: 0, show: false }; render(); }
    else if (t.dataset.fc) {
      var st = S.fc[sig]; if (!st) return; var a = t.dataset.fc;
      if (a === 'show') st.show = true;
      else if (a === 'next') { st.i = (st.i + 1) % st.order.length; st.show = false; }
      else if (a === 'prev') { st.i = Math.max(0, st.i - 1); st.show = false; }
      else if (a === 'shuffle') { st.order = st.order.slice().sort(function () { return Math.random() - .5; }); st.i = 0; st.show = false; }
      else if (a === 'ok' || a === 'no') { var sc = LSget('score', {}); sc[sig] = sc[sig] || { ok: 0, no: 0 }; sc[sig][a]++; LSset('score', sc); st.i = (st.i + 1) % st.order.length; st.show = false; }
      render();
    }
  });
  document.addEventListener('toggle', function (ev) {
    var dt = ev.target; if (!dt.matches || !dt.matches('details.note') || !dt.open) return;
    var body = dt.querySelector('.prose'); if (body.innerHTML) return;
    var sig = route()[1].toUpperCase(), id = dt.id.slice(2);
    var n = (S.notes[sig].anotacoes || []).filter(function (x) { return x.id === id; })[0];
    body.innerHTML = md(n && n.conteudo_md);
  }, true);
  var qt;
  document.addEventListener('input', function (ev) {
    var id = ev.target.id;
    if (id === 'f-q') { clearTimeout(qt); qt = setTimeout(function () { F.q = ev.target.value; render(); }, 150); }
    if (id === 'ed-q') { clearTimeout(qt); qt = setTimeout(function () { S.edq = ev.target.value; render(); var i = document.getElementById('ed-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); }
    if (id === 'bq') { clearTimeout(qt); qt = setTimeout(function () { BQ.q = ev.target.value; var b = document.getElementById('blist'); if (b) b.innerHTML = bibList(arqList().filter(function (a) { return ORDER.indexOf(a.disc) >= 0; })); }, 150); }
    if (id === 'nq') { clearTimeout(qt); qt = setTimeout(function () { S.q = ev.target.value; searchNotes(S.q); }, 200); }
  });
  document.addEventListener('submit', function (ev) { if (ev.target.id === 'ed-form') { ev.preventDefault(); edSubmit(ev.target); } });
  document.addEventListener('change', function (ev) {
    var t = ev.target, id = t.id;
    if (t.dataset.done) { var d = LSget('done', {}); if (t.checked) d[t.dataset.done] = 1; else delete d[t.dataset.done]; LSset('done', d);
      var p = document.querySelector('.prog'), boxes = document.querySelectorAll('[data-done]'), c = 0;
      boxes.forEach(function (b) { if (b.checked) c++; });
      if (p) p.innerHTML = '<span class="track"><i style="width:' + Math.round(c / boxes.length * 100) + '%"></i></span>' + c + ' de ' + boxes.length + ' revisadas';
      return; }
    var map = { 'f-disc': [F, 'disc'], 'f-secao': [F, 'secao'], 'f-status': [F, 'status'], 'f-past': [F, 'past'], 'a-de': [A, 'de'], 'a-ate': [A, 'ate'], 'a-disc': [A, 'disc'], 'a-tbd': [A, 'tbd'], 'a-past': [A, 'past'] };
    if (map[id]) { map[id][0][map[id][1]] = t.type === 'checkbox' ? t.checked : t.value; render(); }
  });

  /* ---------- início ---------- */
  iniciar();
})();
