// Connects two players directly. A public PeerJS server only introduces them by room code.
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', PRE = 'hearthfall-coop1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let lib = null;
const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('Could not load the online part. Check your internet connection.')); }; document.head.append(s); });
const opts = () => ({ debug: 0, ...(window.HF_PEER || {}) });
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => ABC[n % ABC.length]).join('');
export const tidy = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

function wrap(c, on) {
  let over = false; const end = () => { if (over) return; over = true; on.close?.(); };
  const link = { send(m) { if (c.open && !over) c.send(JSON.stringify(m)); }, get behind() { return c.dataChannel?.bufferedAmount || 0; }, conn: c, close() { over = true; setTimeout(() => c.close(), 150); } };
  c.on('data', d => { if (over) return; let m; try { m = JSON.parse(d); } catch { return; } if (Array.isArray(m)) on.data(m, link); }); c.on('close', end); c.on('error', end); return link;
}

/** Opens a room under your own lasting code. on: code(text), join(link), data(msg, link), close(link), fail(text) */
export async function openRoom(code, on) {
  const Peer = await load(); let peer, dead = false;
  const start = tries => {
    peer = new Peer(PRE + code, opts()); let named = false;
    peer.on('open', () => { if (!named && !dead) { named = true; on.code(code); } });
    peer.on('connection', c => { let link; link = wrap(c, { data: on.data, close: () => on.close(link) }); c.on('open', () => on.join(link)); });
    peer.on('disconnected', () => { if (!dead) setTimeout(() => { if (!dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000); });
    peer.on('error', e => { if (dead || named) return; if (e.type === 'unavailable-id' && tries < 9) { peer.destroy(); on.wait?.(); setTimeout(() => { if (!dead) start(tries + 1); }, 4000); } /* a page just closed keeps its room for a little while */ else on.fail(e.type === 'unavailable-id' ? 'Your room is already open in another tab or window. Close that one and try again.' : 'Could not reach the room service. Check your internet and try again.'); });
  };
  start(0); return { close() { dead = true; peer.destroy(); } };
}

/** Joins a room. on: open(link), data(msg, link), close(), fail(text) */
export async function joinRoom(code, on) {
  const Peer = await load(), peer = new Peer(opts()); let open = false, dead = false;
  const fail = (t, away) => { if (dead || open) return; dead = true; clearTimeout(timer); peer.destroy(); on.fail(t, away); };
  const timer = setTimeout(() => fail('Could not connect. One of your networks may be blocking it. Try another Wi-Fi or a phone hotspot.'), 25000);
  peer.on('open', () => { const c = peer.connect(PRE + code, { reliable: true }), link = wrap(c, { data: on.data, close: () => { if (open && !dead) on.close(); } }); c.on('open', () => { open = true; clearTimeout(timer); on.open(link); }); });
  peer.on('error', e => fail(e.type === 'peer-unavailable' ? 'No room with that code. Check the letters, and that your friend still has the game open.' : 'Could not reach the room service. Check your internet and try again.', e.type === 'peer-unavailable'));
  return { close() { dead = true; clearTimeout(timer); setTimeout(() => peer.destroy(), 250); } }; // the pause lets a goodbye through
}

/** A steady timer that keeps going when the tab is in the background. */
export function steady(ms, f) {
  try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; w.onerror = () => { w.terminate(); setInterval(f, ms); }; } catch { setInterval(f, ms); }
}
