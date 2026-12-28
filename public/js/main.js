// Avvio: schermata iniziale, accesso, scelta e creazione del personaggio, passaggio al gioco.
import { genWorld } from '../shared/map.js';
import { SKILLS, SKILL_IDS } from '../shared/skills.js';
import { VERSION } from '../shared/const.js';
import { PROFS } from '../shared/professions.js';
import { Game } from './game.js';
import { RemoteNet, LocalNet, saveLocal } from './net.js';
import { Sound } from './audio.js';
import { options, store } from './store.js';
import { portrait } from './figure.js';
import { hex } from './raster.js';
import { h, raw } from './ui.js';
import { LANGS, lang, setLang, tr } from '../shared/lang.js';
import { Sky } from './sky.js';

const $ = (i) => document.getElementById(i),
  front = $('front'),
  panel = $('panel'),
  sound = new Sound(options),
  dom = { stage: $('stage'), view: $('view'), ov: $('ov'), ui: $('ui') };
let net = null,
  game = null,
  map = null,
  chars = null,
  sel = 0;
const sky = new Sky($('sky'));
sky.start();
const wake = () => {
  sound.start();
};
window.addEventListener('pointerdown', wake);
window.addEventListener('keydown', wake);
sound.play('title');
const show = (...c) => {
  panel.replaceChildren(...c.flat().filter(Boolean));
  front.classList.remove('off');
  sky.start();
};
const logo = () => h('div', { class: 'logo' }, h('h1', { 'data-t': 'CROMIA' }, 'CROMIA'), h('p', {}, 'online'));
const err = h('p', { class: 'err', role: 'alert' });
const click = () => sound.fx('ui_click');
const note = (x) => (err.textContent = tr(x || ''));
const defaultServer = () => {
  const s = store.get('server', '') || window.CROMIA_SERVER || '';
  if (s) return s;
  const l = location;
  return /^https?:$/.test(l.protocol) && !/github\.io$/.test(l.hostname)
    ? `${l.protocol === 'https:' ? 'wss' : 'ws'}://${l.host}/ws`
    : 'ws://localhost:8787/ws';
};

// --- linea caduta: un velo sopra il gioco, che resta com'era finché non si rientra ---
let veil = null;
function lineLost(text, n, why) {
  if (game) game.freeze(true);
  if (!veil) {
    veil = h(
      'div',
      { class: 'lost', role: 'alertdialog', 'aria-label': 'Connessione persa' },
      h(
        'div',
        {},
        h('strong', {}),
        h('p', {}),
        h(
          'button',
          {
            onclick: () => {
              click();
              net?.close();
              net = null;
              lineBack();
              leave();
              home();
            },
          },
          'Torna alla schermata iniziale',
        ),
      ),
    );
    document.body.append(veil);
    sound.fx('locked');
  }
  veil.querySelector('strong').textContent = tr(text);
  veil.querySelector('p').textContent = tr(why || (n ? `Tentativo ${n + 1}. Il personaggio ti aspetta dov’era.` : ''));
}
function lineBack() {
  veil?.remove();
  veil = null;
  if (game) game.freeze(false);
}
const lineEnd = (text) => {
  net = null;
  lineBack();
  leave();
  home(text);
};

// --- lingua: la sceglie il browser, poi vale quella scelta qui o in Opzioni ---
async function useLang(k) {
  await setLang(k).catch(() => setLang('it'));
  document.documentElement.lang = lang();
}
const langBar = () =>
  h(
    'div',
    { class: 'langs', role: 'group', 'aria-label': 'Lingua / Language' },
    Object.entries(LANGS).map(([k, n]) =>
      h(
        'button',
        {
          type: 'button',
          lang: k,
          class: k === lang() ? 'on' : '',
          'aria-pressed': String(k === lang()),
          onclick: async () => {
            click();
            store.set('lingua', k);
            await useLang(k);
            home();
          },
        },
        raw(n),
      ),
    ),
  );

