// Adapted from Hushabye Hollow. A WebRTC pair with encrypted broker fallback.
const VER = 2701,
  ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const BROKERS = [
  'wss://test.mosquitto.org:8081/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker-cn.emqx.io:8084/mqtt',
];
const CODEC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  enc8 = new TextEncoder(),
  dec8 = new TextDecoder();
const b64 = (u) => {
    let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(s);
  },
  unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  hexs = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
let identity;
const myUid = () => (identity ||= randId(8));
const randId = (n) => hexs(crypto.getRandomValues(new Uint8Array(n)));

class Mqtt {
  // the smallest useful MQTT 3.1.1 client
  constructor(url, sub, onmsg, onst) {
    this.url = url;
    this.sub = sub;
    this.onmsg = onmsg;
    this.onst = onst;
    this.ok = false;
    this.dead = false;
    this.open();
  }
  open() {
    if (this.dead) return;
    let ws;
    try {
      ws = this.ws = new WebSocket(this.url, 'mqtt');
    } catch {
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.buf = new Uint8Array(0);
    ws.onopen = () => {
      const id = enc8.encode('c' + randId(8));
      this.raw(0x10, [0, 4, 77, 81, 84, 84, 4, 2, 0, 50, 0, id.length, ...id]);
    };
    ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
    ws.onclose = () => {
      this.ok = false;
      clearInterval(this.pt);
      this.onst?.();
      if (!this.dead) this.rt = setTimeout(() => this.open(), (Net.up ? 45000 : 6500) + Math.random() * 3000);
    };
    ws.onerror = () => {};
  }
  raw(h, body) {
    const b = body instanceof Uint8Array ? body : Uint8Array.from(body),
      L = [];
    let n = b.length;
    do {
      let d = n & 127;
      n >>= 7;
      if (n) d |= 128;
      L.push(d);
    } while (n);
    const o = new Uint8Array(1 + L.length + b.length);
    o[0] = h;
    o.set(L, 1);
    o.set(b, 1 + L.length);
    if (this.ws.readyState === 1) this.ws.send(o);
  }
  feed(d) {
    const b = new Uint8Array(this.buf.length + d.length);
    b.set(this.buf);
    b.set(d, this.buf.length);
    let p = 0;
    for (;;) {
      if (b.length - p < 2) break;
      let n = 0,
        s = 0,
        q = p + 1,
        ok = false;
      while (q < b.length && s < 28) {
        const c = b[q++];
        n |= (c & 127) << s;
        s += 7;
        if (!(c & 128)) {
          ok = true;
          break;
        }
      }
      if (!ok || b.length - q < n) break;
      const ty = b[p] >> 4,
        body = b.subarray(q, q + n);
      p = q + n;
      if (ty === 2) {
        if (body[1] !== 0) {
          this.ws.close();
          break;
        }
        const t = enc8.encode(this.sub);
        this.raw(0x82, [0, 1, t.length >> 8, t.length & 255, ...t, 0]);
        this.pt = setInterval(() => this.raw(0xc0, []), 22000);
      } else if (ty === 9) {
        this.ok = true;
        this.onst?.();
      } else if (ty === 3) {
        const tl = (body[0] << 8) | body[1];
        this.onmsg(body.slice(2 + tl), this);
      }
    }
    this.buf = b.slice(p);
  }
  pub(topic, u8) {
    if (!this.ok) return;
    const t = enc8.encode(topic),
      o = new Uint8Array(2 + t.length + u8.length);
    o[0] = t.length >> 8;
    o[1] = t.length & 255;
    o.set(t, 2);
    o.set(u8, 2 + t.length);
    this.raw(0x30, o);
  }
  close() {
    this.dead = true;
    clearTimeout(this.rt);
    clearInterval(this.pt);
    try {
      this.ws.close();
    } catch {}
  }
}
class Meet {
  // PeerJS's free matchmaking server, spoken by hand
  constructor(id, onmsg, onst) {
    this.id = id;
    this.onmsg = onmsg;
    this.onst = onst;
    this.ok = false;
    this.dead = false;
    this.tok = randId(6);
    this.open();
  }
  open() {
    if (this.dead) return;
    let ws;
    try {
      ws = this.ws = new WebSocket(
        `wss://0.peerjs.com/peerjs?key=peerjs&id=${this.id}&token=${this.tok}&version=1.5.4`,
      );
    } catch {
      return;
    }
    ws.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'OPEN') {
        this.ok = true;
        this.onst?.();
      } else if (m.type === 'OFFER' && m.payload && m.payload.d) {
        try {
          this.onmsg(unb64(m.payload.d), m.src);
        } catch {}
      } else if (m.type === 'ID-TAKEN') {
        this.taken = 1;
      }
    };
    ws.onopen = () => {
      this.hb = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000);
    };
    ws.onclose = () => {
      this.ok = false;
      clearInterval(this.hb);
      this.onst?.();
      if (!this.dead) this.rt = setTimeout(() => this.open(), (Net.up ? 45000 : 4800) + Math.random() * 2000);
    };
    ws.onerror = () => {};
  }
  send(dst, u8) {
    if (this.ok && dst) this.ws.send(JSON.stringify({ type: 'OFFER', dst, payload: { d: b64(u8) } }));
  }
  close() {
    this.dead = true;
    clearTimeout(this.rt);
    clearInterval(this.hb);
    try {
      this.ws.close();
    } catch {}
  }
}

