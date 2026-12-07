'use strict';
/* ---------- Spotty Sphericle: a lit form drawn as halftone dots on its own surface ---------- */
(()=>{
const DEF = {
  form:'sphere', formH:1, sharp:16, tube:0.4, point:1, puffs:7, flatBase:0.5, formSeed:1, billow:0, billowRate:0.12,
  ripple:'none', rippleAmp:0.03, rippleWaves:6, rippleRate:0.3, jiggle:0, jiggleRate:1.2,
  dist:'fib', count:9000, stagger:0, golden:137.508, jitter:0, seed:1,
  tiltX:120, tiltZ:35, yaw:0,
  spin:5, friction:1.2, breathe:0.03, breatheRate:0.12, orbit:0, wobble:0, wobbleRate:0.08,
  pulseType:'none', pulse:0.35, pulseWaves:4, pulseRate:0.25,
  aspect:'1:1', radius:0.4, persp:0,
  lightAz:140, lightEl:42, ambient:0, wrap:0, gamma:1, spec:0, shin:30, rim:0, rimPow:3,
  shape:'circle', size:0.82, sizeCurve:0.8, cutoff:0.03, fore:1, mode:'size', exportPx:'2048',
  bg:'#000000', colorMode:'solid', lit:'#ffffff', shade:'#000000', palette:'rainbow', hueSat:0.9, hueLight:0.6,
  c1:'#ff3e8a', c2:'#ffb347', c3:'#3ddcff', c4:'#7a4dff', custStops:3,
  colorBy:'longitude', arms:21, repeats:1, offset:0, mirror:false, bands:0, drift:0, shadeMix:0.5, invert:false,
  pat:'none', patN:16, patOff:0.67, patR:0.69, patSq:2, patTurn:1, patTwist:0, patCover:0.6, patMix:1, patInv:false,
  sizeField:'none', fieldArms:3, fieldTwist:1.5, fieldWaves:3, fieldShape:'saw', fieldPhase:0, fieldCurve:1, fieldMin:0.2, fieldPole:0, fieldInv:false, pack:false, packFrom:'scatter', packGap:0, settle:0.6
};

const isCloud = s => s.form==='cloud', hasRipple = s => s.ripple!=='none', hasPat = s => s.pat!=='none', hasField = s => s.sizeField!=='none';
const SCHEMA = [
 {sec:'Form', open:true, items:[
  {k:'form', type:'select', label:'Form', opts:{sphere:'Sphere',egg:'Egg',cube:'Cube',tetra:'Tetrahedron',octa:'Octahedron',dodeca:'Dodecahedron',icosa:'Icosahedron',cylinder:'Cylinder',cone:'Cone',torus:'Torus (doughnut)',drop:'Water drop',cloud:'Cloud',disc:'Disc (flat)'}},
  {k:'formH', label:'Height', min:0.3, max:2.5, step:0.01, rr:[0.75,1.3], show:s=>s.form!=='disc', tip:'Stretches the form along its pole'},
  {k:'sharp', label:'Edge sharpness', min:2, max:60, step:0.5, rr:[6,30], show:s=>EDGED.has(s.form), tip:'Low values round the edges and corners off'},
  {k:'tube', label:'Tube thickness', min:0.1, max:0.95, step:0.01, rr:[0.25,0.6], show:s=>s.form==='torus'},
  {k:'point', label:'Tip pointiness', min:0.2, max:4, step:0.05, rr:[0.6,2], show:s=>s.form==='drop'},
  {k:'puffs', label:'Puffs', min:2, max:16, step:1, rr:[4,10], show:isCloud},
  {k:'flatBase', label:'Flat base', min:0, max:1, step:0.01, rr:[0.3,0.8], show:isCloud},
  {k:'formSeed', label:'Cloud seed', min:1, max:9999, step:1, show:isCloud},
  {k:'billow', label:'Billow', min:0, max:0.3, step:0.005, rr:[0,0.08], show:isCloud, tip:'The puffs swell and shrink'},
  {k:'billowRate', label:'Billows per second', min:0.02, max:1, step:0.01, rr:[0.05,0.3], show:s=>isCloud(s)&&s.billow>0},
  {k:'ripple', type:'select', label:'Surface waves', opts:{none:'None',rings:'Rings from the pole',ribs:'Ribs around the pole',choppy:'Choppy'}},
  {k:'rippleAmp', label:'Wave height', min:0, max:0.2, step:0.002, rr:[0.01,0.06], show:hasRipple},
  {k:'rippleWaves', label:'Waves', min:1, max:30, step:1, rr:[3,12], show:hasRipple},
  {k:'rippleRate', label:'Wave speed (Hz)', min:-2, max:2, step:0.01, rr:[-0.5,0.5], show:hasRipple},
  {k:'jiggle', label:'Jiggle', min:0, max:0.3, step:0.005, rr:[0,0], tip:'The whole form wobbles like a drop of water'},
  {k:'jiggleRate', label:'Jiggles per second', min:0.1, max:4, step:0.01, rr:[0.5,2], show:s=>s.jiggle>0},
 ]},
 {sec:'Structure', items:[
  {k:'dist', type:'select', label:'Distribution', opts:{rings:'Latitude rings',fib:'Fibonacci spiral',latlong:'Lat–long grid (globe)',cube:'Cube-sphere grid',random:'Random scatter'}},
  {k:'count', label:'Dot count (whole form)', min:20, max:40000, step:10, rr:[1500,16000], tip:'On a disc this counts the whole disc; with spacing following size it counts dots at full size'},
  {k:'stagger', label:'Ring stagger', min:0, max:1, step:0.01, show:s=>s.dist==='rings'||s.dist==='latlong', tip:'Offsets alternate rings by half a step'},
  {k:'golden', label:'Spiral angle °', min:100, max:180, step:0.001, show:s=>s.dist==='fib', rr:[137,138.2], tip:'137.508° is the golden angle'},
  {k:'jitter', label:'Jitter', min:0, max:1, step:0.01, rr:[0,0.3]},
  {k:'seed', label:'Seed', min:1, max:9999, step:1, show:s=>s.jitter>0||s.dist==='random'},
 ]},
 {sec:'Orientation', items:[
  {k:'tiltX', label:'Pole tilt X °', min:-180, max:180, step:0.5},
  {k:'tiltZ', label:'Pole tilt Z °', min:-180, max:180, step:0.5},
  {k:'yaw', label:'Yaw °', min:-180, max:180, step:0.5},
 ]},
 {sec:'Animation', items:[
  {k:'spin', label:'Spin °/s', min:-120, max:120, step:0.5, rr:[-15,15], tip:'Rotates the sphere about its own pole'},
  {k:'friction', label:'Drag momentum friction', min:0, max:6, step:0.05, norand:true, tip:'After a flick the sphere coasts and slows at this rate. 0 = coasts forever'},
  {k:'breathe', label:'Breathing depth', min:0, max:0.25, step:0.005, rr:[0,0.06], tip:'How much the radius swells and shrinks'},
  {k:'breatheRate', label:'Breaths per second', min:0.02, max:1, step:0.01, rr:[0.06,0.25], show:s=>s.breathe>0},
  {k:'orbit', label:'Light orbit °/s', min:-90, max:90, step:0.5, rr:[0,0], tip:'Sweeps the light around the sphere'},
  {k:'wobble', label:'Wobble °', min:0, max:40, step:0.5, rr:[0,8], tip:'The pole precesses in a slow circle'},
  {k:'wobbleRate', label:'Wobbles per second', min:0.01, max:1, step:0.01, rr:[0.03,0.2], show:s=>s.wobble>0},
  {k:'pulseType', type:'select', label:'Dot pulse', opts:{none:'None',latitude:'Wave from pole to pole',longitude:'Wave around the pole',radial:'Ripple from screen centre',twinkle:'Twinkle (random phase)'}},
  {k:'pulse', label:'Pulse depth', min:0, max:1, step:0.01, rr:[0.15,0.6], show:s=>s.pulseType!=='none'},
  {k:'pulseWaves', label:'Waves', min:1, max:30, step:1, rr:[1,10], show:s=>s.pulseType!=='none'&&s.pulseType!=='twinkle'},
  {k:'pulseRate', label:'Pulse speed (Hz)', min:-2, max:2, step:0.01, rr:[-0.6,0.6], show:s=>s.pulseType!=='none'},
 ]},
 {sec:'Framing', items:[
  {k:'aspect', type:'select', label:'Canvas shape', opts:{'1:1':'Square 1:1','4:5':'Portrait 4:5','9:16':'Story 9:16','3:2':'Landscape 3:2','16:9':'Wide 16:9','fill':'Fill the stage'}, norand:true},
  {k:'radius', label:'Radius', min:0.05, max:0.8, step:0.005, rr:[0.25,0.46]},
  {k:'persp', label:'Perspective', min:0, max:0.8, step:0.01, rr:[0,0.4]},
 ]},
 {sec:'Lighting', items:[
  {k:'lightAz', label:'Light direction °', min:0, max:360, step:1, tip:'0 = right, 90 = top'},
  {k:'lightEl', label:'Light elevation °', min:-90, max:90, step:1, rr:[-20,70], tip:'Positive = towards the viewer'},
  {k:'ambient', label:'Ambient', min:0, max:1, step:0.01, rr:[0,0.25]},
  {k:'wrap', label:'Terminator wrap', min:-0.5, max:1, step:0.01, rr:[-0.2,0.6], tip:'Pushes light past the shadow line'},
  {k:'gamma', label:'Gamma', min:0.2, max:3, step:0.01, rr:[0.5,2]},
  {k:'spec', label:'Specular', min:0, max:2, step:0.01, rr:[0,1]},
  {k:'shin', label:'Specular tightness', min:1, max:200, step:1, show:s=>s.spec>0},
  {k:'rim', label:'Rim light', min:0, max:1.5, step:0.01, rr:[0,0.6]},
  {k:'rimPow', label:'Rim falloff', min:0.5, max:8, step:0.1, show:s=>s.rim>0},
 ]},
 {sec:'Dots', items:[
  {k:'shape', type:'select', label:'Shape', opts:{circle:'Circle',ring:'Ring',square:'Square',diamond:'Diamond',line:'Dash (along latitude)',cross:'Cross'}},
  {k:'mode', type:'select', label:'Brightness drives', opts:{size:'Dot size',opacity:'Opacity',both:'Size and opacity'}},
  {k:'size', label:'Max size (× spacing)', min:0.05, max:2, step:0.01, rr:[0.5,1.1]},
  {k:'sizeCurve', label:'Size curve', min:0.2, max:3, step:0.01, rr:[0.5,1.6], tip:'Below 1 keeps mid-tones fat; above 1 thins them'},
  {k:'cutoff', label:'Cutoff', min:0, max:0.6, step:0.005, rr:[0,0.15], tip:'Dots darker than this are dropped'},
  {k:'fore', label:'Foreshortening', min:0, max:1, step:0.01, rr:[0.6,1], tip:'Squash dots near the edge as if printed on the surface'},
 ]},
 {sec:'Colour', open:true, items:[
  {k:'colorMode', type:'select', label:'Colouring', opts:{solid:'Single colour',shade:'Lit → shadow blend',palette:'Palette / rainbow'}},
  {k:'bg', type:'color', label:'Background'},
  {k:'lit', type:'color', label:'Dot colour (lit)', show:s=>s.colorMode!=='palette'},
  {k:'palette', type:'select', label:'Palette', show:s=>s.colorMode==='palette', opts:{rainbow:'Rainbow (HSL wheel)',prism:'Prism',sunset:'Sunset',ocean:'Ocean',viridis:'Viridis',magma:'Magma',neon:'Neon',pastel:'Pastel',fire:'Fire',ice:'Ice',candy:'Candy stripe',mono:'Grey ramp',custom:'Custom stops'}},
  {k:'strip', type:'strip', show:s=>s.colorMode==='palette'},
  {k:'hueSat', label:'Rainbow saturation', min:0, max:1, step:0.01, rr:[0.6,1], show:s=>s.colorMode==='palette'&&s.palette==='rainbow'},
  {k:'hueLight', label:'Rainbow lightness', min:0.1, max:0.9, step:0.01, rr:[0.45,0.75], show:s=>s.colorMode==='palette'&&s.palette==='rainbow'},
  {k:'custStops', label:'Custom stop count', min:2, max:4, step:1, show:s=>s.colorMode==='palette'&&s.palette==='custom'},
  {k:'c1', type:'color', label:'Stop 1', show:s=>s.colorMode==='palette'&&s.palette==='custom'},
  {k:'c2', type:'color', label:'Stop 2', show:s=>s.colorMode==='palette'&&s.palette==='custom'},
  {k:'c3', type:'color', label:'Stop 3', show:s=>s.colorMode==='palette'&&s.palette==='custom'&&s.custStops>2},
  {k:'c4', type:'color', label:'Stop 4', show:s=>s.colorMode==='palette'&&s.palette==='custom'&&s.custStops>3},
  {k:'colorBy', type:'select', label:'Colour follows', show:s=>s.colorMode==='palette', opts:{longitude:'Longitude (around the pole)',latitude:'Latitude (pole to pole)',arms:'Spiral arms (dot index mod N)',index:'Dot order',brightness:'Brightness',angle:'Screen angle',x:'Screen X',y:'Screen Y',radial:'Distance from centre',depth:'Depth',field:'Size field',random:'Random per dot'}},
  {k:'arms', label:'Arms (try 8, 13, 21, 34, 55)', min:2, max:144, step:1, show:s=>s.colorMode==='palette'&&s.colorBy==='arms', tip:'Fibonacci numbers give clean spirals on the Fibonacci distribution'},
  {k:'repeats', label:'Repeats', min:0.1, max:12, step:0.05, rr:[0.5,4], show:s=>s.colorMode==='palette', tip:'How many times the palette cycles'},
  {k:'offset', label:'Offset', min:0, max:1, step:0.005, show:s=>s.colorMode==='palette'},
  {k:'mirror', type:'check', label:'Mirror (no seam at the wrap)', show:s=>s.colorMode==='palette'},
  {k:'bands', label:'Bands (0 = smooth)', min:0, max:24, step:1, rr:[0,0], show:s=>s.colorMode==='palette'},
  {k:'drift', label:'Colour drift (cycles/s)', min:-1, max:1, step:0.01, rr:[0,0], show:s=>s.colorMode==='palette'},
  {k:'shade', type:'color', label:'Shadow colour', show:s=>s.colorMode==='shade'||(s.colorMode==='palette'&&s.shadeMix>0)},
  {k:'shadeMix', label:'Shade by light', min:0, max:1, step:0.01, rr:[0,0.9], show:s=>s.colorMode==='palette', tip:'Blends palette colours towards the shadow colour on the dark side'},
  {k:'invert', type:'check', label:'Invert light (shadows get big dots)'},
 ]},
 {sec:'Pattern', items:[
  {k:'pat', type:'select', label:'Surface pattern', opts:{none:'None',radialator:'Radialator ring'}, norand:true, tip:'Overlapping shapes on a ring, centred on the pole: dots are kept where an odd number of them overlap, as in Radialator'},
  {k:'patN', label:'Shapes', min:3, max:60, step:1, rr:[5,30], show:hasPat},
  {k:'patOff', label:'Ring offset', min:0, max:1.2, step:0.005, rr:[0.2,0.9], show:hasPat},
  {k:'patR', label:'Shape size', min:0.05, max:1.2, step:0.005, rr:[0.3,0.9], show:hasPat},
  {k:'patSq', label:'Squareness', min:0.5, max:8, step:0.05, rr:[1,4], show:hasPat},
  {k:'patTurn', label:'Turn with ring', min:0, max:4, step:0.01, rr:[0,2], show:hasPat},
  {k:'patTwist', label:'Twist', min:-6, max:6, step:0.05, rr:[0,0], show:hasPat},
  {k:'patCover', label:'Reach (pole to pole)', min:0.1, max:1, step:0.01, rr:[0.4,1], show:hasPat, tip:'How far from the pole the ring reaches; 1 wraps it right round to the other pole'},
  {k:'patMix', label:'Strength', min:0, max:1, step:0.01, rr:[0.7,1], show:hasPat, tip:'At 1 dots outside the pattern vanish; lower keeps them, smaller'},
  {k:'patInv', type:'check', label:'Invert pattern', show:hasPat},
 ]},
 {sec:'Size field', items:[
  {k:'sizeField', type:'select', label:'Dot size follows', opts:{none:'Nothing (even sizes)',arms:'Arms round the pole',rings:'Rings out from the pole',radial:'Distance from the pole',both:'Arms and rings'}, tip:'A pattern fixed to the surface that grows and shrinks the dots, on top of the lighting'},
  {k:'fieldArms', label:'Arms', min:1, max:12, step:1, rr:[2,6], show:s=>s.sizeField==='arms'||s.sizeField==='both'},
  {k:'fieldTwist', label:'Twist', min:-8, max:8, step:0.05, rr:[-3,3], show:s=>s.sizeField==='arms'||s.sizeField==='both', tip:'Bends the arms into a spiral'},
  {k:'fieldWaves', label:'Rings', min:0.5, max:12, step:0.05, rr:[1,5], show:s=>s.sizeField==='rings'||s.sizeField==='both'},
  {k:'fieldShape', type:'select', label:'Wave shape', opts:{saw:'Sawtooth (commas)',ramp:'Reverse sawtooth',tri:'Triangle',sine:'Smooth'}, show:hasField},
  {k:'fieldPhase', label:'Phase', min:0, max:1, step:0.005, show:hasField},
  {k:'fieldCurve', label:'Size curve', min:0.3, max:3, step:0.01, rr:[0.5,1.6], show:hasField, tip:'Below 1 keeps more dots fat; above 1 keeps more of them small'},
  {k:'fieldMin', label:'Smallest dot', min:0.05, max:1, step:0.01, rr:[0.12,0.5], show:hasField, tip:'As a share of the largest'},
  {k:'fieldPole', label:'Grow towards the pole', min:0, max:1, step:0.01, rr:[0,0.6], show:hasField, tip:'Fattens the dots towards the pole (the middle of a disc), leaving the small ones out at the edge'},
  {k:'fieldInv', type:'check', label:'Invert', show:hasField},
  {k:'pack', type:'check', label:'Spacing follows size', show:hasField, tip:'Small dots crowd together and big ones spread out, so every dot keeps the same gap to its neighbours'},
  {k:'packFrom', type:'select', label:'Packing starts', opts:{scatter:'Anywhere (scattered)',rim:'At the rim, in rows',pole:'At the pole, in rows'}, show:s=>hasField(s)&&s.pack, tip:'Packing from an edge lays the dots down in rows that follow it'},
  {k:'packGap', label:'Extra gap', min:0, max:1, step:0.01, rr:[0,0.3], show:s=>hasField(s)&&s.pack, tip:'Spreads the dots apart, as a share of their spacing; the dot size stays the same'},
  {k:'settle', label:'Settling', min:0, max:1, step:0.01, rr:[0.3,1], show:s=>hasField(s)&&s.pack, tip:'How long the packed dots jostle into rows'},
 ]},
 {sec:'Download', items:[
  {k:'exportPx', type:'select', label:'PNG long edge', opts:{'1024':'1024 px','2048':'2048 px','4096':'4096 px'}, norand:true},
 ]},
];

const PRESETS = {
  'Default': {},
  'Triskelion': {form:'disc', count:48, sizeField:'arms', fieldArms:3, fieldTwist:0.5, fieldPhase:0.82, fieldMin:0.14, fieldCurve:1.3, fieldPole:0.2, pack:true, packFrom:'rim', packGap:0.1, settle:0.3,
    tiltX:90, tiltZ:0, yaw:0, spin:3, breathe:0, ambient:1, size:0.88, radius:0.44, bg:'#e2c45a', lit:'#151b78', colorMode:'solid'},
  'Pinwheel': {sizeField:'arms', fieldArms:5, fieldTwist:2, fieldMin:0.25, pack:true, packFrom:'pole', count:3000, settle:0.4, tiltX:60, tiltZ:20, spin:6},
  'Ripple disc': {form:'disc', count:400, sizeField:'rings', fieldWaves:4, fieldShape:'sine', fieldMin:0.15, pack:true, packFrom:'scatter', settle:0.8, tiltX:70, tiltZ:-15, spin:8, ambient:0.35, lightEl:60,
    colorMode:'palette', palette:'ocean', colorBy:'field', bg:'#06110d'},
  'Rings': {dist:'rings'},
  'Rainbow': {colorMode:'palette', palette:'rainbow', colorBy:'longitude', shadeMix:0.55, shade:'#000000', radius:0.4, tiltX:105, tiltZ:20, spin:8},
  'Spiral arms': {colorMode:'palette', palette:'prism', colorBy:'arms', arms:21, mirror:true, count:12000, size:0.9, ambient:0.15, shadeMix:0.6, radius:0.42, tiltX:80, tiltZ:10},
  'Sunset bands': {colorMode:'palette', palette:'sunset', colorBy:'latitude', bands:9, repeats:1, mirror:true, shadeMix:0.7, shade:'#12051f', bg:'#0c0414', radius:0.4, tiltX:35, tiltZ:-15, wrap:0.2},
  'Neon drift': {colorMode:'palette', palette:'neon', colorBy:'angle', repeats:2, mirror:true, drift:0.12, shape:'ring', size:1, ambient:0.25, shadeMix:0.3, shade:'#05010a', bg:'#05010a', radius:0.4},
  'Heartbeat': {colorMode:'palette', palette:'fire', colorBy:'brightness', shadeMix:0.4, shade:'#000000', pulseType:'radial', pulse:0.6, pulseWaves:3, pulseRate:0.5, breathe:0.05, breatheRate:0.9, spin:0, radius:0.4, tiltX:90, tiltZ:0},
  'Tide': {colorMode:'palette', palette:'ocean', colorBy:'latitude', mirror:true, shadeMix:0.6, shade:'#000814', bg:'#000814', pulseType:'latitude', pulse:0.5, pulseWaves:6, pulseRate:0.3, wobble:12, wobbleRate:0.05, radius:0.4, tiltX:70, tiltZ:15},
  'Confetti': {colorMode:'palette', palette:'pastel', colorBy:'random', jitter:0.4, count:7000, size:1, sizeCurve:0.6, ambient:0.3, shadeMix:0, bg:'#fbf8f2', radius:0.4},
  'Disco': {dist:'latlong', count:5000, shape:'square', spec:1.3, shin:60, ambient:0.06, size:0.92, sizeCurve:0.45, lightAz:120, lightEl:40, tiltX:18, tiltZ:-12, yaw:20, bg:'#0a0b10', lit:'#eef1f8', colorMode:'shade', shade:'#33405c', cutoff:0.02, fore:1, radius:0.4},
  'Newsprint': {dist:'fib', count:11000, invert:true, bg:'#f1ece1', lit:'#17130e', ambient:0.04, cutoff:0.05, gamma:0.9, lightAz:140, lightEl:35, radius:0.4, tiltX:60, tiltZ:-20},
  'Crescent': {dist:'fib', count:16000, shade:'#465068', lit:'#f3efe4', bg:'#04050a', colorMode:'shade', wrap:0.15, lightAz:200, lightEl:-5, size:0.85, cutoff:0.02, radius:0.42, tiltX:90, tiltZ:0},
  'Op art sphere': {pat:'radialator', patN:12, patOff:0.6, patR:0.62, patCover:0.85, count:16000, size:0.95, sizeCurve:0.5, ambient:0.15, tiltX:70, tiltZ:15, spin:4, bg:'#f4f1ea', lit:'#141414'},
  'Hatching': {dist:'rings', count:5200, shape:'line', size:1.25, sizeCurve:0.8, bg:'#121211', lit:'#e9e3d4', stagger:0.5, tiltX:70, tiltZ:20, radius:0.4},
  'Rim': {lightEl:-35, lightAz:90, rim:0.9, rimPow:2.4, ambient:0, spin:12, orbit:20, lit:'#a7dcff', bg:'#000000', radius:0.4, cutoff:0.03},
  'Dice': {form:'cube', sharp:14, dist:'cube', count:6000, shape:'square', size:0.9, colorMode:'shade', lit:'#f4f1ea', shade:'#3a3d4a', bg:'#0b0c10', ambient:0.2, wrap:0.3, lightAz:150, lightEl:50, spec:0.5, shin:40, tiltX:30, tiltZ:35, yaw:20, spin:6, radius:0.4},
  'Gem': {form:'icosa', sharp:40, count:14000, colorMode:'palette', palette:'ocean', colorBy:'brightness', shadeMix:0.5, shade:'#000814', bg:'#000814', spec:1.4, shin:70, ambient:0.18, wrap:0.35, lightEl:50, tiltX:20, tiltZ:10, spin:10, radius:0.4},
  'Doughnut': {form:'torus', tube:0.42, count:14000, colorMode:'palette', palette:'pastel', colorBy:'random', shadeMix:0.65, shade:'#1a0f0a', bg:'#1a0f0a', ambient:0.12, wrap:0.2, size:0.95, tiltX:58, tiltZ:-12, spin:14, radius:0.4},
  'Water drop': {form:'drop', point:1, ripple:'rings', rippleAmp:0.022, rippleWaves:7, rippleRate:0.45, jiggle:0.035, jiggleRate:1.3, count:14000, colorMode:'shade', lit:'#c8ecff', shade:'#0d3a66', bg:'#020812', spec:0.9, shin:45, rim:0.45, rimPow:2.5, wrap:0.15, ambient:0.05, lightAz:120, lightEl:40, tiltX:14, tiltZ:0, yaw:0, spin:4, radius:0.4},
  'Cloud': {form:'cloud', puffs:7, flatBase:0.6, formSeed:3, billow:0.035, billowRate:0.1, count:16000, colorMode:'shade', lit:'#ffffff', shade:'#5f6f8c', bg:'#5d93cf', ambient:0.12, wrap:0.3, gamma:0.8, size:0.95, sizeCurve:0.6, cutoff:0, lightAz:75, lightEl:35, tiltX:10, tiltZ:0, yaw:0, spin:3, radius:0.42},
  'Jelly': {ripple:'choppy', rippleAmp:0.045, rippleWaves:3, rippleRate:0.35, jiggle:0.07, jiggleRate:1.6, colorMode:'palette', palette:'neon', colorBy:'latitude', mirror:true, shadeMix:0.6, shade:'#05010a', bg:'#05010a', spec:0.8, shin:30, tiltX:70, tiltZ:15, spin:6, radius:0.38},
  'Pumpkin': {formH:0.78, ripple:'ribs', rippleAmp:0.07, rippleWaves:10, rippleRate:0, colorMode:'shade', lit:'#ffa03a', shade:'#4a1500', bg:'#120700', ambient:0.06, spec:0.4, shin:20, wrap:0.1, tiltX:22, tiltZ:-8, spin:8, radius:0.42},
  'Tiles': {dist:'cube', count:7000, shape:'diamond', colorMode:'shade', shade:'#b23a2a', lit:'#f7d77a', bg:'#130b09', size:0.95, tiltX:30, tiltZ:40, yaw:25, radius:0.4, ambient:0.05},
};
const PALETTES = [
  ['#000000','#ffffff','solid','#5a5a5a'],['#f1ece1','#17130e','solid','#5a5a5a'],['#04050a','#f3efe4','shade','#465068'],
  ['#0a0b10','#eef1f8','shade','#33405c'],['#130b09','#f7d77a','shade','#b23a2a'],['#000000','#a7dcff','solid','#5a5a5a'],
  ['#0d1a14','#d9f2c4','shade','#2f6b56'],['#1b1020','#ffb4c6','shade','#5e2a6e'],['#e8e2f4','#1d1a5c','solid','#5a5a5a'],['#101010','#ff6a3d','shade','#3b1a10']
];
const STOPS = {
  prism:['#ff2a2a','#ff9a1f','#ffe94a','#3ddc5a','#2fb7ff','#5b4bff','#c23bff'],
  sunset:['#2b1055','#7d2ae8','#ff3e8a','#ff9a3c','#ffe66d'],
  ocean:['#001d3d','#0077b6','#00b4d8','#90e0ef','#e0fbfc'],
  viridis:['#440154','#3b528b','#21918c','#5ec962','#fde725'],
  magma:['#000004','#51127c','#b73779','#fc8961','#fcfdbf'],
  neon:['#ff00a8','#7a00ff','#00e5ff','#00ff85','#fff000'],
  pastel:['#ffadad','#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#a0c4ff','#bdb2ff'],
  fire:['#1a0000','#8b0000','#ff4500','#ffa500','#fff3b0'],
  ice:['#0b1d3a','#3a6ea5','#9ad1f5','#ffffff'],
  candy:['#ff4f7b','#ff4f7b','#ffffff','#ffffff'],
  mono:['#202020','#ffffff'],
};
const BGS_DARK=['#000000','#05010a','#0b0d12','#100c08','#0c0414','#06110d'], BGS_LIGHT=['#fbf8f2','#f1ece1','#eef2f6'];
function hsl2rgb(h,s,l){ const a=s*Math.min(l,1-l), f=n=>{const k=(n+h*12)%12; return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)));}; return [f(0),f(8),f(4)]; }
function buildLUT(S){
  const L=new Array(256);
  if (S.palette==='rainbow'){ for(let i=0;i<256;i++) L[i]=hsl2rgb(i/256, S.hueSat, S.hueLight); return L; }
  const st=(S.palette==='custom' ? [S.c1,S.c2,S.c3,S.c4].slice(0,S.custStops|0) : STOPS[S.palette]||STOPS.prism).map(hex2rgb);
  for(let i=0;i<256;i++){ const t=i/255*(st.length-1), j=Math.min(st.length-2,Math.floor(t)), f=t-j;
    L[i]=st[j].map((v,c)=>v+(st[j+1][c]-v)*f); }
  return L;
}

