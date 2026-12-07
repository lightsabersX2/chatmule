"""Builds film3.html (film 3, the share link) from film.html (styles and helpers) and draw3.js (the scenes). A copy of make6.py, version A only.
  python3 -I sharing/build/make3.py sharing/build"""
import re, sys
from pathlib import Path
B = Path(sys.argv[1]); src = (B / "film.html").read_text()
css = src[src.index("<style>") + 7:src.index("</style>")]
helpers = src[src.index("const $ = id"):src.index("function draw(t) {")]
tail = (src[src.index("if (location.search.includes('preview'))"):src.index("</script>")]
        .replace("'../audio/cues.json'", "'../audio/cues-3.json'").replace("'../audio/mix.wav'", "'../audio/mix-3.wav'").replace("V = '../voice/takes/adam/'", "V = '../voice/takes/adam/film3/'"))

css += r"""
  #pBe,#pBl{position:absolute;inset:0;width:100%;height:100%}
  /* Copies of the painted link sheet, cut out of the notice-board painting itself. */
  #sheets{position:absolute;inset:0}
  #sheets div{position:absolute;filter:drop-shadow(5px 7px 0 rgba(42,38,34,.45));opacity:0}
  #sheets i{display:block;width:100%;height:100%;background:url(../art/chatmule-film2-B-notice-board-link.png) no-repeat;clip-path:polygon(7.6% 5.9%,99% 0,97% 99.4%,0 96.9%)}
  /* The sign at the stop hangs as its own layer, swings from its chains and changes its words. */
  .hang{position:absolute;left:720px;top:731px;width:415px;height:256px;transform-origin:50% 2px}
  .hang>img{position:absolute;inset:0;width:100%;height:100%}
  .hang>img.lg{inset:auto;left:40px;top:69px;width:336px;height:auto}
  .hang b{position:absolute;left:24px;top:66px;width:377px;height:171px;display:flex;align-items:center;justify-content:center;text-align:center;font:800 72px/1 var(--sans);text-transform:uppercase;letter-spacing:.02em;color:#2a1708}
  /* "Visit" stays above the address pill instead of flashing as its own caption (Adam, 2026-12-07). */
  #visit{position:absolute;left:0;right:0;top:1118px;text-align:center;font:800 62px/1 var(--sans);color:var(--paper);-webkit-text-stroke:9px var(--ink);paint-order:stroke fill;z-index:641;opacity:0;letter-spacing:.01em}
"""

stage = r"""<div id="stage">
  <div class="scene" id="s2"><div class="pic" id="pB"><img id="pBe" src="../art/chatmule-film2-B-notice-board.png" alt=""><img id="pBl" src="../art/chatmule-film2-B-notice-board-link.png" alt="" style="opacity:0"><div id="sheets"></div></div></div>
  <div class="scene" id="sH"><img class="pic" id="pH" src="../art/chatmule-film2-H4-plane-boy-man.png" alt=""></div>
  <div class="scene" id="s4"><img class="pic" id="pD" src="../art/chatmule-film2-D-empty-drawer.png" alt=""></div>
  <div class="scene" id="s7">
    <div class="pic" id="pE"><img src="../art/chatmule-film2-E-stagecoach-stop.png" style="width:100%;height:100%" alt="">
      <img class="sign" src="../art/logo-stamp.png" style="left:760px;top:800px;width:336px" alt=""></div>
    <img class="shot" id="win0" src="../../capture-fun3/window-start-cut.png" style="left:36px;top:540px;width:545px" alt="">
    <img class="shot" id="pop" src="../../capture-fun3/pop-start.png" style="left:600px;top:380px;width:436px;box-shadow:0 18px 40px rgba(42,38,34,.35);opacity:0" alt="">
    <div id="ring"></div>
    <div id="win2"><div class="side"><div class="rib"><i></i><i></i><i></i></div><div class="tree"><span class="v">My vault</span><span class="f">Chat exports</span><span class="n on">Claudex Chat</span><span class="n">Reading list</span><span class="n">Old code</span></div></div>
      <div class="note"><div class="tab">Claudex Chat</div><h4>Claudex Chat</h4>
        <div class="props"><span>source: chat</span><span>messages: 2</span><span>2026-12-07</span></div>
        <p><b>You</b> How many browser tabs is too many?</p><p><b>Assistant</b> You have 47. We should talk.</p></div></div>
  </div>
  <div class="scene" id="sA"><div class="pic" id="pS"><img src="../art/sign-E-plate.png" style="width:100%;height:100%" alt=""><div class="hang"><img src="../art/sign-E-hang.png" alt=""><img class="sign lg" src="../art/logo-stamp.png" alt=""><b></b></div></div></div>
  <div class="scene" id="s8"><img class="pic" id="pG" src="../art/chatmule-film2-G-delivered.png" alt=""></div>
  <div class="scene" id="sC"><div class="pic" id="pS2"><img src="../art/sign-E-plate.png" style="width:100%;height:100%" alt=""><div class="hang"><img src="../art/sign-E-hang.png" alt=""><img class="sign lg" src="../art/logo-stamp.png" alt=""><b></b></div></div></div>
  <div class="scene" id="s9"><div class="pic" id="pJ">
      <img id="jsky" src="../art/chatmule-film2-J-plate.png" style="position:absolute;inset:0;width:100%;height:100%" alt="">
      <img id="jsun" src="../art/sun-J.png" style="position:absolute;left:85px;top:461px;width:550px" alt="">
      <img id="jland" src="../art/chatmule-film2-J-land.png" style="position:absolute;inset:0;width:100%;height:100%" alt="">
      <img id="jnight" src="../art/chatmule-film2-J2-night.png" style="position:absolute;inset:0;width:100%;height:100%;opacity:0" alt="">
      <img id="jfull" src="../art/chatmule-film2-J-sunset.png" style="position:absolute;inset:0;width:100%;height:100%" alt=""></div>
    <img id="mark" src="../../art/wordmark.png" style="position:absolute;left:90px;top:270px;width:900px" alt=""></div>
  <div id="bar"><div class="dots"><i></i><i></i><i></i></div><div class="url"></div><div class="ext"></div><div class="slot"><img id="badge" src="../../art/badge.png" alt=""><div id="pulse"></div></div></div>
  <div id="file"><div class="sheet"></div><div class="ln" style="top:64px;right:140px"></div><div class="ln" style="top:98px;right:120px"></div><div class="ln" style="top:282px"></div><div class="ln" style="top:314px;right:90px"></div>
    <div class="fmt">MD</div><div class="name">Claudex Chat.md</div></div>
  <div id="stamp"><span>Free Chrome plugin</span></div>
  <div id="fine"><span>Independent project. Not affiliated with OpenAI, Anthropic, Google, xAI or Obsidian. The code is released under the MIT licence.</span></div>
  <div id="visit">Visit</div>
  <div id="url"><span class="pill"><b>circuitgarden</b><b>.dev</b><b>/tools</b></span></div>
  <div id="cap"></div>
</div>"""
css = css.replace("#mail .env", ".card .env").replace("#mail b{", ".card b{").replace("#mail .chip", ".card .chip")

