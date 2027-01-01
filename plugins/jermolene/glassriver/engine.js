/*\
title: $:/plugins/jermolene/glassriver/engine.js
type: application/javascript
module-type: library

Physics and WebGL rendering for the Glass River storyview.

The story river keeps doing the real layout. Each tiddler frame gets a "card"
whose position, size, squash and roundness chase the frame's layout box on
springs. The frame is drawn at the sprung position with a CSS transform, and a
full-window WebGL canvas behind the page draws the matching glass slab.

Cards are keyed by tiddler title, so a tiddler that the list widget removes
and re-inserts in the same refresh (reordering, or switching to and from its
draft) keeps its motion instead of popping.

\*/

"use strict";

var MAXN = 17,
	CONFIG = "$:/config/GlassRiver/",
	DRAG_THRESHOLD = 6;

var E = null; // engine state, created on first attach

/* ---------------- public API used by the storyview ---------------- */

exports.attach = function(listWidget,storyview) {
	if(!$tw.browser) {
		return;
	}
	init();
	E.lw = listWidget;
	E.sv = storyview;
	start();
};

exports.inserted = function(title,el) {
	if(!E) {
		return;
	}
	var draftOf = getDraftOf(title),
		c = E.pending[title];
	if(!c) {
		// Morph between a tiddler and its draft
		for(var t in E.pending) {
			var p = E.pending[t];
			if(t === draftOf || p.draftOf === title) {
				c = p;
				delete E.pending[t];
				break;
			}
		}
	} else {
		delete E.pending[title];
	}
	if(c) {
		c.title = title;
		c.el = el;
		c.born = E.T;
		c.clean = false;
	} else {
		c = newCard(title,el);
		c.fresh = true;
		c.init = true;
		c.born = E.T;
		el.style.opacity = "0";
	}
	c.draftOf = draftOf;
	E.cards[title] = c;
	start();
};

exports.removed = function(title) {
	if(!E) {
		return;
	}
	var c = E.cards[title];
	if(c) {
		delete E.cards[title];
		c.el = null;
		E.pending[title] = c;
		setTimeout(exports.flushRemovals,0);
	}
};

exports.flushRemovals = function() {
	if(!E) {
		return;
	}
	for(var t in E.pending) {
		makeGhost(E.pending[t]);
	}
	E.pending = Object.create(null);
};

exports.navigated = function(title,fromPageRect) {
	if(!E) {
		return;
	}
	var c = E.cards[title];
	if(!c) {
		return;
	}
	if(c.fresh) {
		if(fromPageRect && isFinite(fromPageRect.left)) {
			c.ox0 = fromPageRect.left + (fromPageRect.width || 0) / 2;
			c.oy0 = fromPageRect.top + (fromPageRect.height || 0) / 2;
		}
	} else if(!c.rigid) {
		c.vq += 3.5;
		c.vrho += 5;
	}
	start();
};

/* ---------------- setup ---------------- */

function init() {
	if(E) {
		return;
	}
	E = {
		lw: null, sv: null, running: false, active: false,
		cards: Object.create(null), pending: Object.create(null), ghosts: [],
		pend: new Map(), drags: new Map(), lastPointer: null, reorderAt: 0, suppressClickUntil: 0,
		T: 0, last: 0, lastScroll: 0, scrollVel: 0,
		W: 0, H: 0, DPR: 1, resizeTimer: null,
		cfg: {}, tint: [1,1,1], userImage: null, imageKey: "",
		dirty: true, prevA: new Float32Array(MAXN * 4), prevP: new Float32Array(MAXN * 4),
		A: new Float32Array(MAXN * 4), P: new Float32Array(MAXN * 4),
		reduceMotion: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
	};
	E.canvas = document.createElement("canvas");
	E.canvas.className = "tc-glass-canvas";
	E.canvas.setAttribute("aria-hidden","true");
	E.bgC = document.createElement("canvas");
	E.blC = document.createElement("canvas");
	setupGL();
	readConfig();
	$tw.wiki.addEventListener("change",function(changes) {
		var bgChanged = false, other = false;
		for(var title in changes) {
			if(title.indexOf(CONFIG) === 0) {
				other = true;
				if(title === CONFIG + "Background" || title === CONFIG + "Seed") {
					bgChanged = true;
				}
			}
			if(title === E.cfg.background) {
				bgChanged = true;
			}
			if(title === "$:/palette" || title.indexOf("$:/palettes/") === 0) {
				other = true;
			}
		}
		if(other || bgChanged) {
			readConfig();
			readTint();
			if(bgChanged) {
				E.imageKey = "";
				buildBackground();
			}
			E.dirty = true;
			start();
		}
	});
	document.addEventListener("pointerdown",onPointerDown);
	installGuards();
	window.addEventListener("pointermove",onPointerMove);
	window.addEventListener("pointerup",onPointerUp);
	window.addEventListener("pointercancel",onPointerUp);
	document.addEventListener("pointerdown",function(e) {
		E.lastPointer = {x: e.clientX + window.scrollX, y: e.clientY + window.scrollY, t: performance.now()};
	},true);
	window.addEventListener("resize",function() {
		clearTimeout(E.resizeTimer);
		E.resizeTimer = setTimeout(function() {
			if(E.active) {
				resize();
			}
		},120);
	});
}

