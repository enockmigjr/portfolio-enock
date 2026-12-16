export function baseCss(fontCss) {
  return `
${fontCss}
:root{--ink:#0b0b0c;--bone:#f2eee4;--acid:#d7ff3e;--flame:#ff5b22;--cobalt:#3b55ff;}
*{box-sizing:border-box;margin:0;padding:0;}
html,body{width:100%;height:100%;overflow:hidden;background:#0b0b0c;}
body{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;}
.poster{position:relative;width:100vw;height:100vh;overflow:hidden;font-family:'Archivo',sans-serif;color:var(--bone);background:var(--ink);display:flex;flex-direction:column;}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(242,238,228,.065) 1px,transparent 1px),linear-gradient(90deg,rgba(242,238,228,.065) 1px,transparent 1px);-webkit-mask-image:radial-gradient(ellipse at 50% 42%,#000 20%,transparent 82%);pointer-events:none;}
.glow{position:absolute;border-radius:50%;filter:blur(42px);pointer-events:none;}
.glow--cobalt{width:58vw;height:58vw;right:-18vw;top:-27vw;background:radial-gradient(circle,rgba(59,85,255,.55),transparent 65%);}
.glow--flame{width:42vw;height:42vw;left:-17vw;bottom:-23vw;background:radial-gradient(circle,rgba(255,91,34,.4),transparent 65%);}
.vignette{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.35));pointer-events:none;}
`;
}

