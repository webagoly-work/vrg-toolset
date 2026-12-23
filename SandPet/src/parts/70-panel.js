// ---------------------------------------------------------------- the panel
const ratioText = (r) => {
  const f = (x) => (Math.round(x * 10) / 10).toString();
  return r >= 1 ? '1 : ' + f(r) : f(1 / r) + ' : 1';
};
// the need meters can be dragged, to try a mood without waiting hours
function syncNeeds() {
  for (const k of NEEDS) {
    const id = k[0].toUpperCase() + k.slice(1),
      el = $('n' + id);
    if (document.activeElement !== el) el.value = Math.round(life.needs[k] * 100);
    $('o' + id).textContent = Math.round(life.needs[k] * 100) + '%';
  }
  $('mood').textContent = E.alive
    ? 'Mood: ' + MOOD[E.mood || 'content'] + '. Growing at ' + Math.round(growthRate(life.needs) * 100) + '% speed.'
    : 'Asleep: its needs wait with it.';
  for (const id of ['feed', 'play', 'rest']) $(id).disabled = !E.alive;
}
function syncUI() {
  syncNeeds();
  $('rest').setAttribute('aria-pressed', !!S.rest);
  $('vs').value = Math.round(S.vs * 100);
  $('oVs').textContent = Math.round(S.vs * 100) + '%';
  $('ratio').value = Math.round((Math.log(S.ratio) / Math.log(3)) * 100);
  $('oRatio').textContent = ratioText(S.ratio);
  $('volNote').textContent =
    'As fluid it takes ' + Math.round(vf() * 100) + '% of the cube' + (S.vs * S.ratio > 1.001 ? ', because the cube is then full.' : '.');
  $('grains').value = S.grains;
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === S.mode);
  $('auto').setAttribute('aria-pressed', S.auto);
  $('life').setAttribute('aria-pressed', S.life);
  $('cubeT').setAttribute('aria-pressed', S.cube);
  $('limbs').value = S.limbs;
  $('oLimbs').textContent = S.limbs;
  $('body').value = S.body;
  [...$('lmodes').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', i === S.limbMode);
    b.disabled = GW.lv < USE_AT[i];
  });
  for (const b of [...$('forms').children, ...$('formsI').children]) b.disabled = GW.lv < FORM_AT[b.dataset.f];
  $('light').setAttribute('aria-pressed', !!S.light);
  $('manners').setAttribute('aria-pressed', !!S.manners);
  $('light').disabled = GW.lv < 8;
  {
    const l = GW.lv || level(),
      nf = FORMS.filter((x) => FORM_AT[x] > l).sort((a, b) => FORM_AT[a] - FORM_AT[b])[0];
    $('grow').value = l;
    $('oGrow').textContent = l;
    $('tier').textContent =
      tierOf(l) +
      ': ' +
      GW.K +
      ' inner swarm' +
      (GW.K > 1 ? 's' : '') +
      ', ' +
      GW.active.toLocaleString('en') +
      ' grains awake.' +
      (nf ? ' ' + NAMES[nf] + ' comes at step ' + FORM_AT[nf] + '.' : '');
  }
  $('lauto').setAttribute('aria-pressed', S.limbAuto);
  for (const b of [...$('forms').children, ...$('formsI').children]) b.setAttribute('aria-pressed', !S.life && b.dataset.f === E.form);
}
const go = (to, sec) => {
  anim = { from: S.L, to, t: 0, d: RM ? sec * 1.6 : sec };
};
$('level').addEventListener('input', (e) => {
  anim = null;
  S.auto = false;
  S.L = e.target.value / 100;
  syncUI();
});
$('change').onclick = () => {
  S.auto = false;
  go(S.L < 0.5 ? 1 : 0, 7);
  syncUI();
};
$('auto').onclick = () => {
  S.auto = !S.auto;
  autoT = 0;
  syncUI();
};
$('vs').addEventListener('input', (e) => {
  S.vs = e.target.value / 100;
  syncUI();
  save();
});
$('ratio').addEventListener('input', (e) => {
  S.ratio = Math.pow(3, e.target.value / 100);
  syncUI();
  save();
});
$('pHalf').onclick = () => {
  S.vs = 0.5;
  S.ratio = 1;
  S.L = 0;
  anim = null;
  S.auto = false;
  tiltA = tiltB = 0;
  freshBed();
  syncUI();
  save();
};
$('pAqua').onclick = () => {
  S.vs = 1 / 3;
  S.ratio = 3;
  S.L = 1;
  anim = null;
  S.auto = false;
  tiltA = tiltB = 0;
  freshBed();
  syncUI();
  save();
};
$('fresh').onclick = () => freshBed();
for (const b of document.querySelectorAll('[data-mode]'))
  b.onclick = () => {
    S.mode = b.dataset.mode;
    syncUI();
    save();
  };