let S = Object.assign({}, DEF);
try { const saved = JSON.parse(localStorage.getItem('halftone-sphere-2') || 'null'); if (saved) S = Object.assign({}, DEF, saved); } catch(e) {}

/* ---------- point generation ---------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const PCACHE = new Map();
const FIELD_KEYS = ['sizeField','fieldArms','fieldTwist','fieldWaves','fieldShape','fieldPhase','fieldCurve','fieldMin','fieldPole','fieldInv','pack','packFrom','packGap','settle'];
// The size field: 0..1 at chart radius rho (0 at the pole, 1 at the far pole or the rim of a disc) and longitude th
function fieldFn(S){
  if (S.sizeField==='none') return null;
  const TAU=2*Math.PI, f=S.sizeField, A=Math.max(1,Math.round(S.fieldArms)), sh=S.fieldShape, fr=x=>x-Math.floor(x);
  const wave = u => sh==='ramp' ? 1-u : sh==='tri' ? 1-Math.abs(2*u-1) : sh==='sine' ? 0.5-0.5*Math.cos(TAU*u) : u;
  return (rho, th) => {
    let v;
    if (f==='radial') v = wave(Math.min(0.9999, fr(rho+S.fieldPhase)));
    else { const a = wave(fr(A*th/TAU + S.fieldTwist*rho + S.fieldPhase)), r = wave(fr(S.fieldWaves*rho + S.fieldPhase));
      v = f==='arms' ? a : f==='rings' ? r : a*r; }
    if (S.fieldInv) v = 1-v;
    if (S.fieldPole>0) v = 1-(1-v)*Math.pow(Math.min(1,rho), 8*S.fieldPole);
    return Math.pow(Math.max(0,v), S.fieldCurve);
  };
}
// Pack dots so neighbours sit at the mean of their spacings, spacing = d·size: random sequential adsorption at about
// hexagonal density (or, laid down in order from an edge, in rows), then a few rounds of pairwise pushing apart.
// Works on the unit sphere, or on the unit disc (y = 0). A hashed grid of linked lists keeps it near linear.
function packPoints(N, d, disc, fmin, sizeAt, rng, settle, from, gap){
  const ordered = from!=='scatter', Nc = Math.min(ordered?300000:200000, Math.ceil((ordered?10:4)*N/(fmin*fmin)));
  const g1 = 1+gap, h = d*g1, K = ordered ? 0.96 : 0.78, sz = (x,y,z) => g1*sizeAt(x,y,z);
  const C=new Float64Array(Nc*3);
  for (let c=0;c<Nc;c++){
    if (disc){ const r=Math.sqrt(rng()), t=2*Math.PI*rng(); C[c*3]=r*Math.cos(t); C[c*3+1]=0; C[c*3+2]=r*Math.sin(t); }
    else { const y=2*rng()-1, r=Math.sqrt(1-y*y), t=2*Math.PI*rng(); C[c*3]=Math.cos(t)*r; C[c*3+1]=y; C[c*3+2]=Math.sin(t)*r; }
  }
  // ordered packing lays dots down from the rim (or the far pole) inwards, or out from the pole, so they form rows:
  // candidates go into fine buckets by where their dot's edge reaches
  let order;
  if (ordered){
    const B=16384, cnt=new Uint32Array(B+1), bk=new Uint16Array(Nc), out=from==='rim';
    for (let c=0;c<Nc;c++){ const x=C[c*3],y=C[c*3+1],z=C[c*3+2], r = disc ? Math.hypot(x,z) : Math.acos(y<-1?-1:y>1?1:y)/Math.PI, e = disc ? 0.5*d*sizeAt(x,y,z) : 0;
      let k = out ? 1-(r+e)/(1+d) : (r-e+d)/(1+d); k=Math.max(0,Math.min(B-1,Math.floor(k*B))); bk[c]=k; cnt[k+1]++; }
    for (let k=0;k<B;k++) cnt[k+1]+=cnt[k];
    order=new Uint32Array(Nc); for (let c=0;c<Nc;c++) order[cnt[bk[c]]++]=c;
  } else { order=new Uint32Array(Nc); for (let c=0;c<Nc;c++) order[c]=c; }
  let cap=Math.max(64, N*4), px=new Float64Array(cap), py=new Float64Array(cap), pz=new Float64Array(cap), pd=new Float64Array(cap), nxt=new Int32Array(cap), n=0;
  const TS=1<<Math.min(22, Math.max(10, Math.ceil(Math.log2(cap*2)))), head=new Int32Array(TS).fill(-1), M=TS-1;
  const hsh=(i,j,k)=>(Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791))&M;
  const J = disc ? 0 : 1;
  const grow=()=>{ cap*=2; const g=a=>{ const b=new a.constructor(cap); b.set(a); return b; }; px=g(px); py=g(py); pz=g(pz); pd=g(pd); nxt=g(nxt); };
  for (let o=0;o<Nc;o++){
    const c=order[o], x=C[c*3], y=C[c*3+1], z=C[c*3+2], di=d*sz(x,y,z);
    if (disc && Math.hypot(x,z) > 1-di*0.5/g1) continue;
    const ci=Math.floor(x/h), cj=Math.floor(y/h), ck=Math.floor(z/h); let hit=false;
    for (let i=ci-1;i<=ci+1&&!hit;i++) for (let j=cj-J;j<=cj+J&&!hit;j++) for (let k=ck-1;k<=ck+1&&!hit;k++)
      for (let q=head[hsh(i,j,k)]; q>=0; q=nxt[q]){ const dx=px[q]-x, dy=py[q]-y, dz=pz[q]-z, t=K*0.5*(pd[q]+di); if (dx*dx+dy*dy+dz*dz<t*t){ hit=true; break; } }
    if (hit) continue;
    if (n===cap){ grow(); }
    px[n]=x; py[n]=y; pz[n]=z; pd[n]=di; const hb=hsh(ci,cj,ck); nxt[n]=head[hb]; head[hb]=n; n++;
  }
  const mx=new Float64Array(n), my=new Float64Array(n), mz=new Float64Array(n), iters=Math.min(Math.round(settle*40), Math.ceil(120000/Math.max(1,n)));  // big packs settle less, to keep them quick
  for (let it=0; it<iters; it++){
    head.fill(-1);
    for (let q=0;q<n;q++){ const hb=hsh(Math.floor(px[q]/h),Math.floor(py[q]/h),Math.floor(pz[q]/h)); nxt[q]=head[hb]; head[hb]=q; }
    mx.fill(0); my.fill(0); mz.fill(0);
    for (let q=0;q<n;q++){
      const x=px[q], y=py[q], z=pz[q], ci=Math.floor(x/h), cj=Math.floor(y/h), ck=Math.floor(z/h);
      for (let i=ci-1;i<=ci+1;i++) for (let j=cj-J;j<=cj+J;j++) for (let k=ck-1;k<=ck+1;k++)
        for (let p=head[hsh(i,j,k)]; p>=0; p=nxt[p]){ if (p<=q) continue;
          const dx=x-px[p], dy=y-py[p], dz=z-pz[p], l2=dx*dx+dy*dy+dz*dz, t=0.5*(pd[q]+pd[p]);
          if (l2>=t*t || l2<1e-18 || Math.floor(px[p]/h)!==i || Math.floor(py[p]/h)!==j || Math.floor(pz[p]/h)!==k) continue;
          const l=Math.sqrt(l2), f=0.5*(t-l)/l; mx[q]+=dx*f; my[q]+=dy*f; mz[q]+=dz*f; mx[p]-=dx*f; my[p]-=dy*f; mz[p]-=dz*f; }
    }
    for (let q=0;q<n;q++){
      let x=px[q]+mx[q], y=py[q]+my[q], z=pz[q]+mz[q];
      if (disc){ y=0; const di=d*sizeAt(x,0,z), r=Math.sqrt(x*x+z*z), lim=Math.max(0,1-di*0.5); if (r>lim){ x*=lim/r; z*=lim/r; } }
      else { const l=Math.sqrt(x*x+y*y+z*z); x/=l; y/=l; z/=l; }
      px[q]=x; py[q]=y; pz[q]=z; pd[q]=d*sz(x,y,z);
    }
  }
  return [px.subarray(0,n),py.subarray(0,n),pz.subarray(0,n)];
}
function genPoints(S){
  const disc = S.form==='disc', FF = fieldFn(S), pack = !!(FF && S.pack);
  const key = [S.dist,S.count,S.stagger,S.golden,S.jitter,S.seed,disc].concat(FF ? FIELD_KEYS.map(k=>S[k]) : []).join('|');
  if (PCACHE.has(key)){ const c=PCACHE.get(key); PCACHE.delete(key); PCACHE.set(key,c); return c; }
  const N = Math.max(10, S.count|0), rng = mulberry32(S.seed|0);
  const X=[],Y=[],Z=[],W=[];
  let d = disc ? Math.sqrt(Math.PI/N) : Math.sqrt(4*Math.PI/N);
  const push=(x,y,z,w=1)=>{X.push(x);Y.push(y);Z.push(z);W.push(w)};
  // chart position for the size field: rho from the pole (disc radius, or polar angle / π on the sphere), and longitude
  const fmin = FF ? Math.min(1,Math.max(0.02,S.fieldMin)) : 1;
  const chart = (x,y,z) => [disc ? Math.hypot(x,z) : Math.acos(y<-1?-1:y>1?1:y)/Math.PI, Math.atan2(z,x)];
  const sizeAt = (x,y,z) => { const [r,t]=chart(x,y,z); return fmin+(1-fmin)*FF(r,t); };
  if (pack){
    const [px,py,pz] = packPoints(N, d, disc, fmin, sizeAt, rng, S.settle, S.packFrom, S.packGap);
    for (let i=0;i<px.length;i++) push(px[i],py[i],pz[i]);
  } else if (disc){
    // the same distributions laid out flat in the unit disc
    const ga=S.golden*Math.PI/180, pd=(r,t,w=1)=>push(r*Math.cos(t),0,r*Math.sin(t),w);
    if (S.dist==='fib') for (let i=0;i<N;i++) pd(Math.sqrt((i+.5)/N), i*ga);
    else if (S.dist==='rings' || S.dist==='latlong'){
      const M=Math.max(1,Math.round(1/d)); d=1/M;
      const nl=Math.max(3,Math.round(2*Math.PI*M));
      for (let k=0;k<M;k++){ const r=(k+.5)/M, n=S.dist==='rings'?Math.max(1,Math.round(2*Math.PI*r*M)):nl, off=(k%2)*0.5*S.stagger*(2*Math.PI/n);
        const w=S.dist==='latlong'?Math.max(0.04,Math.min(1,2*Math.PI*r*M/n)):1; for (let j=0;j<n;j++) pd(r,j*2*Math.PI/n+off,w); }
    } else if (S.dist==='cube'){ const n=Math.ceil(1/d); for (let i=-n;i<=n;i++) for (let j=-n;j<=n;j++){ const x=(i+.5*S.stagger*(j&1))*d, z=j*d; if (x*x+z*z<1) push(x,0,z); } }
    else for (let i=0;i<N;i++) pd(Math.sqrt(rng()), 2*Math.PI*rng());
    if (S.jitter>0) for (let i=0;i<X.length;i++){ let x=X[i]+(rng()-.5)*S.jitter*d, z=Z[i]+(rng()-.5)*S.jitter*d; const r=Math.hypot(x,z); if (r>0.999){ x*=0.999/r; z*=0.999/r; } X[i]=x; Z[i]=z; }
  } else if (S.dist==='fib'){
    const ga = S.golden*Math.PI/180;
    for (let i=0;i<N;i++){const y=1-2*(i+.5)/N, r=Math.sqrt(1-y*y), t=i*ga; push(Math.cos(t)*r,y,Math.sin(t)*r);}
  } else if (S.dist==='rings' || S.dist==='latlong'){
    const M = Math.max(2, Math.round(Math.PI/d)); d = Math.PI/M;
    for (let k=0;k<M;k++){
      const ph=(k+.5)*Math.PI/M, sp=Math.sin(ph), y=Math.cos(ph);
      const n = S.dist==='rings' ? Math.max(1, Math.round(2*M*sp)) : 2*M;
      const off = (k%2) * 0.5 * S.stagger * (2*Math.PI/n);
      const w = S.dist==='latlong' ? Math.max(0.04, Math.min(1, sp)) : 1;
      for (let j=0;j<n;j++){const t=j*2*Math.PI/n+off; push(Math.cos(t)*sp,y,Math.sin(t)*sp,w);}
    }
  } else if (S.dist==='cube'){
    const n = Math.max(2, Math.round(Math.sqrt(N/6))); d = (Math.PI/2)/n;
    for (let f=0;f<6;f++) for (let i=0;i<n;i++) for (let j=0;j<n;j++){
      const a=Math.tan(Math.PI/4*(2*(i+.5)/n-1)), b=Math.tan(Math.PI/4*(2*(j+.5)/n-1));
      let v; switch(f){case 0:v=[1,a,b];break;case 1:v=[-1,a,-b];break;case 2:v=[a,1,b];break;case 3:v=[a,-1,-b];break;case 4:v=[a,b,1];break;default:v=[-a,b,-1];}
      const l=Math.hypot(v[0],v[1],v[2]); push(v[0]/l,v[1]/l,v[2]/l);
    }
  } else {
    for (let i=0;i<N;i++){const y=2*rng()-1, r=Math.sqrt(1-y*y), t=2*Math.PI*rng(); push(Math.cos(t)*r,y,Math.sin(t)*r);}
  }
  const n = X.length, P = {n, d, x:new Float32Array(n), y:new Float32Array(n), z:new Float32Array(n), w:new Float32Array(W),
    tx:new Float32Array(n), ty:new Float32Array(n), tz:new Float32Array(n), fv: FF ? new Float32Array(n) : null};
  for (let i=0;i<n;i++){
    let x=X[i],y=Y[i],z=Z[i];
    if (FF){ const [r,t]=chart(x,y,z), v=FF(r,t); P.fv[i]=v; P.w[i]*=fmin+(1-fmin)*v; }
    // a disc point is carried back onto the sphere, so the disc form (radius = polar angle / π) lands it where it was laid out
    if (disc){ const r=Math.min(0.9995,Math.hypot(x,z)), t=Math.atan2(z,x), ph=Math.PI*r, sp=Math.sin(ph); x=sp*Math.cos(t); y=Math.cos(ph); z=sp*Math.sin(t); }
    let tl=Math.hypot(z,x), tx, ty=0, tz; if (tl<1e-6){tx=1;tz=0;} else {tx=z/tl; tz=-x/tl;}
    if (S.jitter>0 && !disc){
      const bx=y*tz-z*ty, by=z*tx-x*tz, bz=x*ty-y*tx;
      const a=(rng()-.5)*S.jitter*d, b=(rng()-.5)*S.jitter*d;
      x+=tx*a+bx*b; y+=ty*a+by*b; z+=tz*a+bz*b; const l=Math.hypot(x,y,z); x/=l;y/=l;z/=l;
      tl=Math.hypot(z,x); if (tl<1e-6){tx=1;tz=0;} else {tx=z/tl; tz=-x/tl;}
    }
    P.x[i]=x;P.y[i]=y;P.z[i]=z;P.tx[i]=tx;P.ty[i]=ty;P.tz[i]=tz;
  }
  P.key = key; PCACHE.set(key,P); if (PCACHE.size>24) PCACHE.delete(PCACHE.keys().next().value);
  return P;
}

/* ---------- maths ---------- */
const rad = a => a*Math.PI/180;
const mul = (A,B) => { const C=new Array(9); for(let r=0;r<3;r++)for(let c=0;c<3;c++)C[r*3+c]=A[r*3]*B[c]+A[r*3+1]*B[3+c]+A[r*3+2]*B[6+c]; return C; };
const Rx=a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,c,-s,0,s,c]};
const Ry=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,s,0,1,0,-s,0,c]};
const Rz=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,-s,0,s,c,0,0,0,1]};
const hex2rgb = h => { h=h.replace('#',''); if(h.length===3)h=h.split('').map(c=>c+c).join(''); const n=parseInt(h,16); return [n>>16&255,n>>8&255,n&255]; };
const mixHex = (a,b,t) => { const A=hex2rgb(a),B=hex2rgb(b); return 'rgb('+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')+')'; };