export function landscapeHtml(fontCss) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
${baseCss(fontCss)}
.ls{padding:4.6vh 5.2vw 0;}
.ls .grid{background-size:5.2vw 5.2vw;}
.ls-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:2vw;font-family:'Mono';font-size:min(1.15vw,2.15vh);font-weight:500;letter-spacing:.11em;text-transform:uppercase;color:rgba(242,238,228,.68);}
.ls-brand{display:flex;align-items:center;gap:1.2vw;}
.ls-mark{display:inline-flex;align-items:flex-start;padding:.8vh 1vw .65vh;border-radius:.65vw;background:linear-gradient(120deg,#d7ff3e 0 54%,#f2eee4 54% 58%,#ff5b22 58% 100%);color:var(--ink);font-family:'Archivo';font-weight:900;font-size:min(1.85vw,3.35vh);letter-spacing:-.05em;line-height:1;text-transform:none;}
.ls-mark sup{font-size:.5em;margin-left:.08em;}
.ls-hero{position:relative;z-index:2;flex:1;display:flex;flex-direction:column;justify-content:center;padding-top:1vh;}
.ls-pill{align-self:flex-end;margin-right:1vw;margin-bottom:min(1.6vh,.8vw);padding:.9vh 1.25vw;border-radius:999px;background:var(--acid);color:var(--ink);font-family:'Mono';font-weight:700;font-size:min(1vw,1.9vh);letter-spacing:.1em;text-transform:uppercase;box-shadow:0 .55vh 0 var(--flame);transform:rotate(-2deg);}
.ls-display{display:flex;align-items:baseline;gap:.015em;font-weight:900;font-size:min(20.5vw,36vh);line-height:.76;letter-spacing:-.072em;white-space:nowrap;margin-left:-.03em;}
.ls-big{color:var(--bone);}
.ls-year{color:transparent;-webkit-text-stroke:clamp(2px,.3vw,5px) var(--acid);}
.ls-bottom{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-end;gap:2vw;padding-bottom:3.4vh;}
.ls-who h1{font-size:min(3.55vw,6.2vh);font-weight:800;letter-spacing:-.04em;line-height:1;}
.ls-who h1 span{color:var(--acid);}
.ls-who p{margin-top:1.5vh;font-family:'Mono';font-size:min(1vw,1.85vh);font-weight:500;letter-spacing:.07em;color:rgba(242,238,228,.68);text-transform:uppercase;}
.ls-who p i{font-style:normal;color:var(--acid);margin:0 .35em;}
.ls-status{display:flex;align-items:center;gap:.55vw;font-family:'Mono';font-size:min(.9vw,1.65vh);letter-spacing:.07em;color:rgba(242,238,228,.72);text-transform:uppercase;white-space:nowrap;padding-bottom:.7vh;}
.ls-status b{width:.7vw;height:.7vw;border-radius:50%;background:var(--acid);box-shadow:0 0 0 .35vw rgba(215,255,62,.18);}
.ls-bar{position:relative;z-index:2;margin:0 -5.2vw;padding:2.05vh 5.2vw 2.25vh;background:var(--acid);color:var(--ink);font-weight:900;font-size:min(1.2vw,2.2vh);letter-spacing:.035em;text-transform:uppercase;white-space:nowrap;display:flex;justify-content:center;}
.ls-bar em{font-style:normal;color:var(--flame);margin:0 .85vw;}
</style></head><body><div class="poster ls">
<div class="grid"></div><div class="glow glow--cobalt"></div><div class="glow glow--flame"></div><div class="vignette"></div>
<header class="ls-top"><div class="ls-brand"><span class="ls-mark">EMJ<sup>©</sup></span><span>ÉDITION 2027</span></div><div>✦ COTONOU, BÉNIN · 06°22′N 2°25′E</div></header>
<section class="ls-hero"><div class="ls-pill">LE PROCHAIN CHAPITRE</div><div class="ls-display"><span class="ls-big">BIG</span><span class="ls-year">2027</span></div></section>
<section class="ls-bottom"><div class="ls-who"><h1>Enock J. Mignanwande<span>.</span></h1><p>DÉVELOPPEUR WEB ET BUREAU <i>·</i> FULLSTACK <i>·</i> IA <i>·</i> WEB <i>·</i> BUREAU <i>·</i> MOBILE</p></div><div class="ls-status"><b></b> DISPONIBLE POUR DE NOUVEAUX DÉFIS</div></section>
<footer class="ls-bar"><span>VOIR PLUS GRAND <em>✦</em> IA UTILE <em>✦</em> RAYONNER DEPUIS COTONOU <em>✦</em> IMPACT MESURABLE</span></footer>
</div></body></html>`;
}

export function squareHtml(fontCss) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
${baseCss(fontCss)}
.sq{background:var(--acid);color:var(--ink);padding:5.2vw 5.6vw 0;}
.sq-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(11,11,12,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(11,11,12,.09) 1px,transparent 1px);background-size:6vw 6vw;-webkit-mask-image:radial-gradient(ellipse at 50% 40%,#000 25%,transparent 85%);pointer-events:none;}
.sq-glow{position:absolute;border-radius:50%;filter:blur(32px);pointer-events:none;}
.sq-glow--cobalt{width:72vw;height:72vw;right:-30vw;top:-32vw;background:radial-gradient(circle,rgba(59,85,255,.34),transparent 65%);}
.sq-glow--flame{width:56vw;height:56vw;left:-26vw;bottom:-26vw;background:radial-gradient(circle,rgba(255,91,34,.4),transparent 65%);}
.sq-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;font-family:'Mono';font-size:2.05vw;font-weight:600;letter-spacing:.11em;text-transform:uppercase;}
.sq-brand{display:flex;align-items:center;gap:3.2vw;}
.sq-mark{display:inline-flex;align-items:flex-start;padding:1.6vw 1.9vw 1.3vw;border-radius:1.4vw;background:var(--ink);color:var(--acid);font-family:'Archivo';font-weight:900;font-size:3.6vw;letter-spacing:-.05em;line-height:1;text-transform:none;}
.sq-mark sup{font-size:.5em;margin-left:.08em;}
.sq-hero{position:relative;z-index:2;flex:1;display:flex;flex-direction:column;justify-content:center;}
.sq-pill{align-self:flex-end;margin-bottom:2.2vw;padding:1.5vw 2.2vw;border-radius:999px;background:var(--ink);color:var(--acid);font-family:'Mono';font-weight:700;font-size:2.05vw;letter-spacing:.1em;text-transform:uppercase;box-shadow:0 .9vw 0 var(--cobalt);transform:rotate(-2deg);}
.sq-display{display:flex;flex-direction:column;font-weight:900;font-size:37vw;line-height:.76;letter-spacing:-.075em;margin-left:-.04em;}
.sq-big{color:var(--ink);}
.sq-year{color:transparent;-webkit-text-stroke:.06em var(--ink);margin-left:.02em;}
.sq-card{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-end;gap:3vw;padding:3vw 0 3.6vw;}
.sq-card h1{font-size:5.2vw;font-weight:800;letter-spacing:-.045em;line-height:1;}
.sq-card h1 span{color:var(--flame);}
.sq-card p{margin-top:1.5vw;font-family:'Mono';font-size:1.72vw;font-weight:600;letter-spacing:.03em;color:rgba(11,11,12,.72);text-transform:uppercase;white-space:nowrap;}
.sq-status{display:flex;align-items:center;gap:1.2vw;font-family:'Mono';font-size:1.65vw;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;padding-bottom:.5vw;}
.sq-status b{width:1.5vw;height:1.5vw;border-radius:50%;background:var(--ink);box-shadow:0 0 0 .7vw rgba(11,11,12,.12);}
.sq-bar{position:relative;z-index:2;margin:0 -5.6vw;padding:2.5vw 2.4vw;background:var(--ink);color:var(--acid);display:flex;justify-content:center;align-items:center;gap:.75vw;font-weight:900;font-size:1.62vw;letter-spacing:.01em;text-transform:uppercase;white-space:nowrap;}
.sq-bar em{font-style:normal;color:var(--flame);}
</style></head><body><div class="poster sq">
<div class="sq-grid"></div><div class="sq-glow sq-glow--cobalt"></div><div class="sq-glow sq-glow--flame"></div>
<header class="sq-top"><div class="sq-brand"><span class="sq-mark">EMJ<sup>©</sup></span><span>ÉDITION 2027</span></div><span>COTONOU, BÉNIN</span></header>
<div class="sq-hero"><div class="sq-pill">LE PROCHAIN CHAPITRE</div><div class="sq-display"><span class="sq-big">BIG</span><span class="sq-year">2027</span></div></div>
<div class="sq-card"><div><h1>Enock J. Mignanwande<span>.</span></h1><p>Développeur Web et Bureau — Fullstack · IA · Mobile</p></div><div class="sq-status"><b></b> DISPONIBLE</div></div>
<footer class="sq-bar"><span>VOIR PLUS GRAND</span><em>✦</em><span>IA UTILE</span><em>✦</em><span>RAYONNER DEPUIS COTONOU</span><em>✦</em><span>IMPACT MESURABLE</span></footer>
</div></body></html>`;
}

export function storyHtml(fontCss) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
${baseCss(fontCss)}
.st{padding:13vh 7vw;justify-content:flex-start;}
.st .grid{background-size:9vw 9vw;}
.st-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;font-family:'Mono';font-size:2.05vw;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:rgba(242,238,228,.66);}
.st-mark{padding:1.4vw 1.8vw 1.1vw;border-radius:1.3vw;background:linear-gradient(120deg,#d7ff3e 0 54%,#f2eee4 54% 58%,#ff5b22 58% 100%);color:var(--ink);font-family:'Archivo';font-weight:900;font-size:3.6vw;letter-spacing:-.05em;line-height:1;text-transform:none;}
.st-pill{position:relative;z-index:2;align-self:flex-start;margin-top:4vh;padding:1.7vw 2.6vw;border-radius:999px;background:var(--acid);color:var(--ink);font-family:'Mono';font-weight:700;font-size:2.05vw;letter-spacing:.1em;text-transform:uppercase;box-shadow:0 1vw 0 var(--flame);transform:rotate(-2deg);}
.st-display{position:relative;z-index:2;display:flex;flex-direction:column;margin-top:3vh;font-weight:900;font-size:36vw;line-height:.74;letter-spacing:-.078em;margin-left:-.05em;}
.st-big{color:var(--bone);}
.st-year{color:transparent;-webkit-text-stroke:.05em var(--acid);margin-left:.02em;}
.st-manifesto{position:relative;z-index:2;margin-top:3.5vh;font-family:'Serif';font-style:italic;font-size:5.4vw;line-height:1.05;letter-spacing:-.02em;color:rgba(242,238,228,.92);}
.st-manifesto em{color:var(--acid);}
.st-card{position:relative;z-index:2;margin-top:auto;}
.st-rule{height:1px;background:rgba(242,238,228,.18);margin-bottom:2.6vh;}
.st-card h1{font-size:6.6vw;font-weight:800;letter-spacing:-.045em;line-height:1;}
.st-card h1 span{color:var(--acid);}
.st-card p{margin-top:1.4vh;font-family:'Mono';font-size:1.95vw;font-weight:500;letter-spacing:.07em;color:rgba(242,238,228,.68);text-transform:uppercase;}
.st-meta{display:flex;justify-content:space-between;align-items:center;gap:2vw;margin-top:2.8vh;font-family:'Mono';font-size:1.7vw;letter-spacing:.03em;color:rgba(242,238,228,.62);text-transform:uppercase;}
.st-meta span{display:flex;align-items:center;gap:1vw;white-space:nowrap;}
.st-meta b{width:1.4vw;height:1.4vw;border-radius:50%;background:var(--acid);box-shadow:0 0 0 .6vw rgba(215,255,62,.16);}
</style></head><body><div class="poster st">
<div class="grid"></div><div class="glow glow--cobalt"></div><div class="glow glow--flame"></div><div class="vignette"></div>
<header class="st-top"><span class="st-mark">EMJ<sup>©</sup></span><span>ÉDITION 2027</span></header>
<div class="st-pill">LE PROCHAIN CHAPITRE</div>
<div class="st-display"><span class="st-big">BIG</span><span class="st-year">2027</span></div>
<p class="st-manifesto">Voir plus grand.<br><em>Construire utile.</em><br>Rayonner depuis Cotonou.</p>
<div class="st-card"><div class="st-rule"></div><h1>Enock J. Mignanwande<span>.</span></h1><p>Développeur Web et Bureau — Fullstack · IA · Mobile</p><div class="st-meta"><span><b></b> Disponible pour de nouveaux défis</span><span>mignanwandeenockjunior@gmail.com</span></div></div>
</div></body></html>`;
}