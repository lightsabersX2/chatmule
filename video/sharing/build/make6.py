"""Builds film6.html (draft 6, versions A and B) from film.html (draft 5: styles and helpers) and draw6.js (the scenes).
  python3 -I sharing/build/make6.py sharing/build"""
import re, sys
from pathlib import Path
B = Path(sys.argv[1]); src = (B / "film.html").read_text()
css = src[src.index("<style>") + 7:src.index("</style>")]
helpers = src[src.index("const $ = id"):src.index("function draw(t) {")]
tail = src[src.index("if (location.search.includes('preview'))"):src.index("</script>")].replace("'../audio/cues.json'", "`../audio/cues-6${VB ? 'b' : 'a'}.json`").replace("'../audio/mix.wav'", "`../audio/mix-6${VB ? 'b' : 'a'}.wav`")

css += r"""
  /* Draft 6, version B: the screen is the story. A calm paper surface, no picture behind the interface. */
  #calm{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,#f4e6c8 0%,#ead6ad 62%,#d9bf8f 100%);opacity:0}
  #calm::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(42,38,34,.025) 0 2px,transparent 2px 6px)}
  #chat{top:520px;padding:0;overflow:hidden}
  #chat .hd{display:flex;align-items:center;gap:14px;padding:22px 30px;border-bottom:4px solid var(--ink);background:#ead7b0;font:800 32px/1 var(--sans);color:#6f604c;letter-spacing:.04em;text-transform:uppercase}
  #chat .hd i{width:18px;height:18px;border-radius:50%;border:4px solid var(--ink)}
  #chat .bd{padding:30px 34px 34px;display:flex;flex-direction:column;gap:22px}
  #chat .q,#chat .a{max-width:86%;padding:20px 26px 24px;border-radius:24px;border:4px solid var(--ink);font:600 40px/1.25 var(--sans)}
  #chat .q{align-self:flex-end;background:#d9e3dc;color:var(--ink)}
  #chat .a{align-self:flex-start;background:#fffaf0;color:var(--green);position:relative}
  #chat .a b{position:relative;z-index:1}
  #glow{position:absolute;inset:-12px;border-radius:30px;border:8px solid var(--mustard);box-shadow:0 0 0 8px rgba(226,168,62,.3);opacity:0}
  #mailB{top:1000px;padding:30px 36px;display:flex;gap:30px;align-items:center}
  #flood{position:absolute;left:110px;width:860px;top:220px;height:980px;overflow:hidden;z-index:618;opacity:0;border:5px solid var(--ink);border-radius:28px;background:var(--paper);box-shadow:9px 10px 0 var(--ink)}
  #flood .hd{position:relative;z-index:2;padding:22px 30px;border-bottom:4px solid var(--ink);background:#ead7b0;font:800 32px/1 var(--sans);color:var(--rust);letter-spacing:.04em}
  #rows{position:absolute;left:0;right:0;top:82px}
  #rows div{display:flex;gap:18px;align-items:center;padding:0 30px;height:58px;border-bottom:2px solid rgba(42,38,34,.12);font:600 30px/1 var(--sans);color:#5d5141;white-space:nowrap}
  #rows div i{flex:none;width:26px;height:32px;border:3px solid #8a7a62;border-radius:4px 10px 4px 4px}
  .vb #pE2,.vb #pG{display:none}
  /* "Visit" stays above the address pill instead of flashing as its own caption (Adam, 2026-12-07). */
  #visit{position:absolute;left:0;right:0;top:1118px;text-align:center;font:800 62px/1 var(--sans);color:var(--paper);-webkit-text-stroke:9px var(--ink);paint-order:stroke fill;z-index:641;opacity:0;letter-spacing:.01em}
"""