function readConfig() {
	var w = $tw.wiki, cfg = E.cfg;
	cfg.jelly = clamp(parseFloat(w.getTiddlerText(CONFIG + "Jelly","1")) || 0,0,3);
	cfg.frost = clamp(parseFloat(w.getTiddlerText(CONFIG + "Frost","0.8")),0,1);
	if(isNaN(cfg.frost)) {
		cfg.frost = 0.8;
	}
	cfg.background = (w.getTiddlerText(CONFIG + "Background","") || "").trim();
	cfg.seed = (parseInt(w.getTiddlerText(CONFIG + "Seed","7"),10) || 7) % 1000000007;
	cfg.sidebar = (w.getTiddlerText(CONFIG + "Sidebar","yes") || "").trim() !== "no";
}

function readTint() {
	var s = getComputedStyle(document.documentElement).getPropertyValue("--tc-glass-tint").trim() || "#ffffff",
		c = document.createElement("canvas").getContext("2d");
	c.fillStyle = "#ffffff";
	c.fillStyle = s;
	c.fillRect(0,0,1,1);
	var d = c.getImageData(0,0,1,1).data;
	E.tint = [d[0] / 255,d[1] / 255,d[2] / 255];
}

function getDraftOf(title) {
	var t = $tw.wiki.getTiddler(title);
	return t ? t.fields["draft.of"] : undefined;
}

function newCard(title,el) {
	return {
		title: title, el: el, x: 0, y: 0, vx: 0, vy: 0, w: 24, h: 24, vw: 0, vh: 0,
		q: 0, vq: 0, rho: 1, vrho: 0, lag: 0, vlag: 0,
		tx: 0, ty: 0, tw: 0, th: 0, lx: 0, ly: 0, W0: 1, H0: 1,
		fresh: false, init: false, born: 0, clean: true, rigid: false, held: false, leaving: false,
		seed: Math.random() * 6.283
	};
}

function makeGhost(c) {
	c.leaving = true;
	c.held = false;
	c.el = null;
	var lp = E.lastPointer, now = performance.now();
	if(lp && now - lp.t < 1500 &&
		Math.abs(lp.x - c.x) < c.w / 2 + 20 && Math.abs(lp.y - (c.y + c.lag)) < c.h / 2 + 20) {
		c.gx = lp.x;
		c.gy = lp.y;
	} else {
		c.gx = c.x + c.w / 2 - 40;
		c.gy = c.y - c.h / 2 + 30;
	}
	c.vrho += 4;
	E.ghosts.push(c);
	start();
}

/* ---------------- WebGL ---------------- */