function home(msg = '') {
  note(msg);
  const srv = h('input', { value: defaultServer(), placeholder: 'ws://localhost:8787/ws', spellcheck: false }),
    u = h('input', { value: store.get('user', ''), autocomplete: 'username', maxLength: 20 }),
    p = h('input', { type: 'password', autocomplete: 'current-password', maxLength: 64 }),
    ask = h('div', { class: 'ask' });
  // l'account non esiste: prima di crearlo si chiede, perché spesso è solo un nome scritto male
  const confirmNew = () => {
    ask.replaceChildren(
      h('p', {}, `L’account «${u.value.trim().toLowerCase()}» non esiste. Se è la prima volta puoi crearlo ora.`),
      h(
        'div',
        { class: 'btns' },
        h('button', { type: 'button', class: 'pri', onclick: () => go(null, true) }, 'Crea l’account'),
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              click();
              ask.replaceChildren();
              u.focus();
              u.select();
            },
          },
          'Correggo il nome',
        ),
      ),
    );
    ask.querySelector('button').focus();
  };
  u.oninput = () => ask.replaceChildren();
  const go = async (e, fresh) => {
    e?.preventDefault();
    if (net) return;
    click();
    ask.replaceChildren();
    note('Connessione in corso…');
    store.set('server', srv.value.trim());
    store.set('user', u.value.trim());
    let url = srv.value.trim();
    if (!/^wss?:\/\//.test(url)) url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + url;
    const n = new RemoteNet(url, onMsg, { lost: lineLost, back: lineBack, end: lineEnd });
    net = n;
    try {
      await n.connect(u.value.trim(), p.value, fresh);
      err.textContent = '';
    } catch (x) {
      n.close();
      net = null;
      note(x.k === 'new' ? '' : x.message);
      if (x.k === 'new') confirmNew();
    }
  };
  show(
    logo(),
    langBar(),
    h(
      'div',
      { class: `cols${window.CROMIA_SOLO ? ' one' : ''}` },
      h(
        'section',
        {},
        h('h2', {}, 'Gioca da solo'),
        h('p', {}, 'Il mondo gira nel tuo browser e si salva qui. Stesse regole del server, senza altri giocatori.'),
        h('button', { class: 'big', onclick: solo }, 'Entra a Cromia'),
      ),
      window.CROMIA_SOLO
        ? ''
        : h(
            'section',
            {},
            h('h2', {}, 'Entra nel server'),
            h(
              'form',
              { onsubmit: go },
              h('label', { class: 'fld' }, h('span', {}, 'Indirizzo'), srv),
              h(
                'div',
                { class: 'two' },
                h('label', { class: 'fld' }, h('span', {}, 'Account'), u),
                h('label', { class: 'fld' }, h('span', {}, 'Password'), p),
              ),
              h('button', { class: 'big alt' }, 'Collegati'),
              ask,
              h('p', { class: 'hint' }, 'Primo accesso: scegli un nome e una password, poi confermi la creazione.'),
            ),
          ),
    ),
    err,
    h('footer', {}, `Versione ${VERSION}. Musica, suoni e grafica generati dal codice.`),
  );
}
// il continente si calcola una volta sola e lo usano sia il motore sia il disegno
const world = () => (map = map || genWorld());
async function solo() {
  click();
  note('Genero il continente: qualche secondo…');
  await new Promise((r) => setTimeout(r, 60));
  try {
    net = new LocalNet(onMsg, { gm: store.get('gm', false) });
    await net.connect(world().view());
    err.textContent = '';
  } catch (e) {
    console.error(e);
    note('Non riesco ad avviare il mondo: ' + e.message);
  }
}

function onMsg(m) {
  if (m.t === 'chars') return m.pw ? passForm(m) : charScreen(m);
  if (m.t === 'pass') return onMsg.pass?.(m);
  if (m.t === 'enter') return game ? game.resume(m) : enter(m);
  if (m.t === 'err') {
    note(m.x);
    sound.fx('locked');
    return;
  }
  if (m.t === 'kick' && !game) return onLeave('kick', m);
  if (game) game.on(m);
  else (onMsg.q = onMsg.q || []).push(m);
}
let look0 = 7.3;
function doll(b, q) {
  const c = portrait(b, q, {
    w: innerWidth < 820 ? 190 : 214,
    h: 350,
    dir: look0,
    onturn: (a) => {
      look0 = a;
    },
  });
  return c;
}