# Timeline: each picture arrives 0.3 s before its line.
helpers = re.sub(r"T = \{ rew:.*?\};", "T = { sB: first(2) - 0.3, s4: first(3) - 0.3, s7: first(4) - 0.3, s8: first(5) - 0.3, sG: word(5, /^what/).start - 0.05, sC: first(6) - 0.25, s9: first(7) - 0.36 };", helpers, flags=re.S)
helpers = re.sub(r"const EYES = \{.*?\};", "const E_EYE = [[435, 902, 52, 33, '#e19646']], EYES = { pE: E_EYE, pS: E_EYE, pS2: E_EYE };", helpers, flags=re.S)
helpers = re.sub(r"const SUBJECTS = \{.*?\n  \};", """const SUBJECTS = {
  pB: [[0.47, 0.46, 0.73, 0.70, 'link sheet']],
  // H4: Adam's own ChatGPT edit of the boy and the man; the man's legs may sit under the caption, his face and raised hand may not.
  pH: [[0.14, 0.15, 0.36, 0.25, 'boy'], [0.53, 0.28, 0.68, 0.41, 'paper plane'], [0.57, 0.41, 0.84, 0.62, 'man catching']],
  pE: [[0.30, 0.50, 0.55, 0.65, 'mule face'], [0.56, 0.40, 0.88, 0.50, 'Chatmule sign']],
  pS: [[0.30, 0.50, 0.55, 0.65, 'mule face'], [0.57, 0.41, 0.87, 0.51, 'sign']],
  pG: [[0.27, 0.40, 0.58, 0.57, 'mule face'], [0.50, 0.52, 0.82, 0.62, 'letter and hand']],
  pS2: [[0.30, 0.50, 0.55, 0.65, 'mule face'], [0.57, 0.41, 0.87, 0.51, 'sign']],
  pJ: [[0.29, 0.51, 0.38, 0.58, 'mule on the road']],
  };""", helpers, flags=re.S)
helpers = re.sub(r"window.subjectDue = .*?\n", "window.subjectDue = () => true;\n", helpers)
helpers += r"""
// The link sheet multiplies: [centre x, centre y, width, rotation] in the painting's own 1024 x 1536 pixels, far and small first.
const SHEETS = [[345,893,40,-6],[292,925,34,8],[860,640,66,10],[160,640,84,-12],[205,885,92,7],[640,585,112,-8],[315,780,70,14],[905,900,96,-9],
  [420,520,96,11],[150,1100,118,-6],[780,470,104,-14],[300,1230,132,9],[250,420,124,-10],[870,1250,150,8],[560,360,118,6],[130,830,150,13],
  [400,950,138,-11],[850,760,160,-7],[600,1260,170,-13],[390,690,150,5],[720,230,150,12],[190,300,170,8],[420,1370,190,7],[880,420,178,10],
  [250,1030,196,-9],[760,1130,205,9],[470,200,185,-7],[170,560,215,-8],[800,900,230,-10],[330,830,240,8],[650,520,230,9],[560,900,300,-6],
  [220,1330,250,-12],[800,1380,260,11],[360,430,270,-9],[760,640,280,7]];
SHEETS.forEach(([x, y, w, r]) => {
  const k = w / 263, h = 354 * k, d = document.createElement('div'), i = document.createElement('i');
  Object.assign(d.style, { left: (x - w / 2) * 1.25 + 'px', top: (y - h / 2) * 1.25 + 'px', width: w * 1.25 + 'px', height: h * 1.25 + 'px' });
  Object.assign(i.style, { backgroundSize: 1024 * k * 1.25 + 'px auto', backgroundPosition: `${-483 * k * 1.25}px ${-727 * k * 1.25}px` });
  d.appendChild(i); $('sheets').appendChild(d);
});
"""
draw = (B / "draw3.js").read_text()
html = f"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Chatmule film 3: the share link</title>
<style>{css}</style>
{stage}
<script>
{helpers}{draw}
{tail}</script>
"""
(B / "film3.html").write_text(html)
print("wrote", B / "film3.html", len(html))