var VS = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";
var FS = [
"precision highp float;",
"uniform sampler2D uImg, uBlur;",
"uniform vec2 uRes;",
"uniform float uT, uDpr, uFrost;",
"uniform vec3 uTint;",
"uniform int uN;",
"uniform vec4 uA[" + MAXN + "];",
"uniform vec4 uP[" + MAXN + "];",
"float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }",
"float smin(float a, float b, float k){ float h = clamp(.5 + .5*(b-a)/k, 0., 1.); return mix(b, a, h) - k*h*(1.-h); }",
"float scene(vec2 p, out float rho){",
"  float d = 1e5, best = 1e5; rho = 0.;",
"  for (int i = 0; i < " + MAXN + "; i++){",
"    if (i >= uN) break;",
"    vec4 a = uA[i]; vec4 q = uP[i];",
"    if (a.z < .5 || a.w < .5) continue;",
"    vec2 lp = p - a.xy;",
"    float di = sdBox(lp, a.zw, q.x);",
"    float ang = atan(lp.y, lp.x);",
"    di += q.y*uDpr*(5.*sin(ang*2. + uT*3.1 + q.z) + 3.*sin(ang*3. - uT*4.3 + q.z*1.7));",
"    if (di < best){ best = di; rho = q.y; }",
"    float k = (3. + 55.*q.y)*uDpr;",
"    d = d > 9e4 ? di : smin(d, di, k);",
"  }",
"  return d;",
"}",
"float bevelW(float rho){ return (9. + 34.*clamp(rho, 0., 1.))*uDpr; }",
"float hgt(vec2 p){ float r; float d = scene(p, r); float t = clamp(-d/bevelW(r), 0., 1.); return sqrt(1. - (1.-t)*(1.-t)); }",
"vec3 img(vec2 p){ return texture2D(uImg, clamp(p/uRes, .001, .999)).rgb; }",
"vec3 blr(vec2 p){ return texture2D(uBlur, clamp(p/uRes, .001, .999)).rgb; }",
"void main(){",
"  vec2 p = gl_FragCoord.xy;",
"  float rho; float d = scene(p, rho);",
"  float m = smoothstep(1., -1., d);",
"  vec3 bg = img(p);",
"  float rs; float ds = scene(p + vec2(0., 14.*uDpr), rs);",
"  bg *= 1. - 0.32*smoothstep(30.*uDpr, -14.*uDpr, ds)*(1. - m);",
"  vec3 col = bg;",
"  if (d < 2.){",
"    float e = 1.5*uDpr;",
"    float hx = hgt(p + vec2(e, 0.)) - hgt(p - vec2(e, 0.));",
"    float hy = hgt(p + vec2(0., e)) - hgt(p - vec2(0., e));",
"    float bw = bevelW(rho);",
"    vec2 g = clamp(vec2(hx, hy)/(2.*e)*bw, -3., 3.);",
"    vec3 n = normalize(vec3(-g*0.7, 1.));",
"    float rim = 1. - n.z;",
"    float h = hgt(p);",
"    vec2 off = g*(16. + 34.*clamp(rho, 0., 1.))*uDpr;",
"    float ca = 0.03 + rim*0.12;",
"    vec3 sharp = vec3(img(p + off*(1.-ca)).r, img(p + off).g, img(p + off*(1.+ca)).b);",
"    vec3 soft = blr(p + off*0.4);",
"    float inner = smoothstep(0.5, 1., h);",
"    vec3 gc = mix(sharp, soft, inner*uFrost);",
"    gc = mix(gc, uTint, inner*(0.12 + 0.55*uFrost) + 0.06);",
"    float fr = pow(clamp(rim*1.3, 0., 1.), 1.5);",
"    gc = mix(gc, vec3(0.1, 0.12, 0.16), fr*0.25);",
"    float ed = -d;",
"    gc *= 1. - 0.35*exp(-pow((ed - 1.2*uDpr)/(1.3*uDpr), 2.));",
"    gc += 0.30*exp(-pow((ed - 3.5*uDpr)/(1.4*uDpr), 2.));",
"    vec3 V = vec3(0., 0., 1.);",
"    float s1 = max(dot(n, normalize(normalize(vec3(-.5, .6, .65)) + V)), 0.);",
"    float s2 = max(dot(n, normalize(normalize(vec3(.55, -.4, .7)) + V)), 0.);",
"    gc += pow(s1, 160.)*1.4 + pow(s1, 20.)*0.08 + pow(s2, 90.)*0.35;",
"    col = mix(bg, gc, m);",
"  }",
"  gl_FragColor = vec4(col, 1.);",
"}"
].join("\n");

function setupGL() {
	var gl = E.canvas.getContext("webgl",{antialias: false, alpha: false});
	if(!gl) {
		E.gl = null;
		return;
	}
	var compile = function(type,src) {
		var s = gl.createShader(type);
		gl.shaderSource(s,src);
		gl.compileShader(s);
		if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) {
			throw new Error("Glass River shader: " + gl.getShaderInfoLog(s));
		}
		return s;
	};
	var prog = gl.createProgram();
	gl.attachShader(prog,compile(gl.VERTEX_SHADER,VS));
	gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,FS));
	gl.linkProgram(prog);
	gl.useProgram(prog);
	gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
	var aLoc = gl.getAttribLocation(prog,"a");
	gl.enableVertexAttribArray(aLoc);
	gl.vertexAttribPointer(aLoc,2,gl.FLOAT,false,0,0);
	var U = function(n) { return gl.getUniformLocation(prog,n); };
	E.u = {res: U("uRes"), t: U("uT"), dpr: U("uDpr"), frost: U("uFrost"), tint: U("uTint"), n: U("uN"), a: U("uA[0]"), p: U("uP[0]")};
	gl.uniform1i(U("uImg"),0);
	gl.uniform1i(U("uBlur"),1);
	var makeTex = function(unit) {
		var t = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D,t);
		gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
		return t;
	};
	E.texImg = makeTex(0);
	E.texBlur = makeTex(1);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
	E.gl = gl;
}

/* ---------------- background ---------------- */

