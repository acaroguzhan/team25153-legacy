/* "Ask Descartes" floating chat widget. Talks to POST /api/descartes. */
(function () {
  if (window.__descartesWidget) return;
  window.__descartesWidget = true;

  var KEY = 'descartes_chat_v1';
  var MANUAL = '/descartes/game-manual.pdf';
  var GREETING = "Hello. I am Descartes, the team's guide to FTC. Ask me about the rulebook, our design process, or how competitions work.";
  var state = { open: false, messages: [] };
  var busy = false;

  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY));
    if (saved && Array.isArray(saved.messages)) state = { open: !!saved.open, messages: saved.messages.slice(-20) };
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
  launch.appendChild(document.createTextNode('Ask Descartes'));

  var scrim = el('div', 'dsc-scrim'); scrim.hidden = true;

  var panel = el('section', 'dsc-panel'); panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'dsc-title');

  var head = el('div', 'dsc-head');
  var heads = el('div');
  var title = el('h2', 'dsc-title', 'Descartes'); title.id = 'dsc-title';
  heads.appendChild(title);
  heads.appendChild(el('p', 'dsc-sub', 'Cartesian Robotics #25153 · rulebook & design'));
  var close = el('button', 'dsc-close'); close.type = 'button'; close.setAttribute('aria-label', 'Close chat');
  close.appendChild(icon(['M5 5l14 14', 'M19 5L5 19'], 20));
  head.appendChild(heads); head.appendChild(close);

  var log = el('div', 'dsc-log');
  log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');

  var form = el('form', 'dsc-form'); form.setAttribute('autocomplete', 'off');
  var input = el('input', 'dsc-input');
  input.type = 'text'; input.name = 'q'; input.maxLength = 1000;
  input.placeholder = 'Ask about rules, design or events...';
  input.setAttribute('aria-label', 'Your question');
  var send = el('button', 'dsc-send'); send.type = 'submit'; send.setAttribute('aria-label', 'Send question');
  send.appendChild(icon(['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'], 20));
  form.appendChild(input); form.appendChild(send);

  var note = el('p', 'dsc-note', 'AI answers can be wrong. Check the official game manual before relying on a ruling.');

  panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(note);
  root.appendChild(launch); root.appendChild(scrim); root.appendChild(panel);

  /* Message text: plain text only, with "[[83]](#83)" citations turned into manual links. */
  function fillText(node, text) {
    var clean = String(text).replace(/\*\*/g, '');
    var re = /\[\[(\d{1,3})\]\]\(#\d+\)|\[(\d{1,3})\]\(#\d+\)/g, last = 0, m;
    while ((m = re.exec(clean))) {
      if (m.index > last) node.appendChild(document.createTextNode(clean.slice(last, m.index)));
      var page = m[1] || m[2];
      var a = el('a', null, '[p. ' + page + ']');
      a.href = MANUAL + '#page=' + page; a.target = '_blank'; a.rel = 'noopener';
      node.appendChild(a);
      last = re.lastIndex;
    }
    if (last < clean.length) node.appendChild(document.createTextNode(clean.slice(last)));
  }
  function addMsg(role, text, extra) {
    var wrap = el('div', 'dsc-msg ' + role + (extra ? ' ' + extra : ''));
    wrap.appendChild(el('span', 'dsc-who', role === 'user' ? 'You' : 'Descartes'));
    var body = el('p', 'dsc-text');
    if (role === 'assistant') fillText(body, text); else body.textContent = text;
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

  function setOpen(open, focus) {
    state.open = open; persist();
    panel.hidden = scrim.hidden = !open;
    launch.hidden = open;
    if (open) { log.scrollTop = log.scrollHeight; if (focus !== false) input.focus(); }
    else if (focus !== false) launch.focus();
  }

  launch.addEventListener('click', function () { setOpen(true); });
  close.addEventListener('click', function () { setOpen(false); });
  scrim.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) setOpen(false); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; input.value = '';
    state.messages.push({ role: 'user', content: q });
    addMsg('user', q);
    var typing = addMsg('assistant', 'Thinking…', 'dsc-typing');
    fetch('/api/descartes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: state.messages.slice(-12) })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || !d.reply) throw new Error(d && d.error ? d.error : 'The assistant is unavailable right now. Please try again.');
        return d.reply;
      });
    }).then(function (reply) {
      typing.remove();
      state.messages.push({ role: 'assistant', content: reply });
      addMsg('assistant', reply);
    }).catch(function (err) {
      typing.remove();
      state.messages.pop();               /* drop the unanswered question */
      input.value = q;                    /* and give it back to the user */
      addMsg('assistant', err.message || 'Something went wrong. Please try again.', 'error');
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
