// The export in version B: the files a ChatGPT data export holds, then the uploads and pictures that bury the one chat.
const ROWS = (() => { const top = ['chat.html', 'conversations.json', 'user.json', 'message_feedback.json', 'shared_conversations.json', 'model_comparisons.json'];
  const kinds = ['.png', '.jpg', '.pdf', '.webp', '.png', '.json'], out = top.slice(); let s = 7;
  for (let i = 0; i < 230; i++) { s = (s * 1103515245 + 12345) % 2147483648; const h = s.toString(16).padStart(8, '0');
    out.push((i % 5 === 3 ? 'dalle-generations/' : '') + 'file-' + h + h.slice(0, 4) + kinds[i % kinds.length]); }
  return out; })();

function draw(t) {
  const br = word(1, /brilliant/).start, got = word(1, /got/).start, z1 = word(1, /zip/).start, ck = word(2, /crack/).start;
  $('calm').style.opacity = VB && t < T.s9 + 0.5 ? 1 : 0;
  if (!VB) {
    // A. The hook: a crate of chats slams down where you wanted one idea, with no mule and no sign: the problem carries no brand; ".zip" is stamped on it as the word is spoken.
    vis($('s6'), t, [[-1, T.sI]], 0.15);
    const hit = 0.12, [hx, hy] = shake(t, hit), k = out(ramp(t, 0, hit));
    $('pF').style.transformOrigin = '60% 40%';
    $('pF').style.transform = `translate(${-20 + hx}px, ${-60 + hy}px) scale(${lerp(1.25, 1.1, k) + 0.04 * ramp(t, hit, T.sI)})`;
    stampIn($('ziptag'), t, z1);
    // A. Your hand brings the sledgehammer down on the walnut on "crack": a punch in and a shake.
    vis($('sI'), t, [[T.sI, T.s5]], 0.25);
    const [ix, iy] = shake(t, ck + 0.05, 26, 0.4);
    // Scaled around the hammer head and kept at 1.04, so both stay in the safe zone and the frame stays covered.
    $('pI').style.transformOrigin = '11.5% 35%';
    $('pI').style.transform = `translate(${90 + ix}px, ${iy}px) scale(${1.04 + 0.05 * out(ramp(t, ck, ck + 0.12)) - 0.05 * ease(ramp(t, ck + 0.15, ck + 0.8))})`;
    // A. The mule enters only with the answer: at the Chatmule stop.
    vis($('s5'), t, [[T.s5, T.s7]], 0.35); pan('pE', t, T.s5, T.s7 + 0.5, 10, -20, 0.05); blink('pE', t, T.s5 + 0.5);
  } else {
    for (const id of ['s6', 'sI', 's5']) { $(id).style.opacity = 0; $(id).style.visibility = 'hidden'; }
    // B. The hook on screen: one good answer in an AI chat lights up on "brilliant idea"; the export email lands on "You got";
    // on "zip" it bursts into the whole account, a file list that scrolls faster and faster.
    card($('chat'), t, 0.05, got - 0.1);
    const gl = out(ramp(t, br - 0.05, br + 0.3));
    $('glow').style.opacity = ease(ramp(t, br - 0.05, br + 0.2)); $('glow').style.transform = `scale(${1.05 - 0.05 * gl})`;
    card($('mailB'), t, got - 0.2, z1 + 0.05);
    const rows = $('rows'); if (!rows.childElementCount) rows.innerHTML = ROWS.map(r => `<div><i></i>${r}</div>`).join('');
    const fi = out(ramp(t, z1, z1 + 0.35)), fo = ease(ramp(t, T.s5 - 0.1, T.s5 + 0.25)), dt = Math.max(0, t - z1), [fx, fy] = shake(t, ck + 0.05, 30, 0.45);
    $('flood').style.opacity = Math.min(fi, 1 - fo);
    $('flood').style.transformOrigin = '50% 85%';
    $('flood').style.transform = `translate(${fx}px, ${fy}px) scale(${(0.5 + 0.5 * fi) * (1 + 0.05 * out(ramp(t, ck, ck + 0.1)) - 0.05 * ease(ramp(t, ck + 0.12, ck + 0.6))) * (1 - 0.1 * fo)})`;
    rows.style.transform = `translateY(${-58 * (6 * dt + 9 * dt * dt)}px)`;
  }

  // 3. Install: the browser bar drops onto MID and the Chatmule badge pops into its slot.
  const ins = word(3, /install/).start, nm = word(3, /Chatmule/).start, n11 = word(4, /Chatmule/).start, asf = word(4, /^as$/).start;
  const barIn = out(ramp(t, ins - 0.15, ins + 0.2)), barUp = out(ramp(t, T.s7, T.s7 + 0.45)), barOut = ease(ramp(t, asf, asf + 0.35));
  Object.assign($('bar').style, { opacity: Math.min(barIn, 1 - barOut), top: lerp(904, 240, barUp) + 'px', transform: `translateY(${-50 * (1 - barIn)}px) scale(${1 - 0.6 * barOut})` });
  const bg = out(ramp(t, nm - 0.05, nm + 0.25)), bf = ease(ramp(t, nm + 0.5, nm + 0.85)), land = nm + 0.85;
  Object.assign($('bigb').style, { opacity: Math.min(ease(ramp(t, nm - 0.05, nm + 0.08)), 1 - ramp(t, land - 0.05, land)),
    transform: `translate(${415 * bf}px, ${250 * bf}px) scale(${(0.6 + 0.4 * bg) * (1 - 0.74 * bf)})` });
  const bd = ramp(t, land - 0.05, land + 0.2); $('badge').style.opacity = ease(ramp(t, land - 0.05, land + 0.02)); $('badge').style.transform = `translateY(${-70 * (1 - out(bd))}px) scale(${1.35 - 0.35 * out(bd)})`;
  const pu = ramp(t, land, land + 0.55); $('pulse').style.opacity = pu > 0 && pu < 1 ? 1 - pu : 0; $('pulse').style.transform = `scale(${1 + 0.6 * pu})`;
  // While the bar is up, the picture behind it blurs and dims, so the interface is the one thing to read.
  const bE = t < T.s7 ? +$('bar').style.opacity || 0 : 0;
  $('pE').style.filter = bE ? `blur(${9 * bE}px) brightness(${1 - 0.15 * bE})` : '';

  // 4. The sample chat; the popup opens from the badge; the ring visits the five formats; on "as a file" it folds into one file.
  vis($('s7'), t, [[T.s7, T.s8]], 0.35);
  const pp = out(ramp(t, n11 - 0.1, n11 + 0.3));
  Object.assign($('pop').style, { opacity: ease(ramp(t, n11 - 0.1, n11 + 0.12)), transformOrigin: '92% 0%', transform: `scale(${0.4 + 0.6 * pp})` });
  const fold = ease(ramp(t, asf, asf + 0.4));
  $('win0').style.transform = `translateY(${40 * (1 - out(ramp(t, T.s7, T.s7 + 0.6))) + 300 * fold}px) scale(${1 - 0.7 * fold})`; $('win0').style.opacity = 1 - fold;
  $('pop').style.transform += ` translate(${-200 * fold}px, ${500 * fold}px) scale(${1 - 0.7 * fold})`; if (fold > 0) $('pop').style.opacity = 1 - fold;
  const a8 = word(4, /saves/).start, b8 = asf, kk = 520 / 680;
  const BOX = [[36, 376], [244, 376], [452, 376], [36, 516], [244, 516]], step = (b8 - a8) / BOX.length, f = Math.floor((t - a8) / step);
  if (t >= a8 && t < b8 && f >= 0 && f < BOX.length) {
    const [x, y] = BOX[f], p = ramp(t, a8 + f * step, a8 + (f + 1) * step);
    Object.assign($('ring').style, { left: 500 + x * kk - 8 + 'px', top: 380 + y * kk - 8 + 'px', width: 192 * kk + 16 + 'px', height: (y > 400 ? 136 : 122) * kk + 16 + 'px', opacity: Math.min(1, Math.sin(p * Math.PI) * 1.6) });
  } else $('ring').style.opacity = 0;

  // 5. The file: in on "file", cycles through every format on "Pick a format", settles on MD and flies into the Obsidian note on "Obsidian".
  const fl = word(4, /file/).start, pk = word(5, /Pick/).start, snd = word(5, /send/).start, ob = word(5, /Obsidian/).start;
  const fin = out(ramp(t, asf + 0.15, fl + 0.25)), fly = inq(ramp(t, ob + 0.05, ob + 0.55)), gone5 = ease(ramp(t, ob + 0.45, ob + 0.6));
  const FM = ['md', 'pdf', 'html', 'txt', 'json', 'md'], kf = clamp((t - pk) / (snd - pk)) * (FM.length - 1), sx = t < pk || t >= snd ? 1 : Math.abs(Math.cos(Math.PI * kf)), fm = FM[Math.round(kf)];
  $('file').querySelector('.fmt').textContent = fm.toUpperCase(); $('file').querySelector('.name').textContent = 'Claudex Chat.' + fm;
  Object.assign($('file').style, { opacity: Math.min(fin, 1 - gone5), transform: `translate(${-20 * fly}px, ${(60 * (1 - fin)) - 220 * fly}px) scale(${(0.7 + 0.3 * fin) * (1 - 0.75 * fly)}) scaleX(${Math.max(0.02, sx)})` });
  vis($('s8'), t, [[T.s8, T.s9]], 0.35);
  const oi = out(ramp(t, ob - 0.05, ob + 0.4)); $('win2').style.opacity = ease(ramp(t, ob - 0.05, ob + 0.25)); $('win2').style.transform = `translateY(${60 * (1 - oi)}px)`;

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
  const mk = out(ramp(t, T.s9 + 0.1, T.s9 + 0.7)), cm = word(6, /Chatmule/).start, pr2 = Math.sin(ramp(t, cm - 0.02, cm + 0.28) * Math.PI);
  $('mark').style.opacity = ease(ramp(t, T.s9 + 0.1, T.s9 + 0.35));
  $('mark').style.transform = `translateY(${-60 * (1 - mk)}px) rotate(${-2.5 * (1 - mk)}deg) scale(${(0.92 + 0.08 * mk) * (1 + 0.035 * pr2)})`;
  $('mark').style.filter = `brightness(${1 + 0.22 * Math.sin(ramp(t, LIFT - 0.05, LIFT + 0.5) * Math.PI)})`;
  $('stamp').style.opacity = clamp(ramp(t, LIFT - 0.2, LIFT - 0.08)); $('stamp').style.transform = `rotate(-4deg) scale(${1.5 - 0.5 * out(ramp(t, LIFT - 0.2, LIFT))})`;

  // Captions: the plate rises in from 96 % and each word follows 35 ms after the last; the plate lifts out in its last 90 ms.
  const cap = $('cap'), gr = G.find(x => t >= x.start && t < x.end);
  if (!gr || gr.url || /^visit$/i.test(gr.words.map(w => w.word).join(''))) { cap.innerHTML = ''; cap.g = null; return; }
  if (cap.g !== gr) { cap.g = gr; cap.innerHTML = '<span class="plate">' + gr.words.map(w => `<span class="w">${w.word}</span>`).join(' ') + '</span>'; }
  const spans = [...cap.firstChild.querySelectorAll('.w')];
  lit(cap.firstChild, spans, gr.words, gr.end, t);
  spans.forEach((sp, i) => { const r = out(ramp(t, gr.start + 0.035 * i, gr.start + 0.035 * i + 0.2)); sp.style.transform = `translateY(${14 * (1 - r)}px)`; });
  const e = out(ramp(t, gr.start, gr.start + 0.22)), x = ease(ramp(t, gr.end - 0.09, gr.end));
  cap.style.opacity = Math.min(ease(ramp(t, gr.start, gr.start + 0.15)), 1 - x); cap.style.transform = `translateY(${18 * (1 - e) - 10 * x}px) scale(${0.96 + 0.04 * e})`;
}