// The host sits in the middle and has one Link per friend. A guest has a single Link, to the host, who passes on what the friends tell each other.
const MAXP = 2;
class Link {
  constructor(o) {
    this.id = 0;
    this.pj = this.uid = '';
    Object.assign(this, o);
    this.tag = this.g.slice(0, 4);
    this.born = performance.now();
    this.rtt = 0;
    this.last = 0;
    this.up = this.relay = false;
    this.fresh();
  }
  fresh() {
    this.rq = [];
    this.rs = 0;
    this.rn = 0;
    this.rh = new Map();
    this.inb = '';
  }
  cut() {
    const pc = this.pc;
    this.pc = null;
    this.r = this.u = null;
    if (pc) {
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {}
    }
  }
  kill() {
    this.up = this.relay = false;
    this.gone = 1;
    this.cut();
  }
  out(o) {
    return Net.out({ ...o, g: this.g }, this.pj);
  }

  // ── getting connected
  mkpc() {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: ICE }));
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === 'failed') {
        if (this.up && !this.relay) this.lost();
        else this.icF = 1;
      }
    };
    return pc;
  }
  gathered(pc) {
    return new Promise((r) => {
      if (pc.iceGatheringState === 'complete') return r();
      const t = setTimeout(r, 2200);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(t);
          r();
        }
      };
    });
  }
  async offer() {
    const pc = this.mkpc();
    this.off = null;
    this.offT = performance.now();
    Net.status('Someone is joining…');
    this.wire(
      pc.createDataChannel('r', { ordered: true }),
      pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }),
    );
    await pc.setLocalDescription(await pc.createOffer());
    await this.gathered(pc);
    if (this.pc !== pc) return;
    this.off = { k: 'offer', sdp: pc.localDescription.sdp };
    this.out(this.off);
  }
  async answer(m) {
    if (this.pc) {
      if (this.ans) this.out(this.ans);
      return;
    }
    Net.status('Found it. Connecting…');
    const pc = this.mkpc(),
      ch = {};
    this.ansT = performance.now();
    pc.ondatachannel = (e) => {
      ch[e.channel.label] = e.channel;
      if (ch.r && ch.u) this.wire(ch.r, ch.u);
    };
    await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await this.gathered(pc);
    if (this.pc !== pc) return;
    this.ans = { k: 'answer', sdp: pc.localDescription.sdp };
    this.out(this.ans);
  }
  wire(r, u) {
    u.binaryType = r.binaryType = 'arraybuffer';
    const go = () => {
      if (r.readyState === 'open' && u.readyState === 'open' && !this.up && !this.gone) {
        this.r = r;
        this.u = u;
        this.opened();
      }
    };
    r.onopen = u.onopen = go;
    r.onmessage = (e) => this.rin(e.data);
    u.onmessage = (e) => this.uin(e.data);
    r.onclose = () => {
      if (this.r === r && this.up) this.lost();
    };
    go();
  }
  goRelay() {
    this.cut();
    this.relay = true;
    this.fresh();
    this.opened();
  }
  opened() {
    this.up = true;
    this.last = performance.now();
    this.inb = '';
    Net.status(
      Net.role === 'host' ? Net.room_() : this.relay ? 'Connected through the relay.' : 'Connected directly.',
    );
    Bus.emit('peer', true, this);
    if (Net.role === 'guest') Bus.emit('guestup', this);
  }
  lost() {
    if (this.gone) return;
    const was = this.up;
    this.kill();
    Net.links = Net.links.filter((l) => l !== this);
    if (was) Bus.emit('peer', false, this);
    Net.closed();
  }

  // ── talking
  send(m) {
    this.put(JSON.stringify(m));
  }
  put(s) {
    if (!this.up) return;
    Net.stats.tx += s.length;
    if (s.length < 15000) return this.rout(s);
    for (let i = 0; i < s.length; i += 14000)
      this.rout((i + 14000 >= s.length ? '\x02' : '\x01') + s.slice(i, i + 14000));
  }
  rout(s) {
    if (this.relay) {
      const q = { n: ++this.rs, s, t: performance.now() };
      this.rq.push(q);
      this.rsend(q);
    } else if (this.r && this.r.readyState === 'open') this.r.send(s);
  }
  sendU(m) {
    if (!this.up) return;
    if (this.relay) {
      const b = m instanceof ArrayBuffer ? new Uint8Array(m) : enc8.encode(JSON.stringify(m)),
        o = new Uint8Array(b.length + 1);
      o[0] = m instanceof ArrayBuffer ? 3 : 2;
      o.set(b, 1);
      this.rpub(o);
    } else if (this.u && this.u.readyState === 'open' && this.u.bufferedAmount < 60000)
      this.u.send(m instanceof ArrayBuffer ? m : JSON.stringify(m));
  }
  rin(s) {
    this.last = performance.now();
    if (typeof s !== 'string') return;
    Net.stats.rx += s.length;
    const c = s.charCodeAt(0);
    if (c === 1) {
      if (this.inb.length < 3e7) this.inb += s.slice(1);
      return;
    }
    if (c === 2) {
      s = this.inb + s.slice(1);
      this.inb = '';
    }
    let m;
    try {
      m = JSON.parse(s);
    } catch {
      return;
    }
    this.route(m);
  }
  uin(d) {
    this.last = performance.now();
    if (typeof d === 'string') {
      Net.stats.rx += d.length;
      let m;
      try {
        m = JSON.parse(d);
      } catch {
        return;
      }
      this.route(m);
    } else if (d instanceof ArrayBuffer && Net.role === 'guest') this.inflate(d);
  }
  async sendPose(m) {
    if (!this.relay || !window.CompressionStream) return this.sendU(m);
    try {
      const stream = new Blob([JSON.stringify(m)]).stream().pipeThrough(new CompressionStream('deflate'));
      this.sendU(await new Response(stream).arrayBuffer());
    } catch {
      this.sendU(m);
    }
  }
  async inflate(data) {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
      const reader = stream.getReader();
      let s = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        s += dec8.decode(value);
        if (s.length > 65536) {
          reader.cancel();
          return;
        }
      }
      if (this.up) this.route(JSON.parse(s));
    } catch {}
  }
  route(m) {
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'pi') return this.sendU({ t: 'po', n: m.n });
    if (m.t === 'po') {
      const r = performance.now() - m.n;
      this.rtt = this.rtt ? lerp(this.rtt, r, 0.3) : r;
      return;
    }
    Bus.emit('packet', m, this);
  }
  // relay: numbered, acknowledged, resent when lost. Two bytes in front say which of the guests a packet belongs to
  async rpub(u8) {
    const c = await Net.seal(u8),
      o = new Uint8Array(c.length + 3);
    o[0] = 82;
    o[1] = parseInt(this.tag.slice(0, 2), 16);
    o[2] = parseInt(this.tag.slice(2), 16);
    o.set(c, 3);
    Net.mq?.[this.rb]?.pub(Net.room + '/' + (Net.role === 'host' ? 'g' : 'h'), o);
  }
  rsend(q) {
    q.t = performance.now();
    const b = enc8.encode(q.s),
      o = new Uint8Array(5 + b.length);
    o[0] = 0;
    new DataView(o.buffer).setUint32(1, q.n);
    o.set(b, 5);
    this.rpub(o);
  }
  resend() {
    const t = performance.now();
    let k = 0;
    for (const q of this.rq) if (t - q.t > 2500 && k++ < 12) this.rsend(q);
  }
  relayIn(u) {
    this.last = performance.now();
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
    if (u[0] === 1) {
      const n = v.getUint32(1);
      this.rq = this.rq.filter((q) => q.n > n);
      return;
    }
    if (u[0] === 2) return this.uin(dec8.decode(u.subarray(1)));
    if (u[0] === 3) return this.uin(u.slice(1).buffer);
    if (u[0] === 0) {
      const n = v.getUint32(1);
      if (n > this.rn) this.rh.set(n, dec8.decode(u.subarray(5)));
      const out = [];
      while (this.rh.has(this.rn + 1)) {
        this.rn++;
        out.push(this.rh.get(this.rn));
        this.rh.delete(this.rn);
      }
      const a = new Uint8Array(5);
      a[0] = 1;
      new DataView(a.buffer).setUint32(1, this.rn);
      this.rpub(a);
      for (const s of out) this.rin(s);
    }
  }
  info() {
    return this.up ? (this.relay ? 'relay · ' : '') + Math.round(this.rtt) + ' ms' : 'offline';
  }
}
// things you only see or hear: not worth catching up on