function rng(s) {
	return function() {
		s |= 0; s = s + 0x6D2B79F5 | 0;
		var t = Math.imul(s ^ s >>> 15,1 | s);
		t = t + Math.imul(t ^ t >>> 7,61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}

function paintPattern(c,w,h) {
	var r = rng(E.cfg.seed), S = Math.max(w,h), DPR = E.DPR, i;
	var palettes = [
		["#14213d","#e76f51","#2a9d8f","#e9c46a","#f4a261"],
		["#0b3954","#bfd7ea","#ff5a5f","#c81d25","#087e8b"],
		["#22223b","#9a8c98","#f2e9e4","#4a4e69","#c9ada7"],
		["#003049","#d62828","#f77f00","#fcbf49","#eae2b7"],
		["#1b4332","#95d5b2","#d8f3dc","#40916c","#f4a261"]
	];
	var pal = palettes[Math.floor(r() * palettes.length)];
	var g = c.createLinearGradient(0,0,w * 0.3,h);
	g.addColorStop(0,pal[0]);
	g.addColorStop(1,pal[3]);
	c.fillStyle = g;
	c.fillRect(0,0,w,h);
	c.filter = "blur(" + Math.round(S * 0.06) + "px)";
	for(i = 0; i < 9; i++) {
		c.fillStyle = pal[1 + Math.floor(r() * 4)];
		c.globalAlpha = 0.55 + r() * 0.4;
		c.beginPath();
		c.arc(r() * w,r() * h,S * (0.1 + r() * 0.25),0,Math.PI * 2);
		c.fill();
	}
	c.filter = "none";
	c.globalAlpha = 1;
	var step = Math.round(34 * DPR);
	c.strokeStyle = "rgba(255,255,255,0.22)";
	c.lineWidth = Math.max(1,DPR);
	c.beginPath();
	for(var x = (w % step) / 2; x < w; x += step) { c.moveTo(x,0); c.lineTo(x,h); }
	for(var y = (h % step) / 2; y < h; y += step) { c.moveTo(0,y); c.lineTo(w,y); }
	c.stroke();
	for(i = 0; i < 7; i++) {
		c.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.8)" : pal[Math.floor(r() * 5)];
		c.lineWidth = DPR * (2 + r() * 10);
		c.beginPath();
		c.arc(r() * w,r() * h,S * (0.03 + r() * 0.12),0,Math.PI * 2);
		c.stroke();
	}
	c.save();
	c.translate(w * r(),h * r());
	c.rotate(-0.5 + r());
	for(i = 0; i < 6; i++) {
		c.fillStyle = i % 2 ? pal[2] : "rgba(255,255,255,.85)";
		c.fillRect(-S,i * 18 * DPR,S * 2,9 * DPR);
	}
	c.restore();
}

function imageSource(title) {
	var t = $tw.wiki.getTiddler(title);
	if(!t) {
		return null;
	}
	if(t.fields._canonical_uri) {
		return t.fields._canonical_uri;
	}
	var type = t.fields.type || "image/png",
		info = $tw.config.contentTypeInfo[type],
		text = t.fields.text || "";
	if(info && info.encoding === "base64") {
		return "data:" + type + ";base64," + text;
	}
	return "data:" + type + "," + encodeURIComponent(text);
}

function buildBackground() {
	if(!E.gl || !E.W) {
		return;
	}
	var title = E.cfg.background;
	if(title) {
		var t = $tw.wiki.getTiddler(title),
			key = title + "|" + (t && t.fields.modified ? t.fields.modified.getTime() : "");
		if(key !== E.imageKey) {
			E.imageKey = key;
			var src = imageSource(title);
			if(src) {
				var img = new Image();
				if(/^https?:/i.test(src)) {
					img.crossOrigin = "anonymous";
				}
				img.onload = function() {
					if(E.imageKey === key) {
						E.userImage = img;
						paintBackground();
					}
				};
				img.onerror = function() {
					if(E.imageKey === key) {
						E.userImage = null;
						paintBackground();
					}
				};
				img.src = src;
				return;
			}
			E.userImage = null;
		}
	} else {
		E.userImage = null;
		E.imageKey = "";
	}
	paintBackground();
}

function paintBackground() {
	var W = E.W, H = E.H, gl = E.gl, DPR = E.DPR;
	E.bgC.width = E.blC.width = W;
	E.bgC.height = E.blC.height = H;
	var c = E.bgC.getContext("2d");
	var img = E.userImage;
	if(img) {
		var iw0 = img.naturalWidth || 1000, ih0 = img.naturalHeight || 1000,
			s = Math.max(W / iw0,H / ih0), iw = iw0 * s, ih = ih0 * s;
		c.drawImage(img,(W - iw) / 2,(H - ih) / 2,iw,ih);
	} else {
		paintPattern(c,W,H);
	}
	var b = E.blC.getContext("2d"), br = Math.round(22 * DPR);
	b.filter = "blur(" + br + "px)";
	b.drawImage(E.bgC,-br * 2,-br * 2,W + br * 4,H + br * 4);
	b.filter = "none";
	try {
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,E.texImg);
		gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,E.bgC);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D,E.texBlur);
		gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,E.blC);
	} catch(ex) {
		// A cross-origin image without CORS headers taints the canvas; fall back to the pattern
		if(E.userImage) {
			E.userImage = null;
			paintBackground();
			return;
		}
	}
	E.dirty = true;
	start();
}

function resize() {
	E.DPR = Math.min(window.devicePixelRatio || 1,2);
	E.W = Math.round(window.innerWidth * E.DPR);
	E.H = Math.round(window.innerHeight * E.DPR);
	E.canvas.width = E.W;
	E.canvas.height = E.H;
	E.gl.viewport(0,0,E.W,E.H);
	E.imageKey = "";
	buildBackground();
	E.dirty = true;
}

