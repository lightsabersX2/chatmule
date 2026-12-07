// Film 3 (the share link): a paper plane, a board that multiplies, an empty drawer, the popup, a swinging sign, and film 2's sunset-to-night ending.
// The sign swings away from the viewer on its chains until it is edge-on, comes back with new words and settles. '' means the Chatmule mark.
function swing(pic, t, at, before, after) {
  const hang = pic.querySelector('.hang'), b = hang.querySelector('b'), txt = t < at ? before : after, d = t - at - 0.2;
  const a = t < at ? 88 * inq(ramp(t, at - 0.18, at)) : d < 0 ? 88 * (1 - out(ramp(t, at, at + 0.2))) : 16 * Math.abs(Math.sin(d * 9)) * Math.exp(-d * 4);
  if (b.dataset.v !== txt) { b.dataset.v = txt; b.innerHTML = txt; b.style.fontSize = txt === 'Free' ? '132px' : '72px'; }
  hang.querySelector('.lg').style.opacity = txt ? 0 : 1;
  hang.style.transform = `perspective(900px) rotateX(${-a}deg)`;
}
function draw(t) {
  const an = word(2, /anyone/).start, asf = word(4, /^as$/).start, fl = word(4, /file/).start, nm = word(4, /Chatmule/).start;
  // 1. "You sent someone a link": a boy on the roof throws it as a paper plane, a man in the street catches it.
  vis($('sH'), t, [[-1, T.sB]], 0.3); pan('pH', t, 0, T.sB + 0.3, 30, 25, 0.035, -30, 1.04, -30);
  // 2. "Anyone can read it and pass it on": the sheet is nailed to the empty board, then copies of it cover the whole town, faster and faster.
  vis($('s2'), t, [[T.sB, T.s4]], 0.3);
  const [hx, hy] = shake(t, an - 0.05, 11, 0.35);
  pan('pB', t, T.sB, T.s4 + 0.3, 30, -30, 0.03, -110, 1.13); $('pB').style.transform += ` translate(${hx}px, ${hy}px)`;
  $('pBl').style.opacity = ease(ramp(t, an - 0.07, an + 0.01));
  const from = word(2, /read/).start, to = T.s4 - 0.12;
  [...$('sheets').children].forEach((d, i, all) => {
    const at = from + (to - from) * Math.pow(i / (all.length - 1), 0.55), p = out(ramp(t, at, at + 0.14));
    d.style.opacity = clamp(ramp(t, at, at + 0.05)); d.style.transform = `rotate(${SHEETS[i][3]}deg) scale(${1.45 - 0.45 * p})`;
  });
  // 3. The empty drawer: the one still moment.
  vis($('s4'), t, [[T.s4, T.s7]], 0.35); pan('pD', t, T.s4, T.s7 + 0.5, -20, 20);

  // 4. The mule arrives at the stop with the answer; a bar drops in, the badge pops, a click opens the popup, the ring visits the formats and the chat folds into one file.
  vis($('s7'), t, [[T.s7, T.s8]], 0.35); pan('pE', t, T.s7, T.s8 + 0.5, 10, -20, 0.05); blink('pE', t, T.s7 + 0.35);
  const ui = ease(ramp(t, T.s7 + 0.15, T.s7 + 0.6));
  $('pE').style.filter = `blur(${9 * ui}px) brightness(${1 - 0.15 * ui})`;
  const barIn = out(ramp(t, T.s7, T.s7 + 0.3)), barOut = ease(ramp(t, asf, asf + 0.35));
  Object.assign($('bar').style, { opacity: Math.min(barIn, 1 - barOut), top: '240px', transform: `translateY(${-50 * (1 - barIn)}px) scale(${1 - 0.6 * barOut})` });
  const bd = ramp(t, T.s7 + 0.1, T.s7 + 0.4); $('badge').style.opacity = ease(ramp(t, T.s7 + 0.1, T.s7 + 0.17)); $('badge').style.transform = `translateY(${-70 * (1 - out(bd))}px) scale(${1.35 - 0.35 * out(bd)})`;
  const pu = ramp(t, nm - 0.1, nm + 0.45); $('pulse').style.opacity = pu > 0 && pu < 1 ? 1 - pu : 0; $('pulse').style.transform = `scale(${1 + 0.6 * pu})`;
  const n11 = nm - 0.1, pp = out(ramp(t, n11, n11 + 0.3));
  Object.assign($('pop').style, { opacity: ease(ramp(t, n11, n11 + 0.12)), transformOrigin: '92% 0%', transform: `scale(${0.4 + 0.6 * pp})` });
  const fold = ease(ramp(t, asf, asf + 0.4));
  // As the formats are named the popup grows to a size a phone can read, and the chat window steps aside.
  const big = ease(ramp(t, word(4, /saves/).start - 0.15, word(4, /saves/).start + 0.25)), pw = 436 + 224 * big, pl = 600 - 390 * big;
  Object.assign($('pop').style, { left: pl + 'px', width: pw + 'px' });
  $('win0').style.transform = `translateY(${40 * (1 - out(ramp(t, T.s7, T.s7 + 0.6))) + 300 * fold}px) scale(${1 - 0.7 * fold})`; $('win0').style.opacity = (1 - fold) * (1 - big);
  $('pop').style.transform += ` translate(${-200 * fold}px, ${500 * fold}px) scale(${1 - 0.7 * fold})`; if (fold > 0) $('pop').style.opacity = 1 - fold;
  const a8 = word(4, /saves/).start, kk = pw / 680;
  const BOX = [[36, 420], [244, 420], [452, 420], [36, 560], [244, 560]], step = (asf - a8) / BOX.length, f = Math.floor((t - a8) / step);
  if (t >= a8 && t < asf && f >= 0 && f < BOX.length) {
    const [x, y] = BOX[f], p = ramp(t, a8 + f * step, a8 + (f + 1) * step);
    Object.assign($('ring').style, { left: pl + x * kk - 8 + 'px', top: 380 + y * kk - 8 + 'px', width: 192 * kk + 16 + 'px', height: (y > 480 ? 136 : 122) * kk + 16 + 'px', opacity: Math.min(1, Math.sin(p * Math.PI) * 1.6) });
  } else $('ring').style.opacity = 0;
  // The file, as in film 2: in on "file", flips through every format in the pause, settles on MD and flies into the Obsidian note.
  const pk = fl + 0.35, snd = pk + 1.1, ob = snd + 0.15;
  const fin = out(ramp(t, asf + 0.15, fl + 0.25)), fly = inq(ramp(t, ob + 0.05, ob + 0.55)), gone5 = ease(ramp(t, ob + 0.45, ob + 0.6));
  const FM = ['md', 'pdf', 'html', 'txt', 'json', 'md'], kf = clamp((t - pk) / (snd - pk)) * (FM.length - 1), sx = t < pk || t >= snd ? 1 : Math.abs(Math.cos(Math.PI * kf)), fm = FM[Math.round(kf)];
  $('file').querySelector('.fmt').textContent = fm.toUpperCase(); $('file').querySelector('.name').textContent = 'Claudex Chat.' + fm;
  Object.assign($('file').style, { opacity: Math.min(fin, 1 - gone5), transform: `translate(${-20 * fly}px, ${(60 * (1 - fin)) - 220 * fly}px) scale(${(0.7 + 0.3 * fin) * (1 - 0.75 * fly)}) scaleX(${Math.max(0.02, sx)})` });
  const oi = out(ramp(t, ob - 0.05, ob + 0.4)); $('win2').style.opacity = ease(ramp(t, ob - 0.05, ob + 0.25)); $('win2').style.transform = `translateY(${60 * (1 - oi)}px)`;

  // 5-6. Three shots: the sign swings round to "Public code", the mule delivers, and close on the sign it swings round to "Free".
  const pub = word(5, /public/).start, free = word(6, /^free/).start;
  vis($('sA'), t, [[T.s8, T.sG]], 0.3); pan('pS', t, T.s8, T.sG + 0.3, 12, -12, 0.05); blink('pS', t, T.s8 + 0.5);
  swing($('pS'), t, pub, '', 'Public<br>code');
  vis($('s8'), t, [[T.sG, T.sC]], 0.3); pan('pG', t, T.sG, T.sC + 0.3, 0, -25, 0.07);
  vis($('sC'), t, [[T.sC, T.s9]], 0.3); blink('pS2', t, T.sC + 0.4);
  $('pS2').style.transformOrigin = '929px 862px'; $('pS2').style.transform = `translate(-148px, -60px) scale(${1.15 + 0.04 * ramp(t, T.sC, T.s9 + 0.4)})`;
  swing($('pS2'), t, free, 'Public<br>code', 'Free');

  // 6-7. The mule on the road into the sunset, then on the lift he is gone, the sun sinks behind the hills and dusk turns to night.
  vis($('s9'), t, [[T.s9, null]]);
  const cE = ease(ramp(t, T.s9, END));
  $('pJ').style.transformOrigin = '33% 55%'; $('pJ').style.transform = `translateX(${30 - 50 * cE}px) scale(${1 + 0.15 * cE})`;
  $('pJ').style.filter = `brightness(${1 + 0.12 * Math.sin(ramp(t, LIFT - 0.05, LIFT + 0.9) * Math.PI)}) saturate(${1 + 0.08 * cE})`;
  const gone = ease(ramp(t, LIFT - 0.1, LIFT + 0.45)), sink = ease(ramp(t, LIFT + 0.2, LIFT + 4.2)), dusk = ease(ramp(t, LIFT + 0.4, LIFT + 4.4)), nightIn = ease(ramp(t, LIFT + 3.2, LIFT + 5.6));
  $('jfull').style.opacity = 1 - gone;
  $('jsun').style.transform = `translateY(${480 * sink}px)`;
  $('jsun').style.filter = `brightness(${1 - 0.15 * dusk}) saturate(${1 + 0.35 * dusk})`;
  for (const id of ['jsky', 'jland']) $(id).style.filter = `brightness(${1 - 0.45 * dusk}) saturate(${1 - 0.15 * dusk}) hue-rotate(${-22 * dusk}deg)`;
  $('jnight').style.opacity = nightIn;
  const u = W.find(w => /circuitgarden/.test(w.word)), ug = G.find(g => g.url), ur = out(ramp(t, u.start - 0.12, u.start + 0.25));
  $('url').style.opacity = ease(ramp(t, u.start - 0.12, u.start + 0.05)) * (1 - ease(ramp(t, ug.end - 0.15, ug.end)));
  $('url').style.clipPath = `inset(${100 * (1 - ur)}% -20px -40px -20px)`; $('url').style.transform = `translateY(${36 * (1 - ur)}px)`;
  [...$('url').firstChild.children].forEach((b, i) => { const p = u.parts[i], g = ramp(t, p.start - 0.05, p.start + 0.2);
    b.style.opacity = 0.55 + 0.45 * ease(g); b.style.color = `rgb(${lerp(244, 255, g)},${lerp(230, 210, g)},${lerp(200, 74, g)})`; });
  const vs = word(7, /Visit/).start, vo = ease(ramp(t, vs - 0.05, vs + 0.15)), ve = ease(ramp(t, ug.end - 0.15, ug.end));
  $('visit').style.opacity = vo * (1 - ve); $('visit').style.transform = `translateY(${16 * (1 - out(ramp(t, vs - 0.05, vs + 0.25)))}px)`;
  $('fine').style.opacity = ease(ramp(t, LIFT + 2.3, LIFT + 3.1));
  const mk = out(ramp(t, T.s9 + 0.1, T.s9 + 0.7)), cm = word(7, /Visit/).start, pr2 = Math.sin(ramp(t, cm - 0.02, cm + 0.28) * Math.PI);
  $('mark').style.opacity = ease(ramp(t, T.s9 + 0.1, T.s9 + 0.35));
  $('mark').style.transform = `translateY(${-60 * (1 - mk)}px) rotate(${-2.5 * (1 - mk)}deg) scale(${(0.92 + 0.08 * mk) * (1 + 0.035 * pr2)})`;
  $('mark').style.filter = `brightness(${1 + 0.22 * Math.sin(ramp(t, LIFT - 0.05, LIFT + 0.5) * Math.PI)})`;
  $('stamp').style.opacity = clamp(ramp(t, LIFT - 0.2, LIFT - 0.08)); $('stamp').style.transform = `rotate(-4deg) scale(${1.5 - 0.5 * out(ramp(t, LIFT - 0.2, LIFT))})`;

  // Captions: the plate rises in from 96 % and each word follows 35 ms after the last; the plate lifts out in its last 90 ms. "Visit" has no caption of its own.
  const cap = $('cap'), gr = G.find(x => t >= x.start && t < x.end);
  if (!gr || gr.url || /^visit$/i.test(gr.words.map(w => w.word).join(''))) { cap.innerHTML = ''; cap.g = null; return; }
  if (cap.g !== gr) { cap.g = gr; cap.innerHTML = '<span class="plate">' + gr.words.map(w => `<span class="w">${w.word}</span>`).join(' ') + '</span>'; }
  const spans = [...cap.firstChild.querySelectorAll('.w')];
  lit(cap.firstChild, spans, gr.words, gr.end, t);
  spans.forEach((sp, i) => { const r = out(ramp(t, gr.start + 0.035 * i, gr.start + 0.035 * i + 0.2)); sp.style.transform = `translateY(${14 * (1 - r)}px)`; });
  const e = out(ramp(t, gr.start, gr.start + 0.22)), x = ease(ramp(t, gr.end - 0.09, gr.end));
  cap.style.opacity = Math.min(ease(ramp(t, gr.start, gr.start + 0.15)), 1 - x); cap.style.transform = `translateY(${18 * (1 - e) - 10 * x}px) scale(${0.96 + 0.04 * e})`;
}
