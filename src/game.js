const lerp = (a, b, q) => a + (b - a) * q;
const Bus = { emit: (...args) => wake.net(...args) };
const wake = (() => {
  const $ = (s) => document.getElementById(s),
    screen = $('screen'),
    stage = $('stage'),
    tools = $('tools'),
    touch = $('touch');
  function fit() {
    stage.style.transform =
      'translate(-50%,-50%) scale(' + Math.min(innerWidth / 1280, innerHeight / 720) + ')';
    Art.resize();
  }
  fit();
  addEventListener('resize', fit);
  const store = {
    get(k, alt) {
      try {
        return JSON.parse(localStorage.getItem('tw1.' + k)) ?? alt;
      } catch {
        return alt;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem('tw1.' + k, JSON.stringify(v));
        return true;
      } catch {
        return false;
      }
    },
  };
  const icons = {
    host: 'M12 4v16M4 12h16M12 1a11 11 0 1 0 .01 0',
    join: 'M3 12h13m-5-5 5 5-5 5M13 3h7v18h-7',
    local:
      'M2 17v-5a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v5a2 2 0 0 1-3 2l-4-3H9l-4 3a2 2 0 0 1-3-2M5 12h5M7.5 9.5v5M15 11h.1m3 2h.1',
    solo: 'M2 13Q7 3 17 11L22 7v10l-5-4Q7 22 2 13ZM7 12h.1',
    help: 'M3 4Q7 2 12 6Q17 2 21 4v15Q17 17 12 21Q7 17 3 19ZM12 6v15',
    mute: 'M3 9h4l6-5v16l-6-5H3ZM17 9l5 6m0-6-5 6',
    sound: 'M3 9h4l6-5v16l-6-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
    full: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
    pause: 'M8 4h2v16H8ZM15 4h2v16h-2Z',
    next: 'M3 12h17m-6-6 6 6-6 6',
    back: 'M20 12H4m6-6-6 6 6 6',
    copy: 'M8 8h12v13H8zM4 16V4h11',
  };
  const svg = (k) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>';
  const crest =
    '<svg class="crest" viewBox="0 0 140 52" fill="none" stroke="currentColor"><path d="M1 34Q28 34 48 22C89 -4 104 52 76 44C55 38 50 19 66 12C86 3 102 35 139 34M12 40Q31 39 51 29C70 19 80 12 89 24Q99 38 79 41C56 48 36 20 56 15C73 9 91 39 128 40"/><circle cx="70" cy="26" r="23"/><path d="M70 14L73 24L84 26L73 28L70 38L67 28L56 26L67 24Z" fill="currentColor"/><circle cx="26" cy="25" r="1.5" fill="currentColor"/><circle cx="114" cy="25" r="1.5" fill="currentColor"/></svg>';
  const btn = (id, name, klass = 'action', icon = '', attrs = '') =>
    '<button id="' +
    id +
    '" class="' +
    klass +
    '" ' +
    attrs +
    '>' +
    (icon ? svg(icon) : '') +
    name +
    '</button>';
  const main = (id, label, attrs = '') => btn(id, label, 'action gold', '', attrs);
  const back = () => btn('back', 'Return to title', 'mini', 'back');
  const row = (...items) => '<div class="row">' + items.join('') + '</div>',
    sub = (s) => '<div class="sub">' + s + '</div>';
  const panel = (content, cl = '') =>
    '<div class="shade"><div class="panel ' + cl + '">' + content + '</div></div>';
  const modeLabel = {
    solo: 'With a spirit companion',
    host: 'Online co-op',
    guest: 'Online co-op',
    local: 'Couch co-op',
  };
  const number = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const tracks = [
    ['tide', 'moon', 'gold', 'storm'],
    ['gold', 'tide', 'ice', 'storm'],
    ['ice', 'tide', 'gold', 'storm'],
    ['gold', 'ice', 'storm', 'eclipse'],
    ['ice', 'moon', 'gold', 'eclipse'],
    ['storm', 'ice', 'storm', 'eclipse'],
  ];
  const playerName = (i) => (i ? '<span class="mist">Mist</span>' : '<span class="emb">Ember</span>');
  const pad = (n) => String(Math.floor(n)).padStart(2, '0'),
    time = (t) => pad(t / 60) + ':' + pad(t % 60);
  let page = '',
    mode = '',
    g = null,
    run = null,
    calm = false,
    muted = store.get('mute', false),
    reduced = store.get('reduced', matchMedia('(prefers-reduced-motion:reduce)').matches);
  let save = store.get('save', null),
    choices,
    chosen,
    toastTimer,
    pausePage = '',
    transition = 0;
  let version = 0,
    serial = 0,
    lastSnap = 0,
    lastAck = 0,
    remote = {},
    remoteAt = 0,
    guestClock = 0,
    sent = 0,
    target = null,
    netFX = [],
    packetId = 0,
    session = '';
  const guest = () => mode === 'guest',
    host = () => mode === 'host',
    online = () => host() || guest();
  const saved = () => save && save.index >= 0 && save.index < 24;
  // The room code stays in the fragment, outside the request to GitHub Pages.
  const web = location.protocol === 'https:' || location.protocol === 'http:';
  const inviteCode = () =>
    web && /^#join=[A-HJ-NP-Z2-9]{6}$/i.test(location.hash) ? location.hash.slice(6).toUpperCase() : '';
  async function copyInvite(asLink) {
    const value = asLink ? location.origin + location.pathname + '#join=' + Net.code : Net.pretty(Net.code);
    try {
      await navigator.clipboard.writeText(value);
      toast(asLink ? 'Invite link copied' : 'Code copied');
    } catch {
      window.prompt(asLink ? 'Copy this invite link' : 'Copy this room code', value);
    }
  }
  const link = () => Net.links.find((l) => l.up);
  const send = (m) => link()?.send(m);
  function toast(msg) {
    clearTimeout(toastTimer);
    $('toast').textContent = msg;
    toastTimer = setTimeout(() => ($('toast').textContent = ''), 2700);
  }
  function bar() {
    let round = (id, name) => btn(id, '', 'round', id, 'title="' + name + '" aria-label="' + name + '"');
    tools.className = page === 'play' ? 'play' : '';
    tools.innerHTML =
      page === 'play'
        ? round('pause', 'Pause  ·  Esc')
        : round(muted ? 'mute' : 'sound', muted ? 'Turn sound on' : 'Mute sound') +
          round('full', 'Toggle full screen');
    touch.className = page === 'play' && mode !== 'local' ? 'active' : '';
  }
  function nameOf(data) {
    const c = Math.floor(data.index / 4),
      s = data.index % 4;
    return Tide.books[c][s === 3 ? 1 : s + 3];
  }
  function route(i, won = false) {
    let a = [];
    for (let j = 0; j < 6; j++) {
      if (j) a.push('<div class="dash"></div>');
      a.push(
        '<div class="orb ' +
          (j < i || won ? 'filled' : j === i ? 'current' : '') +
          '">' +
          number[j] +
          '</div>',
      );
    }
    return '<div class="row map">' + a.join('') + '</div>';
  }
  function guide() {
    const local = mode === 'local';
    return (
      '<div class="split"><div class="col">' +
      sub(playerName(0) + (local ? '  ·  Player 1' : '  ·  Host')) +
      '<div><kbd>W A S D</kbd> <kbd>Space</kbd></div></div><div class="col">' +
      sub(playerName(1) + (local ? '  ·  Player 2' : '  ·  Guest')) +
      '<div>' +
      (local ? '<kbd>← ↑ ↓ →</kbd> <kbd>Enter</kbd>' : '<kbd>W A S D</kbd> <kbd>Space</kbd>') +
      '</div></div></div>' +
      '<p>Use the keys above or a controller’s left stick and A. Your koi fire on their own. Dash together to reflect thorns and power up your thread.</p>' +
      '<div class="line"></div><p>Spread out and sweep the <b style="color:#ffd481">gold thread</b> through enemies. It catches <b style="color:#ff8ea6">pink pearls</b>. Dodge the pointed thorns.</p>' +
      '<p>When the tide fills, swim together for a healing blast. Stay close to a fallen partner to bring them back.</p>'
    );
  }
  function show() {
    let html = '';
    if (page === 'front') {
      html =
        '<div class="shade vignette"></div><section class="home">' +
        crest +
        '<h1><span>T</span>winwake</h1><div class="kicker">A journey for two</div><nav class="nav">' +
        btn('host', 'Host online', 'btn gold', 'host') +
        btn('join', 'Join with code', 'btn', 'join') +
        btn('local', 'Couch co-op', 'btn', 'local') +
        btn('solo', 'Solo with companion', 'btn', 'solo') +
        '</nav>' +
        btn('guide', 'How to play', 'mini', 'help') +
        '</section>';
    } else if (page === 'guide') {
      html = panel(
        sub('Field guide') +
          '<h2>Swim as one</h2>' +
          guide() +
          '<p>Couch co-op uses <b>WASD + Space</b> and <b>arrows + Enter</b>.<br>Press Esc or Start to pause.</p>' +
          btn('back', 'Back', 'action gold'),
        'guide',
      );
    } else if (page === 'join') {
      html = inviteCode()
        ? panel(
            sub('Online co-op') +
              '<h2>Join your partner</h2><p>You’re invited to play as ' +
              playerName(1) +
              '.</p>' +
              '<div class="code">' +
              Net.pretty(inviteCode()) +
              '</div>' +
              main('connect', 'Join room') +
              back(),
          )
        : panel(
            sub('Online co-op') +
              '<h2>Join a voyage</h2><p>Enter the six letters and numbers from your host.</p><input id="code" placeholder="ABC123" inputmode="text" autocomplete="off" spellcheck="false" maxlength="7" aria-label="Room code">' +
              main('connect', 'Connect') +
              back(),
          );
    } else if (page === 'wait' || page === 'rejoin') {
      const h = host();
      html = panel(
        sub(h ? 'You are ' + playerName(0) : 'You are ' + playerName(1)) +
          '<h2>' +
          (page === 'rejoin'
            ? 'Voyage paused'
            : h
              ? web
                ? 'Invite your partner'
                : 'Share this code'
              : 'Joining your partner') +
          '</h2><div class="code">' +
          Net.pretty(Net.code) +
          '</div>' +
          (h && web
            ? '<p>Send a private invite link or share the code above.<br>Keep this window open while you play.</p>' +
              row(btn('invite', 'Copy invite link', 'action gold', 'copy'), btn('copy', 'Copy code'))
            : h
              ? '<p>Have your partner open Twinwake and choose <b>Join with code</b>.</p>' +
                btn('copy', 'Copy code', 'action gold', 'copy')
              : '') +
          '<div class="net" id="net"></div>' +
          back(),
      );
    } else if (page === 'ready') {
      let controls = guest()
        ? '<p id="net" class="net">Connected. Waiting for the host to choose a voyage.</p>'
        : (saved()
            ? main('continue', 'Continue  ·  ' + nameOf(save)) +
              '<small>Moon ' +
              number[Math.floor(save.index / 4)] +
              ' · ' +
              time(save.seconds) +
              ' played</small><div class="line"></div>'
            : '') +
          row(
            btn('regular', 'Standard', 'action option' + (!calm ? ' on' : '')),
            btn('calm', 'Gentle', 'action option' + (calm ? ' on' : '')),
          ) +
          '<p style="font-size:16px">' +
          (calm
            ? 'Extra hearts, slower foes and lighter guardian fights.'
            : 'The full tide. Both koi start with six hearts.') +
          '</p>' +
          btn('start', 'New voyage', saved() ? 'action' : 'action gold', 'next');
      html = panel(
        sub(modeLabel[mode]) +
          '<h2>' +
          (online() ? 'Two souls joined' : 'Choose your tide') +
          '</h2>' +
          (online()
            ? '<div class="row">' +
              playerName(0) +
              '   &nbsp; · &nbsp;  ' +
              playerName(1) +
              '</div><p>You are ' +
              playerName(+guest()) +
              '.</p>'
            : '') +
          controls +
          back(),
      );
    } else if (page === 'confirm') {
      html = panel(
        sub('One save slot') +
          '<h2>Begin again?</h2><p>A new voyage replaces your checkpoint at ' +
          nameOf(save) +
          '.</p>' +
          row(btn('cancel', 'Keep save', 'action'), main('overwrite', 'New voyage')),
      );
    } else if (page === 'chapter') {
      const c = Math.floor(run.index / 4),
        s = run.index % 4,
        b = Tide.books[c];
      html =
        '<div class="shade"><section class="sheet' +
        (s === 3 ? ' duel' : '') +
        '">' +
        route(c) +
        sub('Moon ' + number[c] + '   ·   ' + (s === 3 ? 'Guardian' : b[0])) +
        (s === 3 ? '<img alt="" class="guardian" src="' + asset['guardian' + c] + '">' : '') +
        '<h2>' +
        nameOf(run) +
        '</h2><p>' +
        (s === 0
          ? b[2]
          : s === 3
            ? 'The guardian rises. When its shield glows, cut through it with the golden thread.'
            : Tide.jobs[g.order[0]][1]) +
        '</p>' +
        (run.index === 0
          ? '<div class="sub">' +
            (mode === 'local'
              ? 'Ember · WASD + Space  &nbsp; / &nbsp;  Mist · Arrows + Enter'
              : 'Swim · WASD or arrows &nbsp; / &nbsp; Dash · Space') +
            '</div><p style="font:18px var(--sans)">Sweep the thread through spirits. Swim together when the tide is full.</p>'
          : '') +
        (guest()
          ? sub('Waiting for Ember')
          : main('begin', s === 3 ? 'Face the guardian' : 'Enter the water')) +
        '</section></div>';
    } else if (page === 'pause') {
      html = panel(
        sub(
          (online() ? 'Room ' + Net.pretty(Net.code) + '   ·   ' + Net.info() + '  ·  ' : '') +
            time(g.run.seconds),
        ) +
          '<h2>Paused</h2>' +
          guide() +
          row(
            main('resume', 'Resume'),
            btn('reduce', reduced ? 'Shake off' : 'Shake on', 'action'),
            btn('back', 'Leave voyage', 'action'),
          ) +
          '<small>Saved at the start of ' +
          g.title +
          '</small>',
        'guide',
      );
    } else if (page === 'defeat') {
      html = panel(
        sub(g.book[0]) +
          '<h2>The thread holds</h2><p>Try ' +
          g.title +
          ' again with ' +
          Math.min(3, 1 + (run.tries || 0)) +
          ' extra ' +
          (run.tries ? 'hearts' : 'heart') +
          ' each. You keep every blessing.</p>' +
          (guest() ? sub('Waiting for Ember') : main('retry', 'Try again')) +
          back(),
      );
    } else if (page === 'loot') {
      const seal = ['☼', '⋈', '∞', '〰', '❀', '◐', 'ϟ', '✧', '◇', '✦', '❋', '◌'];
      let card = (id, i, j) => {
        const a = Tide.charms[id],
          mine = mode === 'local' || i === +guest(),
          pick = chosen[i] === id;
        return (
          '<button class="pick ' +
          (pick ? 'chosen' : '') +
          '" data-pick="' +
          i +
          ',' +
          j +
          '" ' +
          (!mine || chosen[i] >= 0 ? 'disabled' : '') +
          '><div class="glyph">' +
          seal[id] +
          '</div><div><b>' +
          a[0] +
          '</b><small>' +
          (pick ? 'Chosen' : 'Rank ' + (run.traits[i][id] + 1)) +
          '</small><p>' +
          a[2] +
          '</p></div></button>'
        );
      };
      let column = (i) =>
        '<div>' +
        sub(
          playerName(i) +
            (i === +guest() && mode !== 'local' ? '  ·  You' : mode === 'solo' ? '  ·  Spirit' : ''),
        ) +
        choices[i].map((id, j) => card(id, i, j)).join('') +
        '</div>';
      html = panel(
        sub((g.s === 3 ? 'Moon shard restored' : 'Crossing complete') + '   ·   ' + g.title) +
          '<h2>Choose a blessing</h2><div class="split">' +
          column(0) +
          column(1) +
          '</div>' +
          '<small>' +
          (chosen.every((c) => c >= 0)
            ? 'Blessings bound'
            : mode === 'local'
              ? 'Ember   1 · 2 · 3    &nbsp;  /  &nbsp;  Mist   7 · 8 · 9'
              : 'Each koi keeps a gift   ·   1  /  2  /  3') +
          '</small>',
        'choices',
      );
    } else if (page === 'end') {
      html =
        '<div class="shade vignette"></div><section class="sheet ending">' +
        route(5, true) +
        sub('All six shards restored') +
        '<h2>Two lights, one sky</h2><p>At dawn the brothers let go of the thread. It stayed between them, thin as a line of moonlight across an ocean.</p><div class="line"></div>' +
        row(sub(time(run.seconds) + ' played'), sub(+run.waves + ' tides'), sub(+run.revives + ' rescues')) +
        row(
          sub(+run.kills + ' spirits'),
          sub((+run.links || 0) + ' linked dashes'),
          sub(+run.score + ' points'),
        ) +
        '<h3>Fin</h3>' +
        main('back', 'Return to title') +
        '</section>';
    }
    screen.innerHTML = html;
    bar();
    if ($('net') && page !== 'ready') $('net').textContent = Net.st;
    if (page === 'join') ($('code') || $('connect')).focus();
    const song =
      g && ['play', 'pause', 'chapter', 'defeat', 'loot', 'rejoin'].includes(page)
        ? tracks[g.c][g.s]
        : 'moon';
    Soundscape.select(song, ['pause', 'rejoin', 'defeat'].includes(page));
  }

  function checkpoint() {
    save = run;
    if (!store.set('save', run)) toast('Browser storage unavailable. Keep this window open to continue.');
  }
  function broadcast() {
    if (host() && Net.up) send({ t: 'ui', version, page, run, choices, chosen, session });
  }
  function go(where, share = true) {
    page = where;
    transition = 0;
    if (page !== 'play') resetKeys();
    if (!guest()) {
      version++;
      if (share) broadcast();
    }
    if (page === 'play') {
      remoteAt = performance.now();
      target = null;
      netFX = [];
      sent = 0;
      remote = {};
      history.length = 0;
      prevTime = 0;
    }
    show();
  }
  function title() {
    if (inviteCode()) window.history.replaceState(null, '', location.pathname + location.search);
    mode = '';
    Net.stop();
    run = g = target = choices = chosen = null;
    pausePage = '';
    calm = false;
    remote = {};
    Art.reset();
    go('front');
  }
  function chapter() {
    g = Tide.build(run);
    choices = chosen = null;
    remote = {};
    Art.reset();
    session = randId(6);
    checkpoint();
    go('chapter');
  }
  function start() {
    run = Tide.voyage(calm);
    chapter();
  }
  async function room(role, code) {
    mode = role;
    run = null;
    serial = 0;
    lastSnap = 0;
    lastAck = 0;
    remote = {};
    session = '';
    pausePage = '';
    try {
      let p = Net.start(role, code);
      go('wait', false);
      await p;
    } catch (e) {
      Net.stop();
      toast('This browser could not open the room. Try Chrome or Edge.');
    }
  }
  function pick(i, j) {
    if (page !== 'loot' || chosen[i] !== -1 || ![0, 1, 2].includes(j)) return;
    if (guest()) {
      if (i === 1) send({ t: 'pick', j, session });
      return;
    }
    chosen[i] = choices[i][j];
    broadcast();
    show();
    if (chosen.every((x) => x >= 0)) transition = 1.05;
  }
  function victory() {
    if (g.done === 'lost') {
      go('defeat');
      return;
    }
    if (run.index === 23) {
      run = Tide.advance(g);
      store.set('best', Math.max(store.get('best', 0), run.score));
      go('end');
      return;
    }
    choices = [Tide.offers(g, 0), Tide.offers(g, 1)];
    chosen = [-1, mode === 'solo' ? choices[1][0] : -1];
    go('loot');
  }
  function pause() {
    if (!['play', 'pause'].includes(page)) return;
    if (guest()) {
      send({ t: 'pause', v: version });
      return;
    }
    go(page === 'pause' ? 'play' : 'pause');
  }
  function action(id) {
    Soundscape.activate();
    Soundscape.play('click');
    switch (id) {
      case 'full':
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen?.()
        )?.catch(() => toast('Use F11 for full screen.'));
        break;
      case 'mute':
      case 'sound':
        muted = !muted;
        store.set('mute', muted);
        Soundscape.mute(muted);
        bar();
        break;
      case 'reduce':
        reduced = !reduced;
        store.set('reduced', reduced);
        show();
        break;
      case 'guide':
        go('guide');
        break;
      case 'host':
        room('host', Net.newCode());
        break;
      case 'join':
        go('join');
        break;
      case 'connect': {
        let code = inviteCode() || Net.clean($('code')?.value || '');
        if (code.length !== 6) {
          toast('Enter all six characters.');
          return;
        }
        room('guest', code);
        break;
      }
      case 'invite':
      case 'copy':
        copyInvite(id === 'invite');
        break;
      case 'local':
      case 'solo':
        mode = id;
        go('ready');
        break;
      case 'regular':
      case 'calm':
        calm = id === 'calm';
        show();
        break;
      case 'continue':
        run = JSON.parse(JSON.stringify(save));
        chapter();
        break;
      case 'start':
        if (saved()) go('confirm', false);
        else start();
        break;
      case 'overwrite':
        start();
        break;
      case 'cancel':
        go('ready');
        break;
      case 'begin':
        go('play');
        break;
      case 'resume':
      case 'pause':
        pause();
        break;
      case 'retry':
        run = { ...run, tries: (run.tries || 0) + 1, retries: run.retries + 1, seconds: g.run.seconds };
        chapter();
        go('play');
        break;
      case 'back':
        title();
        break;
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.pick) {
      Soundscape.play('click');
      pick(...b.dataset.pick.split(',').map(Number));
    } else action(b.id);
  });
  document.addEventListener('pointerdown', Soundscape.activate);
  let keys = {},
    press = [false, false],
    pads = [],
    stick = {},
    dashTouch = false,
    padState = [],
    padEdge = [false, false];
  function resetKeys() {
    keys = {};
    press = [false, false];
    stick = {};
    dashTouch = false;
    $('stick').firstElementChild.style.transform = '';
  }
  function navigate(step) {
    const buttons = [...screen.querySelectorAll('button:enabled')];
    if (buttons.length) {
      const i = buttons.indexOf(document.activeElement);
      buttons[i < 0 ? 0 : (i + step + buttons.length) % buttons.length].focus();
    }
  }
  function accept() {
    let b = document.activeElement;
    if (!screen.contains(b) || b.tagName !== 'BUTTON')
      b =
        $('begin') ||
        $('resume') ||
        $('connect') ||
        $('retry') ||
        $('continue') ||
        $('start') ||
        screen.querySelector('button:enabled');
    b?.click();
  }
  function escape() {
    if (page === 'pause' || page === 'play') pause();
    else if (page === 'confirm') go('ready');
    else if (['ready', 'wait', 'join', 'guide', 'rejoin'].includes(page)) title();
  }
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    Soundscape.activate();
    const k = e.code;
    if (k === 'Escape') {
      e.preventDefault();
      if (!e.repeat) escape();
      return;
    }
    if (page !== 'play') {
      if (e.target.tagName === 'INPUT' && k !== 'Enter') return;
      if (e.repeat) return;
      if (page === 'loot' && /^Digit[123789]$/.test(k)) {
        const n = +k.slice(-1);
        pick(mode === 'local' ? +(n > 3) : +guest(), (n - 1) % 3);
        return;
      }
      if (k.startsWith('Arrow')) {
        e.preventDefault();
        navigate(k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 1);
      }
      if (k === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        accept();
      }
      return;
    }
    if (k === 'KeyP' && !e.repeat) {
      pause();
      return;
    }
    if (k.startsWith('Arrow') || k === 'Space' || k === 'Enter') e.preventDefault();
    if (!keys[k] && !e.repeat) {
      if (k === 'Space' || k === 'ShiftLeft') press[0] = true;
      if (k === 'Enter' || k === 'ShiftRight' || k === 'NumpadEnter') press[mode === 'local' ? 1 : 0] = true;
    }
    keys[k] = true;
  });
  addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  addEventListener('blur', () => {
    resetKeys();
    if (page === 'play' && !online()) pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && page === 'play') pause();
  });
  function pollPads() {
    pads = Array.from(navigator.getGamepads?.() || [])
      .filter(Boolean)
      .slice(0, 2);
    pads.forEach((p, i) => {
      const on = (id) => !!p.buttons[id]?.pressed,
        prev = padState[i] || [],
        edge = (id) => on(id) && !prev[id];
      if (on(0) || on(9)) Soundscape.activate();
      if (edge(9)) escape();
      else if (page !== 'play') {
        if (edge(12) || edge(14)) navigate(-1);
        if (edge(13) || edge(15)) navigate(1);
        if (edge(0)) accept();
        if (edge(1)) escape();
      } else if (edge(0) || edge(7)) padEdge[i] = true;
      padState[i] = p.buttons.map((b) => b.pressed);
    });
  }
  function input(i) {
    const first = i === 0,
      one = mode !== 'local',
      k = (a, b) => ((first && keys[a]) || ((!first || one) && keys[b]) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    let d = press[i];
    press[i] = false;
    let index = mode === 'local' && pads.length === 1 ? (first ? -1 : 0) : i,
      p = pads[index];
    if (p) {
      const on = (k) => Number(p.buttons[k]?.pressed || 0);
      let a = p.axes[0] || 0,
        b = p.axes[1] || 0;
      if (Math.hypot(a, b) > 0.2) {
        x = a;
        y = b;
      }
      x += on(15) - on(14);
      y += on(13) - on(12);
      d = d || padEdge[index];
      padEdge[index] = false;
    }
    if (one && stick.x != null) {
      x = stick.x;
      y = stick.y;
    }
    if (one && dashTouch) {
      d = true;
      dashTouch = false;
    }
    let n = Math.max(1, Math.hypot(x, y));
    return { x: x / n, y: y / n, d };
  }
  const joy = $('stick');
  function moveStick(e) {
    if (!joy.hasPointerCapture(e.pointerId)) return;
    let b = joy.getBoundingClientRect(),
      x = (e.clientX - b.left) / b.width - 0.5,
      y = (e.clientY - b.top) / b.height - 0.5,
      n = Math.max(0.25, Math.hypot(x, y));
    stick = { x: x / n, y: y / n };
    joy.firstElementChild.style.transform = 'translate(' + stick.x * 47 + 'px,' + stick.y * 47 + 'px)';
  }
  joy.onpointerdown = (e) => {
    joy.setPointerCapture(e.pointerId);
    moveStick(e);
  };
  joy.onpointermove = moveStick;
  joy.onlostpointercapture = () => {
    stick = {};
    joy.firstElementChild.style.transform = '';
  };
  $('dive').onpointerdown = () => (dashTouch = true);

  // The host owns collisions and checkpoint decisions. Guests receive compact poses,
  // with interpolation for remote actors and bounded steering prediction for Mist.
  const layouts = {
    players: 'id x y vx vy a hp max cd inv dash rev',
    enemies: 'id x y r hp max k a hit dart elite',
    items: 'id x y k n v glow',
    shots: 'id x y who k vx vy',
    haz: 'id x y k a t life w',
  };
  for (let k in layouts) layouts[k] = layouts[k].split(' ');
  const fields = 't beat frame n total wait job charge chain guard surge sync syncCD'.split(' ');
  const history = [];
  // Re-simulate Mist's unacknowledged inputs for the local view. Damage and
  // objectives always come from the host, including on the slower relay.
  function predict(o, z, now) {
    let x = o.x,
      y = o.y,
      dx = o.vx,
      dy = o.vy,
      cd = o.cd,
      dash = o.dash;
    if (!history.length || !target) return { x, y };
    let k = 0,
      start = Math.max(now - 470, target.inputTime);
    for (let ms = start; ms + 8 < now; ms += 1000 / 60) {
      while (k + 1 < history.length && history[k + 1].time <= ms) k++;
      const u = history[k];
      if (!u || u.time > ms + 8) continue;
      cd -= Tide.dt;
      dash -= Tide.dt;
      if (u.d && u.n > target.ack && cd <= 0) {
        const a = u.x || u.y ? Math.atan2(u.y, u.x) : o.a;
        dx = Math.cos(a) * 875;
        dy = Math.sin(a) * 875;
        dash = 0.175;
        cd = 1.62 - 0.17 * z[3];
      }
      if (dash <= 0) {
        let speed = 252 + z[3] * 13;
        dx += (u.x * speed - dx) * 0.22;
        dy += (u.y * speed - dy) * 0.22;
      }
      x = Tide.clamp(x + dx / 60, 32, 1248);
      y = Tide.clamp(y + dy / 60, 82, 648);
    }
    return { x, y };
  }
  const round = (x) => Math.round(x * 100) / 100;
  function pack() {
    const data = {
      t: 'pose',
      v: version,
      n: ++packetId,
      f: netFX.splice(0, 96),
      score: g.run.score,
      secs: Math.floor(g.run.seconds),
      meta: fields.map((k) => (typeof g[k] === 'number' ? round(g[k]) : g[k])),
    };
    for (const k in layouts)
      data[k] = g[k].map((o) => layouts[k].map((a) => (typeof o[a] === 'number' ? round(o[a]) : o[a] || 0)));
    data.ack = lastAck;
    data.age = Math.max(0, Math.round(performance.now() - remoteAt));
    return data;
  }
  function playFX(a) {
    Art.effects(a);
    for (let [k] of a) Soundscape.play(k);
  }
  function unpack(m) {
    if (!g || page !== 'play' || m.v !== version || m.n <= lastSnap) return;
    lastSnap = m.n;
    guestClock = performance.now();
    target = {};
    target.ack = m.ack;
    target.inputTime = (history.find((h) => h.n === m.ack)?.time ?? guestClock) + m.age;
    fields.forEach((k, i) => (g[k] = m.meta[i]));
    g.run.score = m.score;
    g.run.seconds = m.secs;
    for (let k in layouts) {
      const keys = layouts[k],
        old = new Map(g[k].map((o) => [o.id, o]));
      target[k] = m[k].map((row) => Object.fromEntries(keys.map((s, i) => [s, row[i]])));
      g[k] = target[k].map((o) => {
        const prev = old.get(o.id),
          q = { ...o };
        if (prev && Tide.dist(o, prev) < 210) {
          q.x = prev.x;
          q.y = prev.y;
        }
        if (k === 'players') q.z = run.traits[q.id];
        return q;
      });
    }
    playFX(m.f);
  }
  function smooth(dt, u) {
    if (!target || !g) return;
    let now = performance.now(),
      age = Math.min(0.145, (now - guestClock) / 1000);
    const a = 1 - Math.exp(-dt * 33);
    for (let k in layouts) {
      for (let i = 0; i < g[k].length; i++) {
        let p = g[k][i],
          o = target[k][i];
        if (!o) continue;
        let x = o.x,
          y = o.y;
        if (k === 'shots') {
          x += o.vx * age;
          y += o.vy * age;
        }
        if (k === 'players' && o.hp) {
          if (i === 1) {
            ({ x, y } = predict(o, p.z, now));
            if (u.x || u.y) p.a = Math.atan2(u.y, u.x);
          } else {
            x += o.vx * age;
            y += o.vy * age;
          }
          x = Tide.clamp(x, 32, 1248);
          y = Tide.clamp(y, 82, 648);
        }
        p.x = lerp(p.x, x, a);
        p.y = lerp(p.y, y, a);
      }
    }
  }
  function guestUI(m) {
    if (!['ready', 'chapter', 'play', 'defeat', 'pause', 'end', 'loot'].includes(m.page)) return;
    version = m.version;
    if (m.run && session !== m.session) {
      session = m.session;
      run = m.run;
      g = Tide.build(run);
      Art.reset();
      lastSnap = 0;
      remote = {};
    }
    if (m.page === 'end') run = m.run;
    chosen = m.chosen;
    choices = m.choices;
    go(m.page, false);
  }
  function net(type, msg, l) {
    if (!online()) return;
    if (type === 'net' && $('net') && page !== 'ready') $('net').textContent = msg;
    if (type === 'netfail') toast(msg);
    if (type === 'peer') {
      lastSnap = lastAck = 0;
      remote = {};
      target = null;
      if (!msg) {
        if (host() && page !== 'wait' && page !== 'rejoin') pausePage = page === 'play' ? 'pause' : page;
        if (page !== 'end') go('rejoin', false);
        return;
      }
      if (host()) {
        let back = pausePage && pausePage !== 'confirm' ? pausePage : 'ready';
        pausePage = '';
        go(back);
        if (page === 'loot' && chosen.every((x) => x >= 0)) transition = 1.1;
      }
    }
    if (type !== 'packet' || !l.up) return;
    if (guest()) {
      if (msg.t === 'ui') guestUI(msg);
      if (msg.t === 'pose') unpack(msg);
      return;
    }
    if (msg.t === 'keys' && page === 'play' && msg.v === version && msg.n > lastAck) {
      lastAck = msg.n;
      remoteAt = performance.now();
      const axis = (x) => Tide.clamp(+x || 0, -1, 1);
      remote = { x: axis(msg.x), y: axis(msg.y), d: remote.d || !!msg.d };
    } else if (msg.t === 'dash' && page === 'play' && msg.v === version) remote.d = true;
    else if (msg.t === 'pause' && msg.v === version) pause();
    else if (msg.t === 'pick' && msg.session === session) pick(1, msg.j);
  }
  let accum = 0,
    nowThen = performance.now(),
    prev = '',
    prevTime = 0;
  function frame(now) {
    let dt = Math.min(0.1, Math.max(0, (now - nowThen) / 1000));
    nowThen = now;
    pollPads();
    if (transition > 0 && page === 'loot' && (transition -= dt) <= 0) {
      run = Tide.advance(g, chosen);
      chapter();
    }
    if (page === 'play') {
      let l = link();
      const u = input(0);
      if (guest()) {
        const dir = round(u.x) + ',' + round(u.y);
        if (l && (dir !== prev || u.d || now - prevTime > (l.relay ? 91 : 37))) {
          prevTime = now;
          prev = dir;
          const key = { t: 'keys', v: version, n: ++serial, x: round(u.x), y: round(u.y), d: u.d };
          history.push({ ...key, time: performance.now() });
          if (history.length > 70) history.shift();
          l.sendU(key);
          if (u.d) l.send({ t: 'dash', v: version });
        }
        smooth(dt, u);
      } else {
        accum += dt;
        const v = mode === 'local' ? input(1) : remote;
        if (host() && now - remoteAt > 800) {
          v.x = v.y = 0;
          if (now - remoteAt > 3400) {
            pause();
            toast('Waiting for a response. The voyage is paused.');
          }
        }
        if (accum < Tide.dt) {
          press[0] = u.d;
          press[1] = v.d;
        }
        while (page === 'play' && accum >= Tide.dt) {
          Tide.step(g, [u, mode === 'solo' ? Tide.guide(g, 1, true) : v]);
          u.d = v.d = false;
          accum -= Tide.dt;
          if (g.fx.length) {
            playFX(g.fx);
            if (l) netFX.push(...g.fx.filter((f) => f[0] !== 'spark' && f[0] !== 'cut'));
            g.fx.length = 0;
          }
          if (g.done) {
            victory();
            accum = 0;
            break;
          }
        }
        if (l && now - sent > (l.relay ? 116 : 37) && page === 'play') {
          l.sendPose(pack());
          sent = now;
          netFX.length = 0;
        }
      }
    } else accum = 0;
    const active = page === 'play' || page === 'pause',
      bg = page === 'end' ? 6 : (g?.c ?? -1);
    Art.draw(active ? g : null, page === 'pause' ? 0 : dt, bg, reduced);
    requestAnimationFrame(frame);
  }
  Soundscape.mute(muted);
  const landing = () => go(inviteCode() ? 'join' : 'front');
  addEventListener('hashchange', () => {
    if (page === 'front' || page === 'join') landing();
  });
  landing();
  requestAnimationFrame(frame);
  return {
    net,
    get state() {
      return { g, page, mode, run, chosen };
    },
  };
})();