/* ---------------- activation ---------------- */

function isActive() {
	var lw = E.lw;
	return !!(lw && lw.storyview === E.sv && lw.parentDomNode && lw.parentDomNode.isConnected);
}

function activate() {
	if(E.active) {
		return;
	}
	E.active = true;
	document.documentElement.classList.add("tc-glass-active");
	if(E.gl) {
		document.body.insertBefore(E.canvas,document.body.firstChild);
		readTint();
		resize();
	}
	E.lastScroll = window.scrollY;
}

function deactivate() {
	if(!E.active) {
		return;
	}
	E.active = false;
	document.documentElement.classList.remove("tc-glass-active","tc-glass-dragging");
	if(E.canvas.parentNode) {
		E.canvas.parentNode.removeChild(E.canvas);
	}
	for(var t in E.cards) {
		clearStyles(E.cards[t].el);
	}
	E.cards = Object.create(null);
	E.pending = Object.create(null);
	E.ghosts = [];
	E.drags.clear();
	E.pend.forEach(function(p) { clearTimeout(p.timer); });
	E.pend.clear();
}

function start() {
	if(!E.running) {
		E.running = true;
		E.last = performance.now();
		requestAnimationFrame(frame);
	}
}

/* ---------------- dragging to reorder ---------------- */

var LONG_PRESS = 350, LONG_PRESS_SLOP = 8;

/*
Work out whether a pointerdown can pick up a tiddler, and how:
"pad"   - the frame's own padding (the rim of the glass) or bare title bar: drag at once with a mouse or pen
"title" - the title link: needs a long press, so a quick drag still does TiddlyWiki's drag-to-import
*/
function grabZone(e) {
	if(!E.active || !E.gl || (e.button !== undefined && e.button > 0)) {
		return null;
	}
	var target = e.target;
	if(!target || !target.closest) {
		return null;
	}
	var frameEl = target.closest(".tc-tiddler-frame");
	if(!frameEl || frameEl.parentNode !== E.lw.parentDomNode || frameEl.classList.contains("tc-tiddler-edit-frame")) {
		return null;
	}
	var inTitle = target.closest(".tc-tiddler-title");
	if(!(target === frameEl || inTitle)) {
		return null;
	}
	if(target.closest("button,input,textarea,select,label,[contenteditable],.tc-tiddler-controls,.tc-tiddler-info,.tc-popup,.tc-drop-down")) {
		return null;
	}
	var title = null;
	for(var t in E.cards) {
		if(E.cards[t].el === frameEl) {
			title = t;
			break;
		}
	}
	if(!title) {
		return null;
	}
	return {title: title, kind: target.closest("a") ? "title" : "pad"};
}

function isHeld(title) {
	for(var d of E.drags.values()) {
		if(d.title === title) {
			return true;
		}
	}
	return false;
}

function beginDrag(pointerId,title,clientX,clientY,pointerType) {
	var c = E.cards[title];
	if(!c || isHeld(title)) {
		return;
	}
	var px = clientX + window.scrollX, py = clientY + window.scrollY;
	E.drags.set(pointerId,{title: title, ox: c.x - px, oy: c.y + c.lag - py, px: px, py: py, cy: clientY, touch: pointerType === "touch"});
	document.documentElement.classList.add("tc-glass-dragging");
	var sel = window.getSelection && window.getSelection();
	if(sel) {
		sel.removeAllRanges();
	}
	start();
}

function onPointerDown(e) {
	var z = grabZone(e);
	if(!z || isHeld(z.title)) {
		return;
	}
	if(z.kind === "pad" && e.pointerType !== "touch") {
		E.pend.set(e.pointerId,{title: z.title, sx: e.clientX, sy: e.clientY, type: e.pointerType});
		e.preventDefault();
		return;
	}
	// Long press: a still pointer for LONG_PRESS ms picks the tiddler up
	var p = {title: z.title, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, type: e.pointerType, long: true};
	p.timer = setTimeout(function() {
		if(E.pend.get(e.pointerId) !== p) {
			return;
		}
		E.pend.delete(e.pointerId);
		beginDrag(e.pointerId,p.title,p.x,p.y,p.type);
		var c = E.cards[p.title];
		if(c) {
			c.vq -= 2.5;
			c.vrho += 4;
		}
		if(navigator.vibrate && p.type === "touch") {
			navigator.vibrate(10);
		}
	},LONG_PRESS);
	E.pend.set(e.pointerId,p);
}