/* ---------- forms: each point on the unit sphere is carried out onto another surface ---------- */
// A form maps a unit direction u to a surface point p and a "core" point inside it; ripples push p away from the core.
// Normals and the local area stretch (which sets dot size) come from finite differences, so any form gets correct lighting.
const PHI = (1+Math.sqrt(5))/2;
const unit = a => { const l=Math.hypot(a[0],a[1],a[2]); return a.map(v=>v/l); };
const cyc = v => [v,[v[1],v[2],v[0]],[v[2],v[0],v[1]]];
const flips = v => { let o=[[]]; v.forEach(c=>{ o=o.flatMap(a=>c?[a.concat(c),a.concat(-c)]:[a.concat(0)]); }); return o; };
// Polyhedra as face normals and inradius; the radius along u is the p-norm of the face distances, so low p rounds the edges
const FACES = {
  tetra:{d:0.36, n:[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(unit)},
  cube:{d:0.6, n:flips([1,0,0]).concat(flips([0,1,0]),flips([0,0,1]))},
  octa:{d:0.6, n:flips([1,1,1]).map(unit)},
  dodeca:{d:0.8, n:cyc([0,1,PHI]).flatMap(flips).map(unit)},
  icosa:{d:0.8, n:flips([1,1,1]).concat(cyc([0,1/PHI,PHI]).flatMap(flips)).map(unit)},
};
const EDGED = new Set(Object.keys(FACES).concat(['cylinder','cone']));
// Surfaces of revolution as profiles from the top (s=0) to the bottom (s=1): [radius, height]
const PROFILES = {
  egg: () => s => { const t=Math.PI*s; return [0.74*Math.sin(t)*(1-0.17*Math.cos(t)), 0.97*Math.cos(t)]; },
  drop: st => { const m=st.point, raw=t=>Math.sin(t)*Math.pow(Math.sin(t/2),m); let w=0; for (let k=1;k<400;k++) w=Math.max(w,raw(Math.PI*k/400));
    return s => { const t=Math.PI*s; return [0.68*raw(t)/w, Math.cos(t)]; }; },
  // the seam where the sphere's poles land is the inner equator, the least visible part
  torus: st => { const R=1/(1+st.tube), r=st.tube*R; return s => { const a=Math.PI*(1-2*s); return [R+r*Math.cos(a), r*Math.sin(a)]; }; },
};
// Reparametrise a profile by area, so evenly spread dots on the sphere stay evenly spread on the surface.
// Returns [radius, height, normal radius, normal height]; the normal stays defined at the poles, where waves push along it.
function revTable(prof){
  const K=1024, A=new Float64Array(K+1); let [r0,y0]=prof(0);
  for (let k=1;k<=K;k++){ const [r,y]=prof(k/K); A[k]=A[k-1]+(r+r0)/2*Math.hypot(r-r0,y-y0); r0=r; y0=y; }
  for (let k=1;k<=K;k++) A[k]/=A[K];
  return c => { let lo=0, hi=K; while (hi-lo>1){ const mid=(lo+hi)>>1; if (A[mid]<=c) lo=mid; else hi=mid; }
    const u=(lo+(c-A[lo])/((A[hi]-A[lo])||1))/K, v=prof(u), a=prof(Math.max(0,u-1e-4)), b=prof(Math.min(1,u+1e-4));
    const dr=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dr,dy)||1; return [v[0], v[1], -dy/l, dr/l]; };
}
// A cloud is a smooth union of seeded puffs with its underside sliced flat. Rays start from a flat spine through the
// middle rather than from one centre, so the puffs at the ends are reached square on instead of at a graze.
function cloudFn(s){
  const rng=mulberry32((s.formSeed|0)*9301+49297), n=Math.max(1,s.puffs|0), B=[];
  for (let i=0;i<5;i++){ const f=i/4*2-1; B.push([f*0.55, -0.05, (rng()-.5)*0.1, 0.25-0.06*Math.abs(f), rng()*6.283]); }
  for (let i=0;i<n;i++){ const f = n>1 ? i/(n-1)*2-1 : 0;
    B.push([f*0.52+(rng()-.5)*0.1, 0.1+0.26*(1-f*f)*(0.6+rng()*0.6), (rng()-.5)*0.3, 0.19+0.15*(1-Math.abs(f))+rng()*0.07, rng()*6.283]); }
  for (let i=0;i<Math.ceil(n/3);i++) B.push([(rng()-.5)*0.5, 0.34+rng()*0.14, (rng()-.5)*0.24, 0.12+rng()*0.08, rng()*6.283]);
  const m=Math.max(...B.map(b=>Math.hypot(b[0],b[1],b[2])+b[3])), ax=0.5/m, az=0.08/m, hb=(0.3/m)*(1-0.75*s.flatBase);
  B.forEach(b=>{ for (let j=0;j<4;j++) b[j]/=m; });
  // centre the cloud vertically between its flat base and its highest puff
  const dy=-(Math.max(...B.map(b=>b[1]+b[3])) + (-0.05/m-hb))/2, y0=-0.05/m+dy; B.forEach(b=>{ b[1]+=dy; });
  const bil=s.billow, w=2*Math.PI*s.billowRate, q=18;
  return (x,y,z,o,t) => {
    const ox=ax*x, oy=y0, oz=az*z;
    let U=0;
    for (const b of B){ const r=b[3]*(1+bil*Math.sin(w*t+b[4])), cx=b[0]-ox, cy=b[1]-oy, cz=b[2]-oz, bb=x*cx+y*cy+z*cz, disc=bb*bb-(cx*cx+cy*cy+cz*cz)+r*r;
      if (disc>0){ const far=bb+Math.sqrt(disc); if (far>0) U+=Math.pow(far,q); } }
    U=Math.pow(U,1/q);
    if (y<0) U=Math.pow(Math.pow(U,-10)+Math.pow(-y/hb,10),-0.1);
    o[0]=ox+x*U; o[1]=oy+y*U; o[2]=oz+z*U; o[3]=ox; o[4]=oy; o[5]=oz;
  };
}
const RIPPLE_DIRS = [[0.6,0.7,0.39],[-0.8,0.1,0.59],[0.15,-0.9,0.41],[-0.3,-0.2,-0.93]].map(unit);
function makeForm(s){
  const f=s.form, p=s.sharp, TAU=Math.PI*2;
  const radial = fn => (x,y,z,o,t) => { const r=fn(x,y,z,t); o[0]=x*r; o[1]=y*r; o[2]=z*r; o[3]=o[4]=o[5]=0; };
  let at;
  if (FACES[f]){ const F=FACES[f];
    at = radial((x,y,z)=>{ let a=0; for (const n of F.n){ const c=(n[0]*x+n[1]*y+n[2]*z)/F.d; if (c>0) a+=Math.pow(c,p); } return Math.pow(a,-1/p); }); }
  else if (f==='cylinder') at = radial((x,y,z)=>Math.pow(Math.pow(Math.hypot(x,z)/0.75,p)+Math.pow(Math.abs(y)/0.72,p),-1/p));
  else if (f==='cone'){ const ht=0.95, hb=0.55, k=0.85/(ht+hb);
    at = radial((x,y,z)=>{ let a=0; if (y<0) a+=Math.pow(-y/hb,p); const c=(Math.hypot(x,z)+k*y)/(k*ht); if (c>0) a+=Math.pow(c,p); return Math.pow(a,-1/p); }); }
  else if (f==='cloud') at = cloudFn(s);
  // a flat disc: radius = polar angle / π; its core sits below, so the normal faces up the pole
  else if (f==='disc') at = (x,y,z,o) => { const r=Math.acos(y<-1?-1:y>1?1:y)/Math.PI, t=Math.atan2(z,x); o[0]=r*Math.cos(t); o[1]=0; o[2]=r*Math.sin(t); o[3]=0; o[4]=-1; o[5]=0; };
  else if (PROFILES[f]){ const T=revTable(PROFILES[f](s));
    at = (x,y,z,o) => { const v=T((1-y)/2), ph=Math.atan2(z,x), c=Math.cos(ph), sn=Math.sin(ph);
      o[0]=v[0]*c; o[1]=v[1]; o[2]=v[0]*sn; o[3]=o[0]-v[2]*c; o[4]=o[1]-v[3]; o[5]=o[2]-v[2]*sn; }; }
  else at = radial(()=>1);
  const A=s.rippleAmp, W=s.rippleWaves, rw=TAU*s.rippleRate;
  const rip = s.ripple==='none' || !(A>0) ? null
    : s.ripple==='rings' ? (x,y,z,t)=>A*Math.sin(2*W*Math.acos(y<-1?-1:y>1?1:y) - rw*t)
    : s.ripple==='ribs' ? (x,y,z,t)=>A*Math.sin(Math.round(W)*Math.atan2(z,x) - rw*t)*Math.sqrt(Math.max(0,1-y*y))
    : (x,y,z,t)=>{ let d=0; RIPPLE_DIRS.forEach((v,i)=>{ d+=Math.sin(W*Math.PI*(v[0]*x+v[1]*y+v[2]*z) + rw*t*(1+0.31*i) + 1.7*i); }); return A*0.5*d; };
  const jg=s.jiggle, jw=TAU*s.jiggleRate, h=f==='disc'?1:s.formH, k=1/Math.max(1,h);
  return (x,y,z,o,t) => {
    at(x,y,z,o,t);
    let d = rip ? rip(x,y,z,t) : 0;
    if (jg>0){ const a=jw*t; d += jg*(Math.sin(a)*(1.5*y*y-0.5) + 0.7*Math.sin(1.37*a+1)*(x*x-z*z) + 1.2*Math.sin(0.81*a+2)*x*z); }
    if (d){ const dx=o[0]-o[3], dy=o[1]-o[4], dz=o[2]-o[5], l=Math.hypot(dx,dy,dz)||1; o[0]+=dx/l*d; o[1]+=dy/l*d; o[2]+=dz/l*d; }
    o[1]*=h; o[4]*=h; for (let j=0;j<6;j++) o[j]*=k;
  };
}
const FORM_KEYS = Object.keys(DEF).slice(0, Object.keys(DEF).indexOf('dist'));
const formMoves = s => (s.ripple!=='none' && s.rippleAmp>0 && s.rippleRate!==0) || s.jiggle>0 || (s.form==='cloud' && s.billow>0);
const plainSphere = s => s.form==='sphere' && s.formH===1 && !(s.ripple!=='none' && s.rippleAmp>0) && !(s.jiggle>0);
const GCACHE = new Map();
// Per-dot surface position, normal, latitude tangent and sqrt of the area stretch; null means the plain sphere
function genGeom(s, P, t){
  if (plainSphere(s)) return null;
  const moving=formMoves(s), key=P.key+'#'+FORM_KEYS.map(k=>s[k]).join('|');
  let G=GCACHE.get(key);
  if (G){ GCACHE.delete(key); GCACHE.set(key,G); if (!moving || G.t===t) return G; }
  else { const n=P.n, F=()=>new Float32Array(n);
    G={fn:makeForm(s), px:F(),py:F(),pz:F(), nx:F(),ny:F(),nz:F(), tx:F(),ty:F(),tz:F(), j:F(),
      occ: s.form==='torus' || s.form==='cloud' || (s.ripple!=='none' && s.rippleAmp>0) || s.jiggle>0};
    GCACHE.set(key,G); if (GCACHE.size>24) GCACHE.delete(GCACHE.keys().next().value); }
  G.t=t;
  const fn=G.fn, o0=new Float64Array(6), o1=new Float64Array(6), o2=new Float64Array(6), E=1e-3;
  for (let i=0;i<P.n;i++){
    const x=P.x[i], y=P.y[i], z=P.z[i], tx=P.tx[i], ty=P.ty[i], tz=P.tz[i];
    const bx=y*tz-z*ty, by=z*tx-x*tz, bz=x*ty-y*tx;
    fn(x,y,z,o0,t);
    let ax=x+E*tx, ay=y+E*ty, az=z+E*tz, l=Math.hypot(ax,ay,az); fn(ax/l,ay/l,az/l,o1,t);
    ax=x+E*bx; ay=y+E*by; az=z+E*bz; l=Math.hypot(ax,ay,az); fn(ax/l,ay/l,az/l,o2,t);
    const ux=o1[0]-o0[0], uy=o1[1]-o0[1], uz=o1[2]-o0[2], vx=o2[0]-o0[0], vy=o2[1]-o0[1], vz=o2[2]-o0[2];
    let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const nl=Math.hypot(nx,ny,nz), ul=Math.hypot(ux,uy,uz)||1;
    if (nl>1e-14){ nx/=nl; ny/=nl; nz/=nl; } else { nx=x; ny=y; nz=z; }
    if (nx*(o0[0]-o0[3])+ny*(o0[1]-o0[4])+nz*(o0[2]-o0[5]) < 0){ nx=-nx; ny=-ny; nz=-nz; }
    G.px[i]=o0[0]; G.py[i]=o0[1]; G.pz[i]=o0[2]; G.nx[i]=nx; G.ny[i]=ny; G.nz[i]=nz;
    G.tx[i]=ux/ul; G.ty[i]=uy/ul; G.tz[i]=uz/ul; G.j[i]=s.form==='disc' ? 1 : Math.min(3, Math.sqrt(nl)/E);
  }
  return G;
}