stage = r"""<div id="stage">
  <div id="calm"></div>
  <div class="scene" id="s6"><div class="pic" id="pF"><img src="../art/chatmule-film2-F4-crate-acme.png" style="width:100%;height:100%" alt="">
    </div>
    <span class="tag" id="ziptag" style="left:700px;top:1150px">.zip</span></div>
  <div class="scene" id="sI"><img class="pic" id="pI" src="../art/chatmule-film2-I3-sledgehammer-hand.png" alt=""></div>
  <div class="scene" id="s5"><div class="pic" id="pE"><img src="../art/chatmule-film2-E-stagecoach-stop.png" style="width:100%;height:100%" alt="">
    <img class="sign" src="../art/logo-stamp.png" style="left:760px;top:800px;width:336px" alt=""></div></div>
  <div class="scene" id="s7">
    <img class="pic" id="pE2" src="../art/chatmule-film2-E-stagecoach-stop.png" alt="" style="filter:blur(10px) brightness(.85)">
    <img class="shot" id="win0" src="../../capture-fun/window-start-cut.png" style="left:36px;top:400px;width:700px" alt="">
    <img class="shot" id="pop" src="../../capture-fun/pop-start.png" style="left:500px;top:380px;width:520px;box-shadow:0 18px 40px rgba(42,38,34,.35);opacity:0" alt="">
    <div id="ring"></div>
  </div>
  <div class="scene" id="s8">
    <img class="pic" id="pG" src="../art/chatmule-film2-G-delivered.png" alt="" style="filter:blur(9px) brightness(.85)">
    <div id="win2"><div class="side"><div class="rib"><i></i><i></i><i></i></div><div class="tree"><span class="v">My vault</span><span class="f">Chat exports</span><span class="n on">Claudex Chat</span><span class="n">Reading list</span><span class="n">Old code</span></div></div>
      <div class="note"><div class="tab">Claudex Chat</div><h4>Claudex Chat</h4>
        <div class="props"><span>source: chat</span><span>messages: 2</span><span>2026-11-30</span></div>
        <p><b>You</b> Should I rewrite everything from scratch?</p><p><b>Assistant</b> Yes. In six months you will have the same bugs, plus new ones.</p></div></div>
  </div>
  <!-- The end, Adam 2026-12-07: "something must happen". One painting in layers: on the lift the mule is gone, the sun sinks behind the hills and dusk turns to night (J2). -->
  <div class="scene" id="s9"><div class="pic" id="pJ">
      <img id="jsky" src="../art/chatmule-film2-J-plate.png" style="position:absolute;inset:0;width:100%;height:100%" alt="">
      <img id="jsun" src="../art/sun-J.png" style="position:absolute;left:85px;top:461px;width:550px" alt="">
      <img id="jland" src="../art/chatmule-film2-J-plate.png" style="position:absolute;inset:0;width:100%;height:100%;clip-path:inset(46.6% 0 0 0)" alt="">
      <img id="jnight" src="../art/chatmule-film2-J2-night.png" style="position:absolute;inset:0;width:100%;height:100%;opacity:0" alt="">
      <img id="jfull" src="../art/chatmule-film2-J-sunset.png" style="position:absolute;inset:0;width:100%;height:100%" alt=""></div>
    <img id="mark" src="../../art/wordmark.png" style="position:absolute;left:90px;top:270px;width:900px" alt=""></div>
  <div class="card" id="chat"><div class="hd"><i></i>AI chat</div><div class="bd">
    <div class="q">Name ideas for my bakery?</div>
    <div class="a"><span id="glow"></span><b>Name it <em>Second Rise</em>. Press the baking date into each crust.</b></div></div></div>
  <div class="card" id="mailB"><span class="env"></span><div><b>Your data export is ready</b><span class="chip">export.zip</span></div></div>
  <div id="flood"><div class="hd">export.zip</div><div id="rows"></div></div>
  <!-- The Chatmule badge shown large on MID as it is named, then flown into its slot in the bar (review 2026-12-02: the install frame was too empty). -->
  <img id="bigb" src="../../art/badge.png" style="position:absolute;left:390px;top:560px;width:300px;opacity:0;z-index:623" alt="">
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

# Timeline: one problem (lines 1-2), one promise (lines 3-5), the call to action (6-7).
helpers = re.sub(r"T = \{ rew:.*?\};", "T = { sI: first(2) - 0.3, s5: first(3) - 0.3, s7: first(4) - 0.3, s8: first(5) - 0.3, s9: first(6) - 0.36 };", helpers, flags=re.S)
helpers = re.sub(r"const EYES = \{.*?\};", "const EYES = { pE: [[435, 902, 52, 33, '#e19646']] };", helpers, flags=re.S)
helpers = re.sub(r"const SUBJECTS = \{.*?\n  \};", """const SUBJECTS = {
  pF: [[0.39, 0.28, 0.84, 0.62, 'crate of chats']],
  pI: [[0.04, 0.19, 0.19, 0.30, 'hammer head'], [0.62, 0.51, 0.71, 0.56, 'walnut on stump']],
  pE: [[0.30, 0.50, 0.55, 0.65, 'mule face'], [0.56, 0.40, 0.88, 0.50, 'Chatmule sign']],
  pJ: [[0.29, 0.51, 0.38, 0.58, 'mule on the road']],
  };""", helpers, flags=re.S)
helpers = re.sub(r"window.subjectDue = .*?\n", "window.subjectDue = () => true;\n", helpers)
helpers = "const VB = new URLSearchParams(location.search).get('v') === 'b';  // ?v=b: version B, the screen is the story\nif (VB) document.documentElement.classList.add('vb');\n" + helpers

draw = (B / "draw6.js").read_text()
html = f"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Chatmule film 2, draft 6: one problem, one promise</title>
<!-- Two versions from one file: A (default) tells the problem in the western pictures; B (?v=b) tells it on screen. Lines 3 to 7 are shared. -->
<style>{css}</style>
{stage}
<script>
{helpers}{draw}
{tail}</script>
"""
(B / "film6.html").write_text(html)
print("wrote", B / "film6.html", len(html))