const DIFFV =
  'Not everyone has the same version of the game. Reload the page, or get the newest file, on every computer.';

const Net = {
  role: '',
  code: '',
  st: '',
  links: [],
  seen: new Set(),
  stats: { tx: 0, rx: 0 },
  get up() {
    return this.links.some((l) => l.up);
  },
  get relay() {
    return this.links.some((l) => l.up && l.relay);
  },

  newCode() {
    let s = '';
    for (const b of crypto.getRandomValues(new Uint8Array(6))) s += CODEC[b % 32];
    return s;
  },
  clean: (s) =>
    String(s)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, ''),
  pretty: (c) => c.slice(0, 3) + '-' + c.slice(3),
  async keys(code) {
    if (!crypto.subtle)
      throw new Error('This browser blocks encryption for local files. Try Chrome or Edge.');
    const base = await crypto.subtle.importKey('raw', enc8.encode('twinwake-v1:' + code), 'PBKDF2', false, [
        'deriveBits',
      ]),
      d = async (s) =>
        new Uint8Array(
          await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: enc8.encode(s), iterations: 120000 },
            base,
            256,
          ),
        );
    this.key = await crypto.subtle.importKey('raw', await d('key'), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.room = hexs((await d('room')).subarray(0, 12));
  },
  async seal(u8) {
    const iv = crypto.getRandomValues(new Uint8Array(12)),
      c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, u8)),
      o = new Uint8Array(12 + c.length);
    o.set(iv);
    o.set(c, 12);
    return o;
  },
  async open_(u8) {
    try {
      return new Uint8Array(
        await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(0, 12) }, this.key, u8.subarray(12)),
      );
    } catch {
      return null;
    }
  },
  status(s) {
    this.st = s;
    Bus.emit('net', s);
  },
  room_() {
    return this.up ? 'Everyone is here.' : 'Room open. Waiting for your partner…';
  },

  // ── introduction phase
  async start(role, code) {
    this.stop();
    this.role = role;
    this.code = code;
    this.t0 = performance.now();
    this.bn = this.warned = this.twin = 0;
    if (role === 'guest') this.links = [new Link({ g: randId(5) })];
    this.status(role === 'host' ? 'Opening the room…' : 'Looking for the room…');
    const run = (this.run = {});
    await this.keys(code);
    if (this.run !== run) return;
    const top = role === 'host' ? 'h' : 'g',
      st = () => this.lines();
    this.greet();
    this.mq = BROKERS.map((u, i) => new Mqtt(u, this.room + '/' + top, (d) => this.mqIn(d, i), st));
    this.timer = setInterval(() => this.beat(), 1000);
    this.lines();
  },
  greet() {
    this.meet?.close();
    this.pjid = this.room + (this.role === 'host' ? 'h' : this.links[0].g);
    this.meet = new Meet(
      this.pjid,
      (u) => this.sig(u),
      () => this.lines(),
    );
  },
  lines() {
    const n = (this.meet?.ok ? 1 : 0) + (this.mq || []).filter((m) => m.ok).length;
    this.ways = n;
    if (this.role === 'host' && this.links.every((l) => l.up))
      this.status(n || this.up ? this.room_() : 'Opening the room…');
    if (n && this.role === 'guest' && !this.up && !this.links[0]?.pc) this.join();
  },
  stop() {
    this.run = null;
    clearInterval(this.timer);
    for (const l of this.links) l.kill();
    this.links = [];
    this.meet?.close();
    (this.mq || []).forEach((m) => m.close());
    this.meet = null;
    this.mq = null;
    this.role = '';
    this.seen.clear();
  },
  async out(o, pj) {
    const m0 = { ...o, i: randId(6) },
      u = await this.seal(enc8.encode(JSON.stringify(m0))),
      m = new Uint8Array(u.length + 1);
    m[0] = 83;
    m.set(u, 1);
    if (!this.meet) return;
    this.meet.send(this.role === 'host' ? pj : this.room + 'h', u);
    for (const q of this.mq || []) q.pub(this.room + '/' + (this.role === 'host' ? 'g' : 'h'), m);
  },
  async mqIn(d, i) {
    if (d[0] === 83) return this.sig(d.subarray(1));
    if (d[0] !== 82) return;
    const tg = hexs(d.subarray(1, 3)),
      l = this.links.find((q) => q.relay && q.rb === i && q.tag === tg);
    if (!l) return;
    const u = await this.open_(d.subarray(3));
    if (u && !l.gone) l.relayIn(u);
  },
  async sig(u) {
    const p = await this.open_(u);
    if (!p) return;
    let m;
    try {
      m = JSON.parse(dec8.decode(p));
    } catch {
      return;
    }
    if (this.seen.has(m.i)) return;
    this.seen.add(m.i);
    if (this.seen.size > 500) this.seen.clear();
    if (this.role === 'host') return this.knock(m);
    const l = this.links[0];
    if (!l || m.g !== l.g || l.up) return;
    if (m.k === 'offer') l.answer(m);
    else if (m.k === 'full') this.status(`That room already has two players. Still trying…`);
    else if (m.k === 'ver') this.fail(DIFFV);
    else if (m.k === 'relayok') {
      l.rb = m.b;
      l.goRelay();
    } else if (m.k === 'twin' && ++this.twin > 3) {
      this.twin = 0;
      identity = randId(8);
    } // the room says you are in there already: this is a second window in the same browser, so it plays as somebody else
  },
  async knock(m) {
    // host: somebody at the door
    const t = performance.now();
    let l = this.links.find((q) => q.g === m.g);
    if (m.k === 'join') {
      if (m.v !== VER) return this.out({ k: 'ver', g: m.g }, m.pj);
      if (l && (l.up || t - l.offT < 11000)) return l.off && l.out(l.off);
      const old = l || this.links.find((q) => q.uid === m.n);
      if (old && old !== l && old.up && t - old.last < 3500) return this.out({ k: 'twin', g: m.g }, m.pj); // still here, by the look of it. After a crash or a dead line this clears up in a moment
      if (old) old.lost();
      else if (this.links.length >= MAXP - 1) {
        const dull = this.links.find((q) => q.up && t - q.last > 5000);
        if (!dull) return this.out({ k: 'full', g: m.g }, m.pj);
        dull.lost();
      }
      const id = 1;
      l = new Link({ id, g: m.g, pj: m.pj, uid: m.n });
      this.links.push(l);
      l.offer();
    } else if (!l) return;
    else if (m.k === 'answer' && l.pc && l.pc.signalingState === 'have-local-offer') {
      try {
        await l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        if (!l.up) this.status('Found each other. Connecting…');
      } catch (e) {
        console.warn(e);
      }
    } else if (m.k === 'relay') {
      if (!l.up) {
        const b = m.b.find((i) => this.mq[i]?.ok);
        if (b === undefined) return;
        l.rb = b;
        l.goRelay();
      }
      if (l.relay) l.out({ k: 'relayok', b: l.rb });
    }
  },
  join() {
    const l = this.links[0];
    if (this.role === 'guest' && l && !l.up) l.out({ k: 'join', v: VER, pj: this.pjid, n: myUid() });
  },
  fail(s) {
    this.status(s);
    Bus.emit('netfail', s);
    this.stop();
  },
  beat() {
    // once a second
    const t = performance.now();
    if (this.role === 'guest' && !this.up) this.seek(t);
    /* on the way out nobody knocks again */ for (const l of [...this.links]) {
      if (l.up) {
        l.sendU({ t: 'pi', n: Math.round(t) });
        if (t - l.last > (l.relay ? 16000 : 9000)) l.lost();
        else if (l.relay) l.resend();
      } else if (this.role === 'host' && t - l.born > 48000) l.lost();
    }
  },
  seek(t) {
    // guest: knock, and ask for the relay when no direct line comes about
    const l = this.links[0];
    if (!l) return;
    this.bn++;
    if (!l.pc) {
      if (this.bn % 2 === 0) this.join();
      if (t - this.t0 > 9000 && !this.warned) {
        this.warned = 1;
        this.status(
          this.ways
            ? 'Still looking… is the room open on the other computer? If so, check the code.'
            : "Can't reach the matchmaking servers. Is the internet up?",
        );
      }
      return;
    }
    if (t - l.ansT > 13000 || l.icF) {
      if (!l.relayAsk) this.status('Routers say no to a direct link. Trying the relay…');
      l.relayAsk = 1;
      if (this.bn % 2 === 0)
        l.out({ k: 'relay', b: this.mq.map((m, i) => (m.ok ? i : -1)).filter((i) => i >= 0) });
      if (t - l.ansT > 34000) {
        l.kill();
        this.links = [new Link({ g: randId(5) })];
        this.t0 = t;
        this.status('Trying again from the top…');
      }
    }
  },
  closed() {
    if (this.role === 'host') this.lines();
    else if (this.role === 'guest') {
      this.links = [new Link({ g: randId(5) })];
      this.t0 = performance.now();
      this.warned = 0;
      if (this.meet) this.greet();
      this.status('Connection lost. Trying to get back in…');
    }
  },

  info() {
    return this.links[0]?.info() || 'offline';
  },
};