$('swirl').onclick = () => {
  swirlT = 0;
};
$('shake').onclick = () => {
  shakeT = 0;
};
$('upright').onclick = () => {
  tiltA = tiltB = 0;
};
LIMB.forEach((m, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = m[0];
  b.onclick = () => {
    S.limbMode = i;
    S.limbAuto = false;
    C.limbT = 0;
    S.life = false;
    E.age = 99;
    setForm('ideoform');
    syncUI();
  };
  $('lmodes').append(b);
});
$('grow').addEventListener('input', (e) => {
  life.xp = +e.target.value - 1 + (life.xp % 1) * 0.0;
  saveLife();
});
$('lauto').onclick = () => {
  S.limbAuto = !S.limbAuto;
  C.limbAutoT = 0;
  syncUI();
};
for (const f of FORMS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.f = f;
  b.textContent = NAMES[f];
  b.onclick = () => {
    S.life = false;
    E.age = 99;
    setForm(f);
    syncUI();
  };
  $(isIncorp(f) ? 'formsI' : 'forms').append(b);
}
$('manners').onclick = () => {
  S.manners = !S.manners;
  save();
  syncUI();
};
$('light').onclick = () => {
  S.light = !S.light;
  syncUI();
};
$('life').onclick = () => {
  S.life = !S.life;
  E.kind = '';
  syncUI();
};
$('attend').onclick = () => doCare('stroke');
$('feed').onclick = () => doCare('feed');
$('play').onclick = () => doCare('play');
$('rest').onclick = () => {
  S.rest = !S.rest;
  E.play = 0;
  syncUI();
};
for (const k of NEEDS)
  $('n' + k[0].toUpperCase() + k.slice(1)).addEventListener('input', (e) => {
    life.needs[k] = e.target.value / 100;
    syncNeeds();
  });
$('reseed').onclick = () => {
  life.xp = 0;
  E.alive = life.alive = false;
  E.pres = 0;
  life.skip = 0;
  $('skip').value = 0;
  life.attended = Date.now();
  E.fade = 0;
  saveLife();
};
$('limbs').addEventListener('input', (e) => {
  S.limbs = +e.target.value;
  setLimbs(S.limbs);
  syncUI();
  save();
});
$('skip').addEventListener('input', (e) => {
  life.skip = +e.target.value;
});
$('body').onchange = (e) => {
  S.body = +e.target.value;
  makeEntity(S.body);
  GW.lv = 0;
  save();
};
$('cubeT').onclick = () => {
  S.cube = !S.cube;
  E.kind = '';
  E.age = 99;
  syncUI();
  save();
};
$('grains').onchange = (e) => {
  S.grains = +e.target.value;
  makeGrains(S.grains);
  save();
};
$('panel').addEventListener('submit', (e) => e.preventDefault());