// cambio della password. Con una provvisoria è il primo passo: finché non si cambia non si gioca
function passForm(m) {
  chars = m;
  const forced = !!m.pw,
    F = (t, ac) => {
      const i = h('input', { type: 'password', autocomplete: ac, maxLength: 64, required: true });
      return [i, h('label', { class: 'fld' }, h('span', {}, t), i)];
    },
    [o, eo] = F(forced ? 'Password provvisoria' : 'Password attuale', 'current-password'),
    [a, ea] = F('Password nuova', 'new-password'),
    [b, eb] = F('Ripeti la nuova', 'new-password'),
    ok = h('button', { class: 'big' }, 'Cambia password');
  err.textContent = '';
  onMsg.pass = (r) => {
    ok.disabled = false;
    if (r.x) {
      note(r.x);
      return sound.fx('locked');
    }
    // il rientro dopo una caduta usa la password: da adesso è quella nuova
    if (net) net.pass = a.value;
    onMsg.pass = null;
    delete m.pw;
    charScreen(m);
    note('Password cambiata.');
  };
  show(
    logo(),
    h('h2', { class: 'ttl' }, forced ? 'Scegli la tua password' : 'Cambia password'),
    h(
      'form',
      {
        class: 'passf',
        onsubmit: (e) => {
          e.preventDefault();
          click();
          if (a.value.length < 6) return note('La password nuova deve avere almeno 6 caratteri.');
          if (a.value !== b.value) return note('Le due password nuove non coincidono.');
          err.textContent = '';
          ok.disabled = true;
          net?.send({ t: 'passwd', o: o.value, p: a.value });
        },
      },
      forced
        ? h('p', {}, 'Stai usando una password provvisoria. Prima di giocare scegline una che conosci solo tu.')
        : '',
      eo,
      ea,
      eb,
      h(
        'div',
        { class: 'btns end' },
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              click();
              onMsg.pass = null;
              if (!forced) return charScreen(m);
              net.close();
              net = null;
              home();
            },
          },
          'Indietro',
        ),
        ok,
      ),
    ),
    err,
  );
  o.focus();
}

function charScreen(m) {
  chars = m;
  if (game) leave();
  const err2 = err;
  if (sel >= m.l.length) sel = 0;
  if (!m.l.length) return create();
  const c = m.l[sel];
  let sure = false;
  const del = h(
    'button',
    {
      onclick: () => {
        if (!sure) {
          sure = true;
          del.textContent = tr('Conferma: elimina per sempre');
          return;
        }
        net.send({ t: 'delchar', id: c.id });
      },
    },
    'Elimina',
  );
  show(
    logo(),
    h(
      'div',
      { class: 'chars' },
      h(
        'div',
        { class: 'clist' },
        m.l.map((k, i) =>
          h(
            'button',
            {
              class: i === sel ? 'on' : '',
              onclick: () => {
                sel = i;
                click();
                charScreen(m);
              },
            },
            h('b', {}, raw(k.n)),
            h('small', {}, `${tr(k.ti || 'Nessuna specialità')}, ${tr(k.where)}`),
          ),
        ),
        m.l.length < m.max ? h('button', { class: 'new', onclick: create }, 'Nuovo personaggio') : '',
      ),
      h(
        'div',
        { class: 'cview' },
        doll(c.b, c.q),
        h('h2', {}, raw(c.n)),
        h('p', {}, c.ti || 'Nessuna specialità'),
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              class: 'big',
              onclick: () => {
                click();
                net.send({ t: 'play', id: c.id });
              },
            },
            'Gioca',
          ),
          del,
        ),
      ),
    ),
    err2,
    h(
      'button',
      {
        class: 'back',
        onclick: () => {
          net.close();
          net = null;
          home();
        },
      },
      'Torna all’inizio',
    ),
    net instanceof RemoteNet
      ? h('button', { class: 'back', onclick: () => (click(), passForm(m)) }, 'Cambia password')
      : '',
  );
}

const HAIR = ['Rasato', 'Corto', 'Lungo', 'Cresta', 'Coda', 'Punte', 'Molto lungo', 'Caschetto'],
  SK = [0xf0c8a0, 0xe8b898, 0xd8a080, 0xc89878, 0xb87a58, 0x8a5a40, 0x6a4230],
  HC = [0xff3ad0, 0x40f0ff, 0x7dff5a, 0xff8a3a, 0x8a4aff, 0xe8d0a0, 0x8a4a2a, 0x2a2030, 0xd8d8e8, 0xd83a3a],
  CC = [0x5a6ad8, 0xe03a9a, 0x3ac8a0, 0xd8a03a, 0x8a3ad8, 0xc84a3a, 0xd8d8e8, 0x2a2e4a, 0x3a3a3a, 0x40b8d8];
