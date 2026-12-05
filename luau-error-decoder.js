(async function () {
  'use strict';
  const { studioPlaytests, matchStudioPlaytest } = await import('./studio-playtests.js');

  function parseLocation(text) {
    var out = {};
    var m = /((?:ServerScriptService|ReplicatedStorage|ServerStorage|StarterPlayer|StarterGui|Workspace|Players)[\w.$\- ]*):(\d+)/i.exec(text);
    if (m) { out.path = m[1]; out.line = m[2]; }
    if (/^\s*\d+:\d+:\d+/.test(text)) out.hasTimestamp = true;
    if (/StarterPlayer|StarterGui|PlayerScripts|PlayerGui/i.test(text)) out.side = 'client';
    else if (/ServerScriptService|ServerStorage/i.test(text)) out.side = 'server';
    return out;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // The share URL is built exclusively from the canonical page and a built-in rule.
  function checkUrl(rule) {
    return document.querySelector('link[rel="canonical"]').href + '#check-' + rule.id;
  }

  async function copyText(text, status, confirmation) {
    status.replaceChildren();
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = confirmation;
    } catch {
      status.textContent = 'Select and copy the text below.';
      const manual = el('textarea', 'dec-manual');
      manual.readOnly = true;
      manual.value = text;
      manual.setAttribute('aria-label', 'Text to copy');
      status.appendChild(manual);
      manual.focus();
      manual.select();
    }
  }

  function shareActions(rule) {
    const group = el('div', 'dec-share');
    const actions = el('div', 'dec-actions');
    const copy = el('button', 'btn btn-primary btn-sm', 'Copy playtest link');
    copy.type = 'button';
    const preview = el('a', 'btn btn-ghost btn-sm', 'Preview the test');
    preview.href = '#check-' + rule.id;
    const status = el('div', 'dec-hint');
    status.setAttribute('role', 'status');
    copy.addEventListener('click', () => copyText(checkUrl(rule), status, 'Link copied. Send it with the game build and the player action to repeat.'));
    actions.append(copy, preview);
    group.append(actions, el('p', 'dec-hint', 'Share the steps with a teammate. Your Output and project names stay here.'), status);
    return group;
  }

  function setupSharedCheck() {
    const panel = document.getElementById('dec-check');
    const title = document.getElementById('dec-check-title');
    const originalTitle = title.textContent;
    const kicker = document.getElementById('dec-kicker');
    const steps = document.getElementById('dec-steps');
    const outcome = document.getElementById('dec-outcome');
    const reply = document.getElementById('dec-reply');
    const status = document.getElementById('dec-reply-status');
    const forwardStatus = document.getElementById('dec-forward-status');
    let rule;
    function display() {
      rule = studioPlaytests.find(candidate => '#check-' + candidate.id === location.hash);
      panel.hidden = !rule;
      document.body.classList.toggle('viewing-check', !!rule);
      title.textContent = rule ? rule.check : originalTitle;
      kicker.textContent = rule ? 'Shared playtest' : 'Free tool';
      outcome.value = '';
      reply.disabled = true;
      status.replaceChildren();
      forwardStatus.replaceChildren();
      if (!rule) return;
      steps.replaceChildren(...rule.steps.map(step => el('li', null, step)));
      title.focus({ preventScroll: true });
      title.parentElement.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    document.getElementById('dec-forward').addEventListener('click', () => {
      if (rule) copyText(checkUrl(rule), forwardStatus, 'Link copied. Tell your tester which build and player action to try.');
    });
    outcome.addEventListener('change', () => {
      reply.disabled = !outcome.value;
      status.replaceChildren();
    });
    reply.addEventListener('click', () => {
      if (!rule || !outcome.value) return;
      const result = outcome.selectedOptions[0].textContent;
      copyText(rule.check + '\n' + result + '.\n' + checkUrl(rule), status, 'Reply copied. Paste it into your conversation.');
    });
    window.addEventListener('hashchange', display);
    display();
    return () => {
      if (!rule) return;
      history.replaceState(null, '', location.pathname + location.search);
      display();
    };
  }

  function render(text, host) {
    host.textContent = '';
    var hit = matchStudioPlaytest(text);
    var loc = parseLocation(text);

    if (!hit) {
      var none = el('div', 'dec-empty');
      none.appendChild(el('p', null, 'No known pattern matched that message.'));
      none.appendChild(el('p', 'dec-hint', 'This decoder covers the errors AI-written Luau produces most often. If your message is a common one and it is missing here, tell us and we will add it — the contact link is in the footer.'));
      host.appendChild(none);
      return;
    }

    var r = hit.rule;
    var card = el('div', 'dec-card');
    card.appendChild(el('h2', 'dec-title', r.title));

    if (loc.path || loc.side) {
      var meta = el('p', 'dec-meta');
      if (loc.path) meta.appendChild(el('code', null, loc.path + (loc.line ? ':' + loc.line : '')));
      if (loc.side) meta.appendChild(el('span', 'dec-side', loc.side === 'client' ? 'client-side script' : 'server-side script'));
      card.appendChild(meta);
    }

    card.appendChild(el('p', 'dec-why', r.why(hit.match)));
    card.appendChild(shareActions(r));

    if (r.causes && r.causes.length) {
      card.appendChild(el('h3', null, 'Most likely causes'));
      var ul = el('ul', 'dec-causes');
      r.causes.forEach(function (c) { ul.appendChild(el('li', null, c)); });
      card.appendChild(ul);
    }
    if (r.fix) {
      var fix = el('p', 'dec-fix');
      fix.appendChild(el('b', null, 'Fix: '));
      fix.appendChild(document.createTextNode(r.fix));
      card.appendChild(fix);
    }
    if (r.link) {
      var a = el('a', 'dec-link', r.link.text + ' →');
      a.href = r.link.href;
      card.appendChild(a);
    }
    host.appendChild(card);
  }

  var SAMPLE = "15:04:22.317  ServerScriptService.Tycoon:46: attempt to index nil with 'Humanoid'  -  Server - Tycoon:46";

  function setupDecoder() {
    var input = document.getElementById('dec-input');
    var out = document.getElementById('dec-output');
    var run = document.getElementById('dec-run');
    var demo = document.getElementById('dec-demo');
    if (!input || !out || !run) return;
    var closeSharedCheck = setupSharedCheck();

    function go() {
      closeSharedCheck();
      var v = input.value.trim();
      if (!v) { out.textContent = ''; out.appendChild(el('p', 'dec-hint', 'Paste an error from the Output window above.')); return; }
      try { render(v, out); }
      catch (e) { out.textContent = ''; out.appendChild(el('p', 'dec-hint', 'Could not read that. Paste the raw line from Output.')); }
    }
    run.addEventListener('click', go);
    if (demo) demo.addEventListener('click', function () { input.value = SAMPLE; go(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupDecoder, { once: true });
  else setupDecoder();
})().catch(() => {
  const out = document.getElementById('dec-output');
  if (out) out.textContent = 'The playtest guide could not load. Refresh this page to try again.';
});