// ---------------------------------------------------------------- what the bed is made of: a list of consistencies, and every quality of the one in use
{
  const sel = $('matter'),
    box = $('matterQ');
  for (const id in PRESETS) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = PRESETS[id].name;
    sel.append(o);
  }
  {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = 'Mine';
    o.hidden = true;
    sel.append(o);
  }
  let grp = '';
  for (const [k, name, g, , what] of FIELDS) {
    if (g !== grp) {
      grp = g;
      const hd = document.createElement('small');
      hd.textContent = GROUPS[g];
      hd.style.display = 'block';
      hd.style.marginTop = '8px';
      box.append(hd);
    }
    const l = document.createElement('label');
    l.className = 's';
    l.title = what;
    l.append(name);
    const i = document.createElement('input');
    i.type = 'range';
    i.min = 0;
    i.max = 100;
    i.id = 'mq_' + k;
    const o = document.createElement('output');
    l.append(i, o);
    box.append(l);
    i.addEventListener('input', () => {
      const m = { ...MAT, tint: [...MAT.tint], tintF: [...MAT.tintF] };
      m[k] = i.value / 100;
      m.name = 'Mine';
      setMatter(m);
      syncMatter();
    });
  }
  sel.addEventListener('change', () => {
    if (sel.value) {
      setMatter(newMatter(sel.value));
      syncMatter();
    }
  });
  $('matterCopy').onclick = async () => {
    const t = JSON.stringify(packMatter(MAT));
    try {
      await navigator.clipboard.writeText(t);
      $('matterNote').textContent = 'Copied.';
    } catch (e) {
      $('matterNote').textContent = t;
    }
  };
  $('matterPaste').onclick = async () => {
    let t = '';
    try {
      t = await navigator.clipboard.readText();
    } catch (e) {
      t = prompt('Paste a consistency') || '';
    }
    let m = null;
    try {
      m = readMatter(JSON.parse(t));
    } catch (e) {}
    if (m) {
      setMatter(m);
      syncMatter();
      $('matterNote').textContent = 'Taken.';
    } else $('matterNote').textContent = 'That is not a consistency this page knows.';
  };
}
function syncMatter() {
  const id = Object.keys(PRESETS).find((k) => PRESETS[k].name === MAT.name && KEYS.every((q) => Math.abs(PRESETS[k][q] - MAT[q]) < 1e-6)) || '';
  $('matter').value = id;
  for (const k of KEYS) {
    const i = $('mq_' + k);
    if (document.activeElement !== i) i.value = Math.round(MAT[k] * 100);
    i.nextSibling.textContent = Math.round(MAT[k] * 100);
  }
  $('matterSays').textContent = describe(MAT) + '.';
}
syncMatter();
// how the bed is worked out: real grains that roll on each other, or the light flowing bed
function syncEngine() {
  for (const b of document.querySelectorAll('[data-eng]')) b.setAttribute('aria-pressed', b.dataset.eng === S.engine);
  $('trueFluid').setAttribute('aria-pressed', S.trueFluid);
  $('trueFluid').disabled = S.engine !== 'grains';
  $('engSays').textContent =
    S.engine === 'grains'
      ? grainCount().toLocaleString('en') +
        ' grains, each one rolling, sliding and stacking on the others.' +
        (S.trueFluid ? ' As a fluid they press and draw on each other: it levels, holds a surface and stays whole.' : ' As a fluid they are only slippery balls.')
      : 'One surface that slides and sloshes: light, for a slow device.';
}
for (const b of document.querySelectorAll('[data-eng]'))
  b.onclick = () => {
    S.engine = b.dataset.eng;
    freshBed();
    syncEngine();
    save();
  };
$('trueFluid').onclick = () => {
  S.trueFluid = !S.trueFluid;
  syncEngine();
  save();
};
$('matter').addEventListener('change', syncEngine);
$('matterQ').addEventListener('input', syncEngine);
$('grains').addEventListener('change', () => setTimeout(syncEngine, 0));
syncEngine();
// the skin over the bed's grains: how much of it, and its fine-tuning
function syncSkin() {
  for (const k of ['amt', 'fuse', 'smooth', 'edge', 'gloss', 'deep']) {
    const i = $('sk_' + k);
    if (document.activeElement !== i) i.value = Math.round(S.skin[k] * 100);
    i.nextElementSibling.textContent = Math.round(S.skin[k] * 100) + '%';
  }
  $('sk_hide').setAttribute('aria-pressed', S.skin.hide);
  $('sk_hide').disabled = S.skin.amt <= 0.9;
  $('skinSays').textContent =
    S.skin.amt < 0.02
      ? 'Off: every grain is drawn as a grain.'
      : S.skin.amt > 0.9
        ? 'One smooth surface where grains are dense; ' + (S.skin.hide ? 'loose grains are hidden.' : 'loose grains stay grains.')
        : 'Grains show through the skin.';
}
for (const k of ['amt', 'fuse', 'smooth', 'edge', 'gloss', 'deep'])
  $('sk_' + k).addEventListener('input', (e) => {
    S.skin[k] = e.target.value / 100;
    syncSkin();
    save();
  });
$('sk_hide').onclick = () => {
  S.skin.hide = !S.skin.hide;
  syncSkin();
  save();
};
syncSkin();
// its shell: patches that come with growth; how much of it shows, how many grains stay loose, and its fine-tuning
function syncShell() {
  for (const k of ['cover', 'free', 'fuse', 'smooth', 'edge', 'gloss']) {
    const i = $('sh_' + k);
    if (document.activeElement !== i) i.value = Math.round(S.shell[k] * 100);
    i.nextElementSibling.textContent = Math.round(S.shell[k] * 100) + '%';
  }
  const lv = GW.lv || level();
  $('shellSays').textContent =
    lv < SHELL_AT
      ? 'No shell yet: the first patch comes at step ' + SHELL_AT + ', with its first creature form.'
      : PL.n
        ? PL.n + ' of ' + PL.of + ' bones carry a patch of shell.'
        : isIncorp(E.form) || E.form === 'ideoform'
          ? 'A blob form carries no shell.'
          : 'Its shell is forming.';
}
for (const k of ['cover', 'free', 'fuse', 'smooth', 'edge', 'gloss'])
  $('sh_' + k).addEventListener('input', (e) => {
    S.shell[k] = e.target.value / 100;
    syncShell();
    save();
  });
syncShell();
setInterval(syncShell, 700);