function onPointerMove(e) {
	var p = E && E.pend.get(e.pointerId);
	if(p) {
		var dist = Math.hypot(e.clientX - p.sx,e.clientY - p.sy);
		if(p.long) {
			p.x = e.clientX;
			p.y = e.clientY;
			if(dist > LONG_PRESS_SLOP) {
				clearTimeout(p.timer);
				E.pend.delete(e.pointerId);
			}
			return;
		}
		if(dist < DRAG_THRESHOLD) {
			return;
		}
		E.pend.delete(e.pointerId);
		beginDrag(e.pointerId,p.title,p.sx,p.sy,p.type);
	}
	var d = E && E.drags.get(e.pointerId);
	if(d) {
		d.px = e.clientX + window.scrollX;
		d.py = e.clientY + window.scrollY;
		d.cy = e.clientY;
		e.preventDefault();
		reorder(d);
		start();
	}
}

function onPointerUp(e) {
	if(!E) {
		return;
	}
	var p = E.pend.get(e.pointerId);
	if(p && p.timer) {
		clearTimeout(p.timer);
	}
	E.pend.delete(e.pointerId);
	if(E.drags.delete(e.pointerId)) {
		// The pointer is released over the title link, so swallow the click that follows
		E.suppressClickUntil = performance.now() + 400;
		if(E.drags.size === 0) {
			document.documentElement.classList.remove("tc-glass-dragging");
		}
	}
	start();
}

function installGuards() {
	// A picked-up tiddler must not start TiddlyWiki's native drag, scroll the page, open a context menu or follow its link
	document.addEventListener("dragstart",function(e) {
		if(!E.active) {
			return;
		}
		if(E.drags.size) {
			e.preventDefault();
			return;
		}
		// A native drag has won the race: cancel any pending long press
		E.pend.forEach(function(p) { clearTimeout(p.timer); });
		E.pend.clear();
	},true);
	document.addEventListener("touchmove",function(e) {
		if(!E.active) {
			return;
		}
		for(var d of E.drags.values()) {
			if(d.touch) {
				e.preventDefault();
				return;
			}
		}
	},{passive: false, capture: true});
	document.addEventListener("contextmenu",function(e) {
		if(E.active && (E.drags.size || Array.from(E.pend.values()).some(function(p) { return p.long; }))) {
			e.preventDefault();
		}
	},true);
	document.addEventListener("click",function(e) {
		if(E.active && E.suppressClickUntil && performance.now() < E.suppressClickUntil) {
			e.preventDefault();
			e.stopPropagation();
		}
	},true);
}

function storyTitle() {
	var f = E.lw.getAttribute("filter","") || "",
		m = /list\[([^\]]+)\]/.exec(f);
	return m ? m[1] : "$:/StoryList";
}

function reorder(d) {
	var now = performance.now();
	if(now - E.reorderAt < 150) {
		return;
	}
	var children = E.lw.children, order = [], i;
	for(i = 0; i < children.length; i++) {
		var t = children[i].parseTreeNode && children[i].parseTreeNode.itemTitle;
		if(t && E.cards[t]) {
			order.push(t);
		}
	}
	var others = order.filter(function(t) { return t !== d.title; }),
		idx = others.length;
	for(i = 0; i < others.length; i++) {
		var c = E.cards[others[i]];
		if(d.py + d.oy < c.ty) {
			idx = i;
			break;
		}
	}
	var wanted = others.slice(0,idx).concat([d.title],others.slice(idx));
	if(wanted.join("\n") === order.join("\n")) {
		return;
	}
	// Apply the same move to the story list, which may hold titles that aren't rendered
	var title = storyTitle(),
		list = $tw.wiki.getTiddlerList(title).filter(function(t) { return t !== d.title; }),
		before = others[idx],
		pos = before === undefined ? list.length : list.indexOf(before);
	if(pos < 0) {
		pos = list.length;
	}
	list.splice(pos,0,d.title);
	E.reorderAt = now;
	$tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getTiddler(title),{title: title, list: list}));
}

/* ---------------- per-frame work ---------------- */

function clamp(v,a,b) {
	return Math.min(b,Math.max(a,v));
}

function spring(c,key,vkey,target,k,z,dt) {
	var a = k * (target - c[key]) - 2 * z * Math.sqrt(k) * c[vkey];
	c[vkey] += a * dt;
	c[key] += c[vkey] * dt;
}

function layoutRect(el) {
	var x = 0, y = 0, n = el;
	while(n) {
		x += n.offsetLeft;
		y += n.offsetTop;
		var p = n.offsetParent;
		if(p) {
			x += p.clientLeft;
			y += p.clientTop;
		}
		n = p;
	}
	return {x: x, y: y, w: el.offsetWidth, h: el.offsetHeight};
}

function clearStyles(el) {
	if(el) {
		el.style.transform = "";
		el.style.opacity = "";
		el.style.filter = "";
	}
}

function atRest(c) {
	return !c.held && !c.leaving &&
		Math.abs(c.x - c.tx) < 0.3 && Math.abs(c.y - c.ty) < 0.3 && Math.abs(c.vx) + Math.abs(c.vy) < 1 &&
		Math.abs(c.w - c.tw) < 0.3 && Math.abs(c.h - c.th) < 0.3 &&
		Math.abs(c.q) < 0.001 && Math.abs(c.vq) < 0.01 && Math.abs(c.rho) < 0.003 && Math.abs(c.vrho) < 0.01 &&
		Math.abs(c.lag) < 0.2 && Math.abs(c.vlag) < 1;
}

