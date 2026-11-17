/* "Ask Descartes" floating chat widget. Talks to POST /api/descartes. */
(function () {
  if (window.__descartesWidget) return;
  window.__descartesWidget = true;

  var KEY = 'descartes_chat_v1';
  var MANUAL = '/descartes/game-manual.pdf';
  var TR = document.documentElement.lang === 'tr';
  var L = TR ? {
    launch: "Descartes'a Sor",
    sub: 'Cartesian Robotics #25153 · kural kitabı ve tasarım',
    close: 'Sohbeti kapat',
    ph: 'Kurallar, tasarım veya etkinlikler hakkında sorun...',
    q: 'Sorunuz',
    send: 'Soruyu gönder',
    you: 'Siz',
    exit: 'Tam ekrandan çık',
    enter: 'Tam ekran',
    unavailable: 'Asistan şu anda kullanılamıyor. Lütfen tekrar deneyin.',
    wrong: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
    hello: 'Merhaba, ben Descartes; takımın FTC rehberiyim. Kural kitabını, tasarım sürecimizi veya yarışmaların nasıl işlediğini bana sorabilirsiniz.'
  } : {
    launch: 'Ask Descartes',
    sub: 'Cartesian Robotics #25153 · rulebook & design',
    close: 'Close chat',
    ph: 'Ask about rules, design or events...',
    q: 'Your question',
    send: 'Send question',
    you: 'You',
    exit: 'Exit full screen',
    enter: 'Enter full screen',
    unavailable: 'The assistant is unavailable right now. Please try again.',
    wrong: 'Something went wrong. Please try again.',
    hello: "Hello. I am Descartes, the team's guide to FTC. Ask me about the rulebook, our design process, or how competitions work."
  };
  var GREETING = L.hello;
  var state = { open: false, full: false, messages: [] };
  var busy = false;

  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY));
    if (saved && Array.isArray(saved.messages)) state = { open: !!saved.open, full: !!saved.full, messages: saved.messages.slice(-20) };
  } catch (e) {}
  function persist() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var NS = 'http://www.w3.org/2000/svg';
  function icon(paths, size) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', size || 20); s.setAttribute('height', size || 20);
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var root = el('div', 'dsc');

  var launch = el('button', 'dsc-launch');
  launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.appendChild(icon(['M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 20.5l1.6-5.1A8.5 8.5 0 1 1 21 11.5z'], 20));
  launch.appendChild(document.createTextNode(L.launch));

  var scrim = el('div', 'dsc-scrim'); scrim.hidden = true;

  var panel = el('section', 'dsc-panel'); panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'dsc-title');

  var head = el('div', 'dsc-head');
  var heads = el('div');
  var title = el('h2', 'dsc-title', 'Descartes'); title.id = 'dsc-title';
  heads.appendChild(title);
  heads.appendChild(el('p', 'dsc-sub', L.sub));
  var close = el('button', 'dsc-close'); close.type = 'button'; close.setAttribute('aria-label', L.close);
  close.appendChild(icon(['M5 5l14 14', 'M19 5L5 19'], 20));
  var ICON_EXPAND = ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'];
  var ICON_COLLAPSE = ['M4 14h6v6', 'M20 10h-6V4', 'M14 10l7-7', 'M3 21l7-7'];
  var full = el('button', 'dsc-full-btn'); full.type = 'button';
  var tools = el('div', 'dsc-tools');
  tools.appendChild(full); tools.appendChild(close);
  head.appendChild(heads); head.appendChild(tools);

  var log = el('div', 'dsc-log');
  log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');

  var form = el('form', 'dsc-form'); form.setAttribute('autocomplete', 'off');
  var input = el('input', 'dsc-input');
  input.type = 'text'; input.name = 'q'; input.maxLength = 1000;
  input.placeholder = L.ph;
  input.setAttribute('aria-label', L.q);
  var send = el('button', 'dsc-send'); send.type = 'submit'; send.setAttribute('aria-label', L.send);
  send.appendChild(icon(['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'], 20));
  form.appendChild(input); form.appendChild(send);

  var note = el('p', 'dsc-note', 'AI answers can be wrong. Check the official game manual before relying on a ruling.');

  panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(note);
  root.appendChild(launch); root.appendChild(scrim); root.appendChild(panel);

  /* Message text: a tiny safe Markdown subset (paragraphs, - lists, **bold**, *italic*, `code`)
     built with DOM nodes only, plus "[[83]](#83)" citations turned into manual links. */
  function inline(parent, str) {
    var re = /\[\[(\d{1,3})\]\]\(#\d+\)|\[(\d{1,3})\]\(#\d+\)|\*\*([^*]+?)\*\*|\*([^*\s][^*]*?)\*|`([^`]+)`/g, last = 0, m;
    while ((m = re.exec(str))) {
      if (m.index > last) parent.appendChild(document.createTextNode(str.slice(last, m.index)));
      if (m[1] || m[2]) {
        var page = m[1] || m[2];
        var a = el('a', 'dsc-cite', 'p. ' + page);
        a.href = MANUAL + '#page=' + page; a.target = '_blank'; a.rel = 'noopener';
        parent.appendChild(a);
      } else if (m[3]) parent.appendChild(el('strong', null, m[3]));
      else if (m[4]) parent.appendChild(el('em', null, m[4]));
      else parent.appendChild(el('code', null, m[5]));
      last = re.lastIndex;
    }
    if (last < str.length) parent.appendChild(document.createTextNode(str.slice(last)));
  }
  /* While text is still arriving, hide a half-typed **bold marker or [[citation so raw symbols never flash. */
  function stripPartial(t) {
    t = t.replace(/(^|[^*])\*$/, '$1');
    if ((t.match(/\*\*/g) || []).length % 2) { var i = t.lastIndexOf('**'); t = t.slice(0, i) + t.slice(i + 2); }
    return t.replace(/\[\[?\d*\]?\]?\(?#?\d*$/, '');
  }
  function renderMd(node, text) {
    node.textContent = '';
    var list = null, para = null;
    String(text).replace(/\r/g, '').split('\n').forEach(function (line) {
      var li = line.match(/^\s*(?:[-*\u2022]|\d+[.)])\s+(.*)$/);
      if (li) {
        para = null;
        var ordered = /^\s*\d/.test(line);
        if (!list || list.ordered !== ordered) { list = el(ordered ? 'ol' : 'ul'); list.ordered = ordered; node.appendChild(list); }
        var item = el('li'); inline(item, li[1]); list.appendChild(item);
      } else if (!line.trim()) { list = null; para = null; }
      else {
        list = null;
        if (!para) { para = el('p'); node.appendChild(para); } else para.appendChild(document.createElement('br'));
        inline(para, line.trim());
      }
    });
  }
  function addMsg(role, text, extra) {
    var wrap = el('div', 'dsc-msg ' + role + (extra ? ' ' + extra : ''));
    wrap.appendChild(el('span', 'dsc-who', role === 'user' ? L.you : 'Descartes'));
    var body = el('div', 'dsc-text');
    if (role === 'assistant') renderMd(body, text); else body.textContent = text;
    wrap.appendChild(body);
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }
  function renderAll() {
    log.textContent = '';
    addMsg('assistant', GREETING);
    state.messages.forEach(function (m) { addMsg(m.role, m.content); });
  }

  /* Fullscreen: the panel fills the viewport; the page behind stops scrolling. */
  function applyFull() {
    var on = state.open && state.full;
    panel.classList.toggle('dsc-full', state.full);
    scrim.hidden = !state.open || state.full;
    document.documentElement.style.overflow = on ? 'hidden' : '';
    full.textContent = '';
    full.appendChild(icon(state.full ? ICON_COLLAPSE : ICON_EXPAND, 20));
    full.setAttribute('aria-label', state.full ? L.exit : L.enter);
    full.setAttribute('aria-pressed', state.full ? 'true' : 'false');
    full.title = state.full ? L.exit : L.enter;
  }
  function setFull(on) {
    state.full = on; persist(); applyFull();
    log.scrollTop = log.scrollHeight; input.focus();
  }

  function setOpen(open, focus) {
    state.open = open; persist();
    panel.hidden = !open;
    launch.hidden = open;
    applyFull();
    if (open) { log.scrollTop = log.scrollHeight; if (focus !== false) input.focus(); }
    else if (focus !== false) launch.focus();
  }

  launch.addEventListener('click', function () { setOpen(true); });
  close.addEventListener('click', function () { setOpen(false); });
  scrim.addEventListener('click', function () { setOpen(false); });
  full.addEventListener('click', function () { setFull(!state.full); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !state.open) return;
    if (state.full) setFull(false); else setOpen(false);   /* first Esc leaves full screen, second closes */
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; input.value = '';
    state.messages.push({ role: 'user', content: q });
    addMsg('user', q);
    var typing = addMsg('assistant', 'Thinking…', 'dsc-typing');
    var body = typing.querySelector('.dsc-text');
    fetch('/api/descartes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: state.messages.slice(-12), stream: true, lang: TR ? 'tr' : 'en' })
    }).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (!r.ok || ct.indexOf('text/event-stream') < 0) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d.reply) throw new Error(d && d.error ? d.error : L.unavailable);
          renderMd(body, d.reply); typing.classList.remove('dsc-typing');
          return d.reply;
        });
      }
      /* Server-sent events: {"d": more text}, {"r": full replacement}, {"err": message}, then [DONE].
         Free AI models send their answer in a few big bursts, so the text is revealed smoothly here. */
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = '', target = '', shown = 0, finished = false, raf = null;
      var instant = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise(function (resolve, reject) {
        function frame() {
          var backlog = target.length - shown;
          if (backlog > 0) {
            shown = instant ? target.length : Math.min(target.length, shown + Math.max(6, Math.ceil(backlog / 70)));
            renderMd(body, !finished || shown < target.length ? stripPartial(target.slice(0, shown)) : target.slice(0, shown));
            log.scrollTop = log.scrollHeight;
          }
          if (finished && shown >= target.length) { raf = null; return resolve(target); }
          raf = requestAnimationFrame(frame);
        }
        function kick() { if (!raf) raf = requestAnimationFrame(frame); }
        function fail(e) { if (raf) cancelAnimationFrame(raf); reject(e); }
        function pump() {
          return reader.read().then(function (x) {
            if (x.done) { finished = true; kick(); return; }
            buf += dec.decode(x.value, { stream: true });
            var nl;
            while ((nl = buf.indexOf('\n')) >= 0) {
              var line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
              if (line.indexOf('data:') !== 0) continue;
              var payload = line.slice(5).trim();
              if (payload === '[DONE]') { reader.cancel(); finished = true; kick(); return; }
              var j; try { j = JSON.parse(payload); } catch (e) { continue; }
              if (j.err) throw new Error(j.err);
              if (j.d) target += j.d; else if (j.r != null) { target = j.r; if (shown > target.length) shown = target.length; } else continue;
              typing.classList.remove('dsc-typing'); typing.classList.add('dsc-streaming');
              kick();
            }
            return pump();
          });
        }
        pump().catch(fail);
      });
    }).then(function (reply) {
      if (!reply) throw new Error(L.unavailable);
      typing.classList.remove('dsc-typing', 'dsc-streaming');
      state.messages.push({ role: 'assistant', content: reply });
    }).catch(function (err) {
      typing.remove();
      state.messages.pop();               /* drop the unanswered question */
      input.value = q;                    /* and give it back to the user */
      addMsg('assistant', err.message || L.wrong, 'error');
    }).then(function () {
      busy = false; send.disabled = false; persist(); input.focus();
    });
  });

  function mount() {
    document.body.appendChild(root);
    renderAll();
    if (state.open) setOpen(true, false);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