/* ---------- pens: Path2D for canvas, path strings for SVG ---------- */
function makePen(svg){
  if (svg && svg.sink){ const ops=[]; return {ell(x,y,rx,ry,ang,rev){ops.push([0,x,y,rx,ry,ang,rev]);}, poly(a){ops.push([1,a]);}, out:ops}; }
  if (!svg){ const p=new Path2D(); return {
    ell(x,y,rx,ry,ang,rev){ p.moveTo(x+rx*Math.cos(ang), y+rx*Math.sin(ang)); p.ellipse(x,y,rx,ry,ang,0,Math.PI*2,!!rev); p.closePath(); },
    poly(a){ p.moveTo(a[0],a[1]); for(let i=2;i<a.length;i+=2)p.lineTo(a[i],a[i+1]); p.closePath(); }, out:p }; }
  const s=[]; const f=v=>v.toFixed(1);
  return {
    ell(x,y,rx,ry,ang,rev){ const c=Math.cos(ang), sn=Math.sin(ang), deg=(ang*180/Math.PI).toFixed(1), sw=rev?0:1;
      const x1=x+rx*c,y1=y+rx*sn,x2=x-rx*c,y2=y-rx*sn;
      s.push(`M${f(x1)} ${f(y1)}A${f(rx)} ${f(ry)} ${deg} 0 ${sw} ${f(x2)} ${f(y2)}A${f(rx)} ${f(ry)} ${deg} 0 ${sw} ${f(x1)} ${f(y1)}Z`); },
    poly(a){ let t='M'+f(a[0])+' '+f(a[1]); for(let i=2;i<a.length;i+=2)t+='L'+f(a[i])+' '+f(a[i+1]); s.push(t+'Z'); },
    get out(){ return s.join(''); } };
}