function step(c,dt,jelly) {
	var steps = Math.ceil(dt / (1 / 240)), h = dt / steps,
		pk = c.held ? 900 : 150, pz = c.held ? 0.85 : 0.55,
		soft = jelly > 0 && !E.reduceMotion,
		qz = soft ? 0.16 : 1, rz = soft ? 0.42 : 1,
		depth = clamp(Math.abs((c.y - window.scrollY) / window.innerHeight - 0.5) * 2,0,1.5),
		lagT = clamp(E.scrollVel * 0.035 * (0.5 + 0.7 * depth),-70,70) * jelly;
	for(var i = 0; i < steps; i++) {
		spring(c,"x","vx",c.tx,pk,pz,h);
		spring(c,"y","vy",c.ty,pk,pz,h);
		spring(c,"w","vw",c.tw,c.leaving ? 200 : 110,0.62,h);
		spring(c,"h","vh",c.th,c.leaving ? 200 : 110,0.62,h);
		spring(c,"lag","vlag",lagT,140,0.4,h);
		var vy = c.vy + c.vlag,
			qT = jelly * (clamp((Math.abs(vy) - Math.abs(c.vx)) * 0.00045,-0.28,0.28) + clamp(Math.abs(E.scrollVel) * 0.00012,0,0.12)),
			speed = Math.hypot(c.vx,vy),
			rT = clamp((c.held ? 0.35 : 0) + (c.leaving ? 1 : 0) + jelly * (speed * 0.0011 + Math.abs(c.q) * 1.6),0,1);
		spring(c,"q","vq",qT,230,qz,h);
		spring(c,"rho","vrho",rT,170,rz,h);
	}
}