const A = {
  name: '',
  female: 0,
  skin: SK[2],
  hair: 3,
  hairC: HC[0],
  beard: 0,
  cloth: CC[1],
  pants: CC[7],
  prof: 'samurai',
  city: 0,
  st: null,
  sk: null,
};
function create() {
  click();
  err.textContent = '';
  const P = PROFS[A.prof],
    st = A.st || { str: P.str, dex: P.dex, int: P.int },
    sk = A.sk || Object.entries(P.s),
    custom = A.prof === 'libero';
  const left = 65 - st.str - st.dex - st.int,
    ls = 100 - sk.reduce((a, [, v]) => a + v, 0);
  const sw = (l, k, t) =>
    h(
      'div',
      { class: 'swr' },
      h('span', {}, t),
      h(
        'div',
        {},
        l.map((c) =>
          h('button', {
            type: 'button',
            class: A[k] === c ? 'on' : '',
            style: `background:${hex(c)}`,
            'aria-label': hex(c),
            onclick: () => {
              A[k] = c;
              create();
            },
          }),
        ),
      ),
    );
  const nm = h('input', {
    value: A.name,
    maxLength: 18,
    placeholder: 'Nome',
    oninput: (e) => {
      A.name = e.target.value;
    },
    onkeydown: (e) => e.stopPropagation(),
  });
  const q = [
    ['shirt', 'shirt', A.cloth, 0, 0],
    ['pants', 'pants', A.pants, 0, 0],
    ['feet', 'sneakers', 0xe8e8f0, 0, 0],
  ];
  if (P.show) q.push([...P.show, 0, 0]);
  const go = () => {
    click();
    A.name = nm.value;
    net.send({
      t: 'create',
      name: A.name,
      prof: A.prof,
      female: A.female,
      skin: A.skin,
      hair: A.hair,
      hairC: A.hairC,
      beard: A.beard,
      cloth: A.cloth,
      pants: A.pants,
      city: A.city,
      ...st,
      skills: Object.fromEntries(sk),
    });
  };
  show(
    h('h2', { class: 'ttl' }, 'Crea il tuo personaggio'),
    h(
      'div',
      { class: 'create' },
      h(
        'div',
        { class: 'c1' },
        h(
          'div',
          { class: 'cview' },
          doll({ r: 'human', f: A.female, sk: A.skin, hr: A.hair, hc: A.hairC, bd: A.female ? 0 : A.beard }, q),
        ),
        h('label', { class: 'fld' }, h('span', {}, 'Nome'), nm),
        h(
          'div',
          { class: 'seg' },
          [
            ['Uomo', 0],
            ['Donna', 1],
          ].map(([t, v]) =>
            h(
              'button',
              {
                type: 'button',
                class: A.female === v ? 'on' : '',
                onclick: () => {
                  A.name = nm.value;
                  A.female = v;
                  create();
                },
              },
              t,
            ),
          ),
        ),
      ),
      h(
        'div',
        { class: 'c2' },
        sw(SK, 'skin', 'Pelle'),
        sw(HC, 'hairC', 'Capelli'),
        sw(CC, 'cloth', 'Maglia'),
        sw(CC, 'pants', 'Pantaloni'),
        h(
          'label',
          { class: 'fld' },
          h('span', {}, 'Taglio'),
          h(
            'select',
            {
              onchange: (e) => {
                A.hair = +e.target.value;
                create();
              },
            },
            HAIR.map((t, i) => h('option', { value: i, selected: i === A.hair }, t)),
          ),
        ),
        A.female
          ? ''
          : h(
              'label',
              { class: 'fld' },
              h('span', {}, 'Barba'),
              h(
                'select',
                {
                  onchange: (e) => {
                    A.beard = +e.target.value;
                    create();
                  },
                },
                ['Nessuna', 'Corta', 'Baffi', 'Lunga'].map((t, i) =>
                  h('option', { value: i, selected: i === A.beard }, t),
                ),
              ),
            ),
        h(
          'label',
          { class: 'fld' },
          h('span', {}, 'Città di partenza'),
          h(
            'select',
            {
              onchange: (e) => {
                A.city = +e.target.value;
              },
            },
            (chars?.cities || []).map((c) => h('option', { value: c.id, selected: c.id === A.city }, c.n)),
          ),
        ),
      ),
      h(
        'div',
        { class: 'c3' },
        h(
          'div',
          { class: 'profs' },
          Object.keys(PROFS).map((k) =>
            h(
              'button',
              {
                type: 'button',
                class: k === A.prof ? 'on' : '',
                onclick: () => {
                  A.prof = k;
                  A.st = A.sk = null;
                  create();
                },
              },
              PROFS[k].n,
            ),
          ),
        ),
        h('p', {}, P.d),
        ...[
          ['str', 'Forza'],
          ['dex', 'Destrezza'],
          ['int', 'Intelligenza'],
        ].map(([k, n]) =>
          h(
            'div',
            { class: 'strow' },
            h('span', {}, n),
            h('i', {}, h('u', { style: `width:${(st[k] / 45) * 100}%` })),
            h('b', {}, st[k]),
            custom
              ? [
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: st[k] <= 10,
                      onclick: () => {
                        A.st = { ...st, [k]: st[k] - 1 };
                        create();
                      },
                    },
                    '−',
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: st[k] >= 45 || left <= 0,
                      onclick: () => {
                        A.st = { ...st, [k]: st[k] + 1 };
                        create();
                      },
                    },
                    '+',
                  ),
                ]
              : '',
          ),
        ),
        custom
          ? h('p', { class: 'hint' }, `Punti da assegnare: ${left} alle caratteristiche, ${ls} alle abilità.`)
          : '',
        ...sk.flatMap(([k, v], i) => [
          h(
            'div',
            { class: 'strow' },
            custom
              ? h(
                  'select',
                  {
                    onchange: (e) => {
                      const n = sk.map((z) => [...z]);
                      n[i][0] = e.target.value;
                      A.sk = n;
                      create();
                    },
                  },
                  SKILL_IDS.filter((z) => z === k || !sk.some((y) => y[0] === z)).map((z) =>
                    h('option', { value: z, selected: z === k }, SKILLS[z].name),
                  ),
                )
              : h('span', {}, SKILLS[k].name),
            h('i', {}, h('u', { class: 'b', style: `width:${v * 2}%` })),
            h('b', {}, v),
            custom
              ? [
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: v <= 0,
                      onclick: () => {
                        const n = sk.map((z) => [...z]);
                        n[i][1] -= 5;
                        A.sk = n;
                        create();
                      },
                    },
                    '−',
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: v >= 50 || ls <= 0,
                      onclick: () => {
                        const n = sk.map((z) => [...z]);
                        n[i][1] += 5;
                        A.sk = n;
                        create();
                      },
                    },
                    '+',
                  ),
                ]
              : '',
          ),
          h('p', { class: 'skd' }, SKILLS[k].d),
        ]),
      ),
    ),
    err,
    h(
      'div',
      { class: 'btns end' },
      h(
        'button',
        {
          onclick: () => {
            click();
            if (chars?.l.length) charScreen(chars);
            else {
              net.close();
              net = null;
              home();
            }
          },
        },
        'Indietro',
      ),
      h('button', { class: 'big', onclick: go }, 'Comincia'),
    ),
  );
}