/* ---------- renderer ---------- */
const LEVELS = 48;
let spinAng = 0, colourPhase = 0, animT = 0, lightOff = 0, lastStat = '';
// Surface pattern: Radialator's parity (odd = 1) at each dot's place on the unit sphere, mapped out from the pole; cached per point set
let PATC = {P:null, key:'', v:null};
function patternValues(s, P){
  const key = [s.patN,s.patOff,s.patR,s.patSq,s.patTurn,s.patTwist,s.patCover].join('|');
  if (PATC.P===P && PATC.key===key) return PATC.v;
  const N=Math.max(3,s.patN|0), reach=s.patSq>2?Math.pow(2,.5-1/s.patSq):1, E=Math.max(.05, s.patOff+s.patR*reach);
  const ca=[],sa=[],cr=[],sr=[];
  for (let k=0;k<N;k++){ const a=2*Math.PI*k/N; ca.push(Math.cos(a)); sa.push(Math.sin(a)); cr.push(Math.cos(a*s.patTurn)); sr.push(Math.sin(a*s.patTurn)); }
  const v = new Uint8Array(P.n);
  for (let i=0;i<P.n;i++){
    const rho = Math.acos(Math.max(-1,Math.min(1,P.y[i])))/Math.PI/s.patCover*E;
    if (rho>E) continue;
    const th = Math.atan2(P.z[i],P.x[i]) + s.patTwist*rho;
    const x=rho*Math.cos(th), y=rho*Math.sin(th);
    let c=0;
    for (let k=0;k<N;k++){
      const dx=x-s.patOff*ca[k], dy=y-s.patOff*sa[k], u=Math.abs(dx*cr[k]+dy*sr[k])/s.patR, w=Math.abs(dy*cr[k]-dx*sr[k])/s.patR;
      if (Math.pow(u,s.patSq)+Math.pow(w,s.patSq)<1) c++;
    }
    v[i]=c&1;
  }
  PATC = {P, key, v}; return v;
}
function render(ctx, W, H, svgMode, st, an){
  st = st || S;
  const TAU = Math.PI*2, s=st, P=genPoints(st), G=genGeom(st,P,animT), A = an || {spin:spinAng, light:lightOff, colour:colourPhase};
  const breath = s.breathe>0 ? 1 + s.breathe*Math.sin(TAU*s.breatheRate*animT) : 1;
  const m=Math.min(W,H), R=s.radius*m*breath, cx=W/2, cy=H/2;
  const wb = TAU*s.wobbleRate*animT, wX = s.wobble*Math.sin(wb), wZ = s.wobble*(Math.cos(wb)-1);
  const M = mul(mul(mul(Ry(rad(s.yaw)), Rz(rad(s.tiltZ + wZ))), Rx(rad(s.tiltX + wX))), Ry(A.spin));
  const laz = rad(s.lightAz + A.light);
  const ce=Math.cos(rad(s.lightEl)), Lx=ce*Math.cos(laz), Ly=ce*Math.sin(laz), Lz=Math.sin(rad(s.lightEl));
  const pt = s.pulseType, pph = TAU*s.pulseRate*animT, pw = s.pulseWaves;
  let Hx=Lx, Hy=Ly, Hz=Lz+1; const hl=Math.hypot(Hx,Hy,Hz)||1; Hx/=hl;Hy/=hl;Hz/=hl;
  const D = s.persp>0 ? 1/s.persp : 0, pnorm = D ? Math.sqrt(D*D-1)/D : 1;
  const base = P.d*0.5*R*s.size;
  const pal = s.colorMode==='palette', lut = pal ? buildLUT(s) : null;
  const CQ = pal ? (s.bands>0 ? s.bands : 96) : 1;
  const needB = s.mode!=='size' || s.colorMode==='shade' || (pal && s.shadeMix>0);
  const pens = []; const penFor = k => pens[k] || (pens[k]=makePen(svgMode));
  let drawn = 0;
  const shape = s.shape, fore = s.fore;
  const PV = s.pat!=='none' && s.patMix>0 ? patternValues(s,P) : null, pinv = s.patInv?1:0;
  const GX=G?G.px:P.x, GY=G?G.py:P.y, GZ=G?G.pz:P.z, NX=G?G.nx:P.x, NY=G?G.ny:P.y, NZ=G?G.nz:P.z, TX=G?G.tx:P.tx, TY=G?G.ty:P.ty, TZ=G?G.tz:P.tz, GJ=G?G.j:null;
  // rotate dot i into view: position q, normal n, perspective scale and screen position; false if it faces away
  let qx,qy,qz,nx,ny,nz,sc,sx,sy;
  const view = i => {
    const gx=GX[i],gy=GY[i],gz=GZ[i], mx=NX[i],my=NY[i],mz=NZ[i];
    qx=M[0]*gx+M[1]*gy+M[2]*gz; qy=M[3]*gx+M[4]*gy+M[5]*gz; qz=M[6]*gx+M[7]*gy+M[8]*gz;
    nx=M[0]*mx+M[1]*my+M[2]*mz; ny=M[3]*mx+M[4]*my+M[5]*mz; nz=M[6]*mx+M[7]*my+M[8]*mz;
    sc=1;
    if (D){ if (D-qz<0.05 || nz-(nx*qx+ny*qy+nz*qz)/D<=0.002) return false; sc = D/(D-qz)*pnorm; } else if (nz<=0.002) return false;
    sx=cx+qx*R*sc; sy=cy-qy*R*sc; return true;
  };
  // Forms that can hide parts of themselves get a coarse depth buffer: each facing dot splats its tangent disc into it
  let ZB=null, zg=1, zw=0, zh=0;
  if (G && G.occ){
    zg=Math.max(1.5, P.d*R*0.5); zw=Math.ceil(W/zg)+1; zh=Math.ceil(H/zg)+1; ZB=new Float32Array(zw*zh).fill(-1e9);
    for (let i=0;i<P.n;i++){
      if (!view(i)) continue;
      const rs=0.7*P.d*GJ[i], Rp=R*sc, hc=zg*0.5/Rp, nxy=Math.hypot(nx,ny), ex=nxy>1e-6?nx/nxy:1, ey=nxy>1e-6?ny/nxy:0, nzc=Math.max(nz,0.02);
      const reach=rs*Rp+zg, g0=Math.max(0,Math.floor((sx-reach)/zg)), g1=Math.min(zw-1,Math.floor((sx+reach)/zg)), h0=Math.max(0,Math.floor((sy-reach)/zg)), h1=Math.min(zh-1,Math.floor((sy+reach)/zg));
      for (let gy=h0;gy<=h1;gy++) for (let gx=g0;gx<=g1;gx++){
        const ox=((gx+.5)*zg-sx)/Rp, oy=(sy-(gy+.5)*zg)/Rp, a=ox*ex+oy*ey, b=oy*ex-ox*ey;
        const fa=Math.max(0,Math.abs(a)-hc)/(rs*nzc), fb=Math.max(0,Math.abs(b)-hc)/rs;
        if (fa*fa+fb*fb>1) continue;
        let dz=-nxy*a/nzc; dz=dz<-rs?-rs:dz>rs?rs:dz;
        const k=gy*zw+gx; if (qz+dz>ZB[k]) ZB[k]=qz+dz;
      }
    }
  }
  for (let i=0;i<P.n;i++){
    const px=P.x[i],py=P.y[i],pz=P.z[i];
    if (!view(i)) continue;
    if (ZB){ const gx=Math.floor(sx/zg), gy=Math.floor(sy/zg);
      if (gx>=0 && gy>=0 && gx<zw && gy<zh && qz < ZB[gy*zw+gx] - (0.04+1.2*P.d*GJ[i])) continue; }
    const nl=nx*Lx+ny*Ly+nz*Lz;
    let b=(nl+s.wrap)/(1+s.wrap); b = b<0?0:b>1?1:b;
    b = s.ambient + (1-s.ambient)*b;
    if (s.spec>0 && nl>0){ const nh=nx*Hx+ny*Hy+nz*Hz; if (nh>0) b += s.spec*Math.pow(nh, s.shin); }
    if (s.rim>0) b += s.rim*Math.pow(1-nz, s.rimPow);
    b = b<0?0:b>1?1:b;
    b = Math.pow(b, s.gamma);
    if (s.invert) b = 1-b;
    if (b < s.cutoff || b<=0) continue;
    let r = base*P.w[i]*sc*(GJ?GJ[i]:1);
    if (s.mode!=='opacity') r *= Math.pow(b, s.sizeCurve);
    if (PV && (PV[i]^pinv)===0) r *= 1-s.patMix;
    if (pt!=='none' && s.pulse>0){
      let ph;
      if (pt==='latitude') ph = TAU*pw*Math.acos(py<-1?-1:py>1?1:py)/Math.PI;
      else if (pt==='longitude') ph = pw*Math.atan2(pz,px);
      else if (pt==='radial') ph = TAU*pw*Math.hypot(qx,qy);
      else { const h=Math.sin(i*91.345+7.13)*24634.6345; ph = TAU*(h-Math.floor(h)); }
      r *= Math.max(0, 1 - s.pulse*0.5*(1 - Math.sin(ph - pph)));
    }
    if (r < 0.12) continue;
    let ci=0;
    if (pal){
      let t;
      switch(s.colorBy){
        case 'latitude': t=Math.acos(Math.max(-1,Math.min(1,py)))/Math.PI; break;
        case 'arms': t=(i % Math.max(1,s.arms|0))/Math.max(1,s.arms|0); break;
        case 'index': t=i/P.n; break;
        case 'brightness': t=b; break;
        case 'angle': t=Math.atan2(cy-sy, sx-cx)/TAU+0.5; break;
        case 'x': t=(qx*sc+1)/2; break;
        case 'y': t=(1-qy*sc)/2; break;
        case 'radial': t=Math.min(1,Math.hypot(qx,qy)); break;
        case 'depth': t=qz; break;
        case 'field': t=P.fv?P.fv[i]:0; break;
        case 'random': { const h=Math.sin(i*12.9898+s.seed*78.233)*43758.5453; t=h-Math.floor(h); break; }
        default: t=Math.atan2(pz,px)/TAU+0.5;
      }
      t = t*s.repeats + s.offset + A.colour; t -= Math.floor(t);
      if (s.mirror) t = 1-Math.abs(2*t-1);
      ci = s.bands>0 ? Math.min(CQ-1, Math.floor(t*CQ)) : Math.round(t*(CQ-1));
    }
    const pen = penFor(ci*LEVELS + (needB ? Math.round(b*(LEVELS-1)) : LEVELS-1));
    drawn++;
    if (shape==='circle' || shape==='ring'){
      const ang = Math.atan2(-ny, nx), minor = r*(1-fore*(1-nz));
      pen.ell(sx,sy,Math.max(minor,0.05),r,ang,false);
      if (shape==='ring') pen.ell(sx,sy,Math.max(minor*0.55,0.03),r*0.55,ang,true);
    } else {
      const tx0=TX[i],ty0=TY[i],tz0=TZ[i];
      const tx=M[0]*tx0+M[1]*ty0+M[2]*tz0, ty=M[3]*tx0+M[4]*ty0+M[5]*tz0, tz=M[6]*tx0+M[7]*ty0+M[8]*tz0;
      const bx=ny*tz-nz*ty, by=nz*tx-nx*tz;
      let ux=tx, uy=-ty, vx=bx, vy=-by;
      const ul=Math.hypot(ux,uy)||1, vl=Math.hypot(vx,vy)||1;
      ux = ux/ul + (ux-ux/ul)*fore; uy = uy/ul + (uy-uy/ul)*fore;
      vx = vx/vl + (vx-vx/vl)*fore; vy = vy/vl + (vy-vy/vl)*fore;
      const q=(a,b2)=>[sx+(ux*a+vx*b2), sy+(uy*a+vy*b2)];
      const quad=(a,b2)=>{const A=q(a,b2),B=q(-a,b2),C=q(-a,-b2),E=q(a,-b2);pen.poly([A[0],A[1],B[0],B[1],C[0],C[1],E[0],E[1]]);};
      if (shape==='square') quad(r*0.886, r*0.886);
      else if (shape==='diamond'){ const k=r*1.25; const A=q(k,0),B=q(0,k),C=q(-k,0),E=q(0,-k); pen.poly([A[0],A[1],B[0],B[1],C[0],C[1],E[0],E[1]]); }
      else if (shape==='line') quad(r*1.5, r*0.32);
      else { quad(r*1.15, r*0.28); quad(r*0.28, r*1.15); }
    }
  }
  const shadeRGB = hex2rgb(s.shade);
  const col = k => { const ci=Math.floor(k/LEVELS), t=(k%LEVELS)/(LEVELS-1); let c;
    if (pal){ const tc = CQ>1 ? ci/(CQ-1) : 0; let rgb=lut[Math.round(tc*255)];
      if (s.shadeMix>0){ const m=(1-t)*s.shadeMix; rgb=rgb.map((v,j)=>v+(shadeRGB[j]-v)*m); }
      c='rgb('+rgb.map(Math.round).join(',')+')'; }
    else c = s.colorMode==='shade' ? mixHex(s.shade, s.lit, t) : s.lit;
    const a = s.mode==='size' ? 1 : t; return [c,a]; };
  if (svgMode && svgMode.sink){
    const k=svgMode.sink;
    pens.forEach((p,kk)=>{ if(!p)return; const [c,a]=col(kk); k.begin({fill:c,alpha:a,rule:'nonzero'},kk);
      for(const o of p.out){ if(o[0]===0) k.ell(o[1],o[2],o[3],o[4],o[5],o[6]); else { const q=o[1]; k.m(q[0],q[1]); for(let i=2;i<q.length;i+=2)k.l(q[i],q[i+1]); k.z(); } }
      k.end(); });
    return drawn;
  }
  if (svgMode){
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="${s.bg}"/>`;
    pens.forEach((p,k)=>{ if(!p)return; const [c,a]=col(k); out+=`<path fill="${c}"${a<1?` fill-opacity="${a.toFixed(3)}"`:''} d="${p.out}"/>`; });
    return out+'</svg>';
  }
  ctx.save(); ctx.globalAlpha=1; ctx.fillStyle=s.bg; ctx.fillRect(0,0,W,H);
  pens.forEach((p,k)=>{ if(!p)return; const [c,a]=col(k); ctx.globalAlpha=a; ctx.fillStyle=c; ctx.fill(p.out,'nonzero'); });
  ctx.restore();
  return drawn;
}

const SKIP=new Set(['aspect','exportPx','friction','strip']);
const params=[];
for(const sec of SCHEMA)for(const it of sec.items){
  if(SKIP.has(it.k))continue;
  const q={k:it.k==='mode'?'dotMode':it.k,l:it.label,def:DEF[it.k]};if(sec.sec!=='Form')q.g=sec.sec==='Animation'?'Motion':sec.sec;
  if(it.show)q.show=it.show;if(it.norand)q.fixed=true;
  if(it.type==='select'){q.type='choice';q.opts=Object.keys(it.opts);q.labels=Object.values(it.opts);}
  else if(it.type==='check')q.type='bool';
  else if(it.type==='color')q.type='color';
  else{Object.assign(q,{min:it.min,max:it.max,step:it.step});if(it.step>=1&&Number.isInteger(it.min))q.type='int';}
  params.push(q);
}
const moving=s=>!!(s.spin||s.breathe||s.orbit||s.wobble||(s.pulseType!=='none'&&s.pulse&&s.pulseRate)||(s.colorMode==='palette'&&s.drift)||(s.form==='cloud'&&s.billow)||(s.ripple!=='none'&&s.rippleRate)||s.jiggle);
registerFrame({id:'spotty',label:'Spotty Sphericle',desc:'A lit sphere, polyhedron, doughnut, drop or cloud drawn as halftone dots printed on its own surface.',
  group:'Form',
  params,
  presets:Object.entries(PRESETS).map(([name,p])=>({name,p})),
  palettes:PALETTES.map(([bg,lit,colorMode,shade],i)=>({name:['Night','Newsprint','Moon','Chrome','Terracotta','Ice','Moss','Rose','Indigo','Ember'][i],p:{bg,lit,colorMode,shade}})),
  paper:P=>P.bg,
  finite:P=>P.paperOn===false,
  animated:moving,
  build(P,ctx){
    const s={...DEF,...P,mode:P.dotMode},t=ctx.t;
    animT=t;
    const an={spin:rad(s.spin)*t,light:(s.orbit*t)%360,colour:s.colorMode==='palette'?(s.drift*t)%1:0};
    render(null,ctx.W,ctx.H,{sink:ctx.sink},s,an);
  }
});
})();