function frame(now) {
	if(!isActive()) {
		deactivate();
		E.running = false;
		return;
	}
	activate();
	if(!E.gl) {
		E.running = false;
		return;
	}
	var dt = Math.min(0.05,(now - E.last) / 1000);
	E.last = now;
	E.T += dt;
	var jellyAll = E.reduceMotion ? 0 : E.cfg.jelly,
		scrollX = window.scrollX, scrollY = window.scrollY,
		ds = scrollY - E.lastScroll;
	E.lastScroll = scrollY;
	E.scrollVel += ((dt > 0 ? ds / dt : 0) - E.scrollVel) * Math.min(1,dt * 12);
	if(Math.abs(E.scrollVel) < 1) {
		E.scrollVel = 0;
	}

	// Read layout of every frame in the river
	var seen = Object.create(null), children = E.lw.children, list = [], i, c, t;
	for(i = 0; i < children.length; i++) {
		t = children[i].parseTreeNode && children[i].parseTreeNode.itemTitle;
		var el = children[i].findFirstDomNode();
		if(!t || !el || el.nodeType !== Node.ELEMENT_NODE) {
			continue;
		}
		c = E.cards[t];
		if(!c) {
			c = E.cards[t] = newCard(t,el);
		}
		c.el = el;
		seen[t] = true;
		var L = layoutRect(el);
		c.lx = L.x; c.ly = L.y; c.W0 = Math.max(1,L.w); c.H0 = Math.max(1,L.h);
		c.tx = L.x + L.w / 2; c.ty = L.y + L.h / 2; c.tw = L.w; c.th = L.h;
		c.rigid = el.classList.contains("tc-tiddler-edit-frame");
		c.held = false;
		list.push(c);
	}
	for(t in E.cards) {
		if(!seen[t]) {
			delete E.cards[t];
		}
	}
	E.drags.forEach(function(d) {
		var dc = E.cards[d.title];
		if(dc) {
			dc.held = true;
			dc.tx = d.px + d.ox;
			dc.ty = d.py + d.oy;
		}
	});

	// Physics
	for(i = 0; i < list.length; i++) {
		c = list[i];
		if(!c.init) {
			c.x = c.tx; c.y = c.ty; c.w = c.tw; c.h = c.th; c.rho = 0; c.init = true;
		}
		if(c.fresh) {
			c.x = c.ox0 !== undefined ? c.ox0 : c.tx;
			c.y = c.oy0 !== undefined ? c.oy0 : c.ty - c.th / 2 + 20;
			c.w = c.h = 24; c.rho = 1; c.fresh = false;
		}
		if(E.T - c.born > 1 && !c.held) {
			c.w = c.tw; c.h = c.th; c.vw = c.vh = 0;
		}
		step(c,dt,c.rigid ? 0 : jellyAll);
	}
	for(i = E.ghosts.length - 1; i >= 0; i--) {
		c = E.ghosts[i];
		c.tx = c.gx; c.ty = c.gy;
		c.tw = c.th = Math.hypot(c.x - c.gx,c.y - c.gy) > 50 ? 26 : 0;
		step(c,dt,jellyAll);
		if(c.tw === 0 && c.w < 1.5) {
			E.ghosts.splice(i,1);
		}
	}

	// Build uniforms: sidebar slab first, then cards and ghosts in view
	var A = E.A, P = E.P, DPR = E.DPR, H = E.H, n = 0, vw = window.innerWidth, vh = window.innerHeight;
	A.fill(0);
	P.fill(0);
	if(E.cfg.sidebar) {
		var sb = document.querySelector(".tc-sidebar-scrollable");
		if(sb) {
			var r = sb.getBoundingClientRect(),
				fixed = getComputedStyle(sb).position === "fixed",
				left = r.left + (fixed ? 22 : 0), top = r.top + (fixed ? 46 : 0),
				right = r.right - (fixed ? 14 : 0), bottom = Math.min(r.bottom,vh) - (fixed ? 14 : 0);
			if(right - left > 20 && bottom - top > 20) {
				A.set([(left + right) / 2 * DPR,H - (top + bottom) / 2 * DPR,(right - left) / 2 * DPR,(bottom - top) / 2 * DPR],0);
				P.set([14 * DPR,0,0,0],0);
				n = 1;
			}
		}
	}
	var moving = false, all = list.concat(E.ghosts);
	for(i = 0; i < all.length; i++) {
		c = all[i];
		var rest = atRest(c);
		if(rest && !c.leaving) {
			c.x = c.tx; c.y = c.ty; c.w = c.tw; c.h = c.th; c.q = c.rho = c.lag = 0;
			c.vx = c.vy = c.vw = c.vh = c.vq = c.vrho = c.vlag = 0;
		} else {
			moving = true;
		}
		var sw = Math.max(0,c.w * Math.exp(-c.q)), sh = Math.max(0,c.h * Math.exp(c.q)),
			cx = c.x, cy = c.y + c.lag,
			rhoC = clamp(c.rho,0,1),
			half = Math.min(sw,sh) / 2,
			rad = Math.min(half,12 + (half - 12) * rhoC);
		if(n < MAXN && sw > 0.5 && sh > 0.5 &&
			cx + sw / 2 - scrollX > -80 && cx - sw / 2 - scrollX < vw + 80 &&
			cy + sh / 2 - scrollY > -80 && cy - sh / 2 - scrollY < vh + 80) {
			A.set([(cx - scrollX) * DPR,H - (cy - scrollY) * DPR,sw / 2 * DPR,sh / 2 * DPR],n * 4);
			P.set([Math.max(2,rad) * DPR,rhoC * (0.3 + 0.7 * Math.min(1,jellyAll)),c.seed,0],n * 4);
			n++;
		}
		if(!c.el) {
			continue;
		}
		if(rest) {
			if(!c.clean) {
				clearStyles(c.el);
				c.clean = true;
			}
			continue;
		}
		c.clean = false;
		var tr;
		if(c.rigid) {
			tr = "translate(" + (cx - c.W0 / 2 - c.lx) + "px," + (cy - c.H0 / 2 - c.ly) + "px)";
		} else {
			tr = "translate(" + (cx - sw / 2 - c.lx) + "px," + (cy - sh / 2 - c.ly) + "px) scale(" + (sw / c.W0) + "," + (sh / c.H0) + ")";
		}
		c.el.style.transform = tr;
		var grow = c.tw > 0 ? clamp((c.w / c.tw - 0.4) * 1.7,0,1) : 1,
			op = (c.rigid ? 1 : clamp(1 - rhoC * 0.85,0,1)) * grow;
		c.el.style.opacity = op > 0.995 ? "" : op.toFixed(3);
		var bl = (!c.rigid && rhoC > 0.06 && c.H0 < 1600) ? "blur(" + (rhoC * 2.5).toFixed(2) + "px)" : "";
		if(c.el.style.filter !== bl) {
			c.el.style.filter = bl;
		}
	}

	// Draw only when something changed
	var same = !E.dirty;
	if(same) {
		for(i = 0; i < MAXN * 4; i++) {
			if(A[i] !== E.prevA[i] || P[i] !== E.prevP[i]) {
				same = false;
				break;
			}
		}
	}
	if(!same || moving) {
		var gl = E.gl, u = E.u;
		gl.uniform2f(u.res,E.W,E.H);
		gl.uniform1f(u.t,E.T);
		gl.uniform1f(u.dpr,DPR);
		gl.uniform1f(u.frost,E.cfg.frost);
		gl.uniform3f(u.tint,E.tint[0],E.tint[1],E.tint[2]);
		gl.uniform1i(u.n,n);
		gl.uniform4fv(u.a,A);
		gl.uniform4fv(u.p,P);
		gl.drawArrays(gl.TRIANGLES,0,3);
		E.prevA.set(A);
		E.prevP.set(P);
		E.dirty = false;
	}
	requestAnimationFrame(frame);
}