function enter(m) {
  world();
  for (const id of [...map.houses.keys()]) map.removeHouse(id);
  front.classList.add('off');
  panel.replaceChildren();
  sky.stop();
  document.body.classList.add('playing');
  game = new Game({ net, map, sound, opt: options, dom, onLeave });
  game.on(m);
  const q = onMsg.q;
  onMsg.q = null;
  if (q) for (const x of q) game.on(x);
  window.__game = game;
}
function leave() {
  if (game) {
    game.destroy();
    game = null;
    window.__game = null;
  }
  document.body.classList.remove('playing');
  sound.play('title');
}
function onLeave(k, m) {
  if (k === 'quit') {
    net.send({ t: 'quit' });
    return;
  }
  if (k === 'lang') {
    store.set('lingua', m);
    useLang(m).then(() => game?.relang());
    return;
  }
  if (k === 'chars') return charScreen(m);
  if (k === 'kick') {
    leave();
    net.close();
    net = null;
    return home(m.x);
  }
  if (k === 'err') return;
  if (k === 'export') {
    const b = new Blob([JSON.stringify(net.world.toJSON())], { type: 'application/json' }),
      a = h('a', { href: URL.createObjectURL(b), download: 'cromia-salvataggio.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  if (k === 'import') {
    const f = h('input', {
      type: 'file',
      accept: '.json,application/json',
      onchange: async () => {
        try {
          const d = JSON.parse(await f.files[0].text());
          if (!d.items || !d.mobs) throw new Error('formato');
          leave();
          const n = net;
          net = null;
          n.save = () => {};
          n.close();
          await saveLocal(d);
          solo();
        } catch {
          game?.sys('Il file non è un salvataggio valido.', '#ff5a7a');
        }
      },
    });
    f.click();
  }
}
await useLang(store.get('lingua', /^it\b/i.test(navigator.language || 'it') ? 'it' : 'en'));
home();
