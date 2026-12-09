import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PALETTE = {
  cream: '#faf5ea', white: '#ffeada', rose: '#e6a4b4', clay: '#c97a8e',
  blue: '#2e5077', mist: '#8caed4', oak: '#dfc49e', oakDark: '#b28f66',
  ink: '#27354b', green: '#6f946f', leafLight: '#a7b481', brass: '#d5a46e',
};
const ROOM_TARGET = new THREE.Vector3(0, 1.30, 0);
const CAMERA_OFFSET = new THREE.Vector3(12, 10.2, 15.2);
const HOTSPOT_ANGLES = {
  desk: [2.8, 7, 19], vinyl: [18, 10.8, 6], piano: [18, 8, 9],
  sport: [8, 18, 11], diorama: [5, 9, 18], lamp: [6.5, 8.5, 18],
};
const UP = new THREE.Vector3(0, 1, 0);
const rects = new Map();
const namedMaterials = new Map();
let currentRoom;

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...options });
}

function color(name) {
  if (!namedMaterials.has(name)) namedMaterials.set(name, standard(PALETTE[name] ?? name));
  return namedMaterials.get(name);
}

function group(parent, x = 0, y = 0, z = 0) {
  const result = new THREE.Group();
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

function mesh(parent, geometry, material, x, y, z, shadows = true) {
  const result = new THREE.Mesh(geometry, typeof material === 'string' ? color(material) : material);
  result.position.set(x, y, z);
  result.castShadow = shadows;
  result.receiveShadow = shadows;
  parent.add(result);
  return result;
}

function box(parent, w, h, d, x, y, z, material, radius = 0.05, shadows = true) {
  const key = [w, h, d, radius].join('/');
  if (!rects.has(key)) {
    const bevel = Math.min(radius, w * 0.49, h * 0.49, d * 0.49);
    rects.set(key, bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new THREE.BoxGeometry(w, h, d));
  }
  return mesh(parent, rects.get(key), material, x, y, z, shadows);
}

function cylinder(parent, top, bottom, h, x, y, z, material, sides = 20) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y, z);
}

function oval(parent, x, y, z, sx, sy, sz, material) {
  const result = mesh(parent, new THREE.SphereGeometry(1, 12, 8), material, x, y, z);
  result.scale.set(sx, sy, sz);
  return result;
}

function rod(parent, a, b, radius, material) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start);
  const midpoint = start.lerp(end, 0.5);
  const result = cylinder(parent, radius, radius, direction.length(), ...midpoint.toArray(), material, 10);
  result.quaternion.setFromUnitVectors(UP, direction.normalize());
  return result;
}

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function scenery(night) {
  return texture(640, 420, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, night ? '#202949' : '#95b8d6');
    sky.addColorStop(1, night ? '#5f7197' : '#f6d9c4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); };
    ctx.fillStyle = night ? '#f6dfb7' : '#fff2cd';
    circle(475, 105, night ? 38 : 49);
    if (night) {
      ctx.fillStyle = '#303957';
      circle(490, 91, 35);
      ctx.fillStyle = '#eee8d4';
      for (let i = 0; i < 26; i++) circle(28 + (i * 97) % 577, 24 + (i * 53) % 169, i % 5 ? 1.4 : 2.4);
    } else {
      ctx.fillStyle = '#fff3e0ba';
      for (const [x, y] of [[105,110], [291,74], [500,185]]) {
        for (let j = 0; j < 4; j++) circle(x + j * 17, y - Math.sin(j * 1.1) * 11, 20 - j * 2);
      }
    }
    const hills = [
      [night ? '#4e6288' : '#8ba6b1', [[0,298],[105,192],[179,221],[267,148],[362,237],[470,188],[640,280]]],
      [night ? '#354f68' : '#789787', [[0,310],[137,255],[210,280],[340,208],[490,283],[640,224]]],
      [night ? '#2e475d' : '#7295a3', [[0,328],[171,302],[350,329],[496,296],[640,318]]],
    ];
    for (const [fill, points] of hills) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    }
    ctx.strokeStyle = night ? '#9cb2ca4d' : '#fff0dc83';
    ctx.lineWidth = 3;
    for (let i = 0; i < 13; i++) {
      const x = (i * 89) % 560;
      ctx.beginPath(); ctx.moveTo(x, 337 + i * 7); ctx.lineTo(x + 48 + (i % 4) * 24, 337 + i * 7); ctx.stroke();
    }
  });
}

function posterArt() {
  return texture(320, 392, (ctx) => {
    ctx.fillStyle = '#faf0da'; ctx.fillRect(0, 0, 320, 392);
    ctx.fillStyle = '#8caed4'; ctx.fillRect(22, 22, 276, 271);
    ctx.fillStyle = '#f3cc9d'; ctx.beginPath(); ctx.arc(205, 112, 47, 0, Math.PI * 2); ctx.fill();
    for (const [tint, height] of [['#6786a7',150], ['#3c6082',195], ['#c97a8e',227]]) {
      ctx.fillStyle = tint;
      ctx.beginPath(); ctx.moveTo(22, height + 55); ctx.bezierCurveTo(99, height - 85, 169, height + 70, 298, height - 22);
      ctx.lineTo(298, 293); ctx.lineTo(22, 293); ctx.fill();
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#2e5077'; ctx.font = '29px Georgia'; ctx.fillText('BLUE HOUR', 160, 338);
    ctx.font = '12px sans-serif'; ctx.fillText('A LITTLE ROOM EDITION', 160, 363);
  });
}

function monitorArt(secondary) {
  return texture(384, 216, (ctx, w, h) => {
    ctx.fillStyle = '#203650'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#314e6c'; ctx.fillRect(0, 0, w, 29); ctx.fillRect(0, 30, 63, 186);
    ['#e6a4b4','#eed0a7','#a1c9c7'].forEach((c, i) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(15 + i * 13, 14, 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = '#e4d7e044'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(85, 55 + 24 * i); ctx.lineTo(361, 55 + 24 * i); ctx.stroke();
    }
    const values = [45, 70, 52, 102, 88, 135, 111, 157, 139, 172];
    if (secondary) {
      values.forEach((height, i) => {
        ctx.fillStyle = i % 2 ? '#8caed4' : '#e6a4b4'; ctx.fillRect(89 + i * 26, 188 - height * 0.69, 15, height * 0.69);
      });
    } else {
      ctx.strokeStyle = '#ecc1cf'; ctx.lineWidth = 4; ctx.beginPath();
      values.forEach((height, i) => ctx.lineTo(91 + i * 28, 209 - height * 0.87)); ctx.stroke();
      ctx.strokeStyle = '#9fc2da'; ctx.lineWidth = 2; ctx.beginPath();
      values.forEach((height, i) => ctx.lineTo(91 + i * 28, 206 - height * 0.55 + Math.cos(i) * 16)); ctx.stroke();
    }
  });
}

function plant(parent, x, y, z, scale = 1, pot = 'clay') {
  const p = group(parent, x, y, z);
  p.scale.setScalar(scale);
  cylinder(p, .27, .18, .31, 0, .155, 0, pot);
  cylinder(p, .285, .275, .052, 0, .31, 0, pot);
  cylinder(p, .235, .235, .02, 0, .332, 0, 'oakDark');
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const spread = .17 + i % 3 * .06;
    const tip = [Math.cos(a) * spread, .61 + (i % 4) * .102, Math.sin(a) * spread];
    rod(p, [0,.32,0], tip, .014, i % 2 ? 'green' : 'leafLight');
    const leaf = oval(p, ...tip, .12, .19, .047, i % 3 ? 'green' : 'leafLight');
    leaf.rotation.y = a;
    leaf.rotation.z = (i % 2 ? 1 : -1) * .5;
  }
  return p;
}

function books(parent, x, y, z, shades, scale = 1) {
  const shelf = group(parent, x, y, z);
  shelf.scale.setScalar(scale);
  shades.forEach((shade, i) => {
    const h = .34 + (i % 3) * .095;
    const book = group(shelf, i * .145, 0, 0);
    if (i === shades.length - 1) book.rotation.z = -.21;
    box(book, .128, h, .28, 0, h / 2, 0, shade, .018);
    box(book, .081, .027, .012, 0, h * .73, .145, 'cream', .005, false);
  });
  return shelf;
}

function buildArchitecture(room) {
  const width = 10.6;
  const depth = 8.55;
  const left = -5.16;
  const back = -4.12;
  box(room, width + .16, .51, depth + .16, 0, -.41, 0, 'clay', .23);
  box(room, width, .19, depth, 0, -.115, 0, 'oak', .10);
  const shades = ['#e2c39a','#efd4ae','#e8caa3','#e4c29a','#edd0a8'];
  for (let row = 0; row < 18; row++) {
    const split = (row % 4 - 1.5) * .95;
    for (const [lo, hi] of [[-5.23, split - .016], [split + .016, 5.23]]) {
      box(room, hi - lo, .031, .445, (hi + lo) / 2, -.005, -4.00 + row * .465, shades[(row + (lo > 0 ? 2 : 0)) % shades.length], .009, false).receiveShadow = true;
    }
  }
  const plaster = standard('#f4dfcf');
  box(room, .22, 4.72, 8.46, left, 2.34, .055, plaster, .045);
  box(room, .045, .82, 8.31, left + .133, .44, .06, 'rose', .018);
  box(room, .066, .08, 8.35, left + .15, .88, .04, 'cream', .013);
  box(room, .068, .12, 8.37, left + .145, .09, .08, 'cream', .015);
  box(room, .25, .09, 8.45, left, 4.72, .05, 'cream', .036);

  const windowX = -1.66;
  const x1 = -3.38;
  const x2 = .06;
  const y1 = 1.91;
  const y2 = 4.23;
  const right = 5.24;
  const innerLeft = -5.06;
  box(room, right - innerLeft, y1, .22, (right + innerLeft) / 2, y1 / 2, back, plaster, .045);
  box(room, right - innerLeft, .49, .22, (right + innerLeft) / 2, 4.475, back, plaster, .042);
  box(room, x1 - innerLeft, y2 - y1, .22, (innerLeft + x1) / 2, (y1 + y2) / 2, back, plaster, .035);
  box(room, right - x2, y2 - y1, .22, (right + x2) / 2, (y1 + y2) / 2, back, plaster, .035);
  box(room, 10.30, .82, .05, .09, .44, back + .128, 'rose', .02);
  box(room, 10.32, .08, .065, .09, .88, back + .15, 'cream', .013);
  box(room, 10.32, .12, .067, .09, .09, back + .146, 'cream', .013);
  box(room, 10.41, .09, .25, .06, 4.72, back, 'cream', .036);

  const opening = group(room, windowX, 3.07, back - .132);
  const dayView = new THREE.MeshBasicMaterial({ map: scenery(false) });
  const nightView = new THREE.MeshBasicMaterial({ map: scenery(true), transparent: true, opacity: 0, depthWrite: false });
  mesh(opening, new THREE.PlaneGeometry(3.52, 2.37), dayView, 0, 0, -.026, false);
  const overlay = mesh(opening, new THREE.PlaneGeometry(3.52, 2.37), nightView, 0, 0, -.013, false);
  overlay.renderOrder = 1;
  const frame = group(room, windowX, 3.07, back + .13);
  for (const x of [-1.73, 0, 1.73]) box(frame, x === 0 ? .076 : .13, 2.45, .16, x, 0, 0, 'cream', .027);
  for (const y of [-1.18, .14, 1.18]) box(frame, 3.55, y === .14 ? .064 : .13, .16, 0, y, 0, 'cream', .023);
  box(frame, 3.91, .13, .49, 0, -1.22, .135, 'oak', .045);
  rod(frame, [-2.10,1.32,.23], [2.10,1.32,.23], .035, 'brass');
  for (const x of [-2.13, 2.13]) oval(frame, x, 1.32, .23, .077, .077, .077, 'brass');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const end = i > 2 ? 2.51 - (i - 3) * .12 : 2.49;
      const fold = box(frame, .125, end, .12, side * (1.36 + i * .115), 1.29 - end / 2, .25 + i % 2 * .057, i % 2 ? 'rose' : '#f0bac4', .056);
      fold.rotation.z = side * .026 * (i - 2);
    }
    box(frame, .65, .086, .24, side * 1.655, -.24, .33, 'clay', .045);
  }
  plant(frame, -1.11, -1.155, .28, .54, 'cream');
  plant(frame, .98, -1.155, .25, .61, 'mist');
  oval(frame, .68, -1.09, .34, .07, .055, .062, 'rose');

  const backShelf = group(room, 2.72, 3.67, -3.91);
  box(backShelf, 3.18, .13, .60, 0, 0, .19, 'oak', .055);
  for (const x of [-1.13, 1.13]) box(backShelf, .09, .26, .33, x, -.16, .1, 'oakDark', .025);
  books(backShelf, -.99, .068, .19, ['blue','rose','cream','clay','mist','oak'], 1.12);
  plant(backShelf, 1.11, .07, .22, .65);
  const pot = cylinder(backShelf, .19, .205, .27, .43, .207, .22, 'mist');
  pot.rotation.z = -.08;

  const rug = group(room, .17, .035, 1.77);
  box(rug, 6.35, .077, 3.43, 0, 0, 0, 'clay', .036);
  box(rug, 6.14, .014, 3.25, 0, .043, 0, '#eabbc0', .006, false).receiveShadow = true;
  box(rug, 5.84, .015, 2.94, 0, .050, 0, '#ebc6c1', .006, false).receiveShadow = true;
  const rugInk = texture(800, 401, (ctx,w,h) => {
    ctx.fillStyle = '#ebc6c1'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#ad7187'; ctx.lineWidth = 3;
    ctx.strokeRect(11, 11, w - 22, h - 22);
    ctx.strokeStyle = '#faf0de'; ctx.lineWidth = 6;
    for (const [x, y] of [[0,0],[w,h],[0,h],[w,0]]) {
      for (let r = 42; r < 186; r += 20) {
        ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI * 2); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#9b6887'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(w/2,h/2,132,61,0,0,Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(w/2,h/2,111,48,0,0,Math.PI * 2); ctx.stroke();
  });
  const rugPrint = mesh(rug, new THREE.PlaneGeometry(5.81,2.91), standard('#ffffff', { map: rugInk }), 0,.06,0,false);
  rugPrint.rotation.x = -Math.PI / 2;
  rugPrint.receiveShadow = true;
  for (let i = 0; i < 27; i++) {
    for (const z of [-1,1]) box(rug,.027,.026,.16,-2.91+i*.224,.02,z*1.74,i%2?'cream':'rose',.011,false);
  }
  return nightView;
}

function furnitureLegs(parent, width, depth, top, material = 'oakDark') {
  for (const x of [-1,1]) for (const z of [-1,1]) {
    rod(parent, [x * width * .48,.06,z * depth * .47], [x * width * .43,top,z * depth * .4], .066, material);
  }
}

function deskArea(room, hotspots) {
  const work = group(room, 2.52, 0, -2.44);
  const desk = group(work);
  hotspots.set('desk', { object: desk, anchor: new THREE.Vector3(.06,2.32,.64), target: new THREE.Vector3(.1,1.42,.18) });
  const deskTop = 1.39;
  box(desk, 4.31, .17, 1.74, 0, deskTop, 0, 'oak', .077);
  box(desk, 3.99, .22, .12, 0, 1.245, -.72, 'oakDark', .024);
  for (const x of [-1.9,1.90]) {
    for (const z of [-.69,.67]) box(desk, .13, 1.31, .13, x, .65, z, 'oakDark', .042);
    box(desk, .11, .10, 1.36, x, .33, 0, 'oakDark', .028);
  }
  const drawer = group(desk, 1.56, .92, .07);
  box(drawer, .69, .63, 1.27, 0, 0, 0, 'mist', .073);
  for (const y of [-.16,.16]) {
    box(drawer,.59,.278,.046,0,y,.647,'#a8bed4',.034);
    rod(drawer,[-.113,y,.69],[.113,y,.69],.026,'cream');
  }
  const glowScreens = [];
  for (const i of [0,1]) {
    const monitor = group(desk, -0.75 + i * 1.55, 1.47, -.48 + i * .067);
    monitor.rotation.y = i ? -.16 : .12;
    const w = i ? 1.42 : 1.55;
    const h = i ? .91 : 1.01;
    box(monitor,.52,.06,.36,0,.038,0,'blue',.027);
    box(monitor,.115,.35,.115,0,.19,-.036,'blue',.029);
    box(monitor,w,h,.10,0,.61,0,'ink',.048);
    const map = monitorArt(Boolean(i));
    const display = standard('#a5b6cd', { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .62, roughness: .5 });
    glowScreens.push(display);
    mesh(monitor,new THREE.PlaneGeometry(w-.10,h-.10),display,0,.62,.056,false);
    box(monitor,.035,.024,.012,0,.142,.06,'mist',.005,false);
  }
  const keyboard = group(desk, -.43, 1.51, .405);
  box(keyboard,1.54,.069,.47,0,0,0,'cream',.032);
  for (let y=0;y<3;y++) for (let x=0;x<12;x++) box(keyboard,.085,.023,.077,-.65+x*.117,.045,-.14+y*.119,(x+y)%9===0?'clay':'mist',.010,false);
  oval(desk,.631,1.527,.50,.145,.061,.18,'cream');
  box(desk,.026,.016,.104,.631,1.586,.47,'clay',.007,false);
  cylinder(desk,.10,.083,.18,-1.92,1.56,.51,'cream');
  const mugHandle=mesh(desk,new THREE.TorusGeometry(.069,.018,8,22),'cream',-1.81,1.566,.51);
  mugHandle.rotation.y = .2;
  cylinder(desk,.081,.081,.018,-1.92,1.65,.51,'oakDark');

  const chair = group(desk, -.33, 0, 1.34);
  chair.rotation.y = -.20;
  furnitureLegs(chair,1.15,.97,.77,'blue');
  box(chair,1.16,.19,1.01,0,.78,0,'rose',.09);
  box(chair,1.04,.078,.89,0,.907,0,'#f1bbc7',.037);
  for (const x of [-.42,.42]) rod(chair,[x,.79,.395],[x,1.59,.53],.037,'blue');
  const backrest=box(chair,1.12,.62,.15,0,1.453,.51,'rose',.071);
  backrest.rotation.x=-.11;
  box(chair,.80,.061,.021,0,1.44,.421,'clay',.010,false);

  const lamp = group(work, 1.73, 1.487, .12);
  hotspots.set('lamp', { object: lamp, anchor: new THREE.Vector3(.11,1.05,.04), target: new THREE.Vector3(.14,.70,.03) });
  cylinder(lamp,.24,.27,.077,0,.039,0,'clay');
  rod(lamp,[0,.08,0],[-.10,.60,-.16],.046,'brass');
  rod(lamp,[-.10,.60,-.16],[.10,1.02,-.03],.044,'brass');
  oval(lamp,-.10,.60,-.16,.078,.078,.078,'clay');
  const shade = group(lamp,.14,1.063,.062);
  shade.rotation.z=.20;
  cylinder(shade,.100,.275,.26,0,-.13,0,'clay');
  const lampSurface=standard('#f7d9ab',{emissive:'#ffc178',emissiveIntensity:.10});
  cylinder(shade,.221,.221,.024,0,-.253,0,lampSurface);
  const lampGlow = new THREE.PointLight('#ffba73', 0, 6.4, 2);
  lampGlow.position.set(.16,.75,.14);
  lamp.add(lampGlow);

  const diorama = group(work,-1.66,1.48,-.35);
  hotspots.set('diorama',{object:diorama,anchor:new THREE.Vector3(-.10,.96,.17),target:new THREE.Vector3(0,.45,.06)});
  const glass = new THREE.MeshStandardMaterial({color:'#aecbe0',transparent:true,opacity:.15,depthWrite:false,roughness:.18,side:THREE.DoubleSide});
  box(diorama,1.02,.13,.68,0,.067,0,'mist',.048);
  box(diorama,.94,.037,.62,0,.141,0,'green',.016);
  const cover=group(diorama);
  box(cover,.965,.76,.63,0,.515,0,glass,.027,false).userData.pickThrough = true;
  for (const x of [-.475,.475]) for(const z of [-.308,.308]) rod(cover,[x,.13,z],[x,.89,z],.013,'mist');
  box(cover,1.00,.03,.66,0,.898,0,glass,.013,false).userData.pickThrough = true;
  box(diorama,.33,.29,.31,-.14,.295,.02,'cream',.023);
  const roof=mesh(diorama,new THREE.CylinderGeometry(0,.292,.253,4),'clay',-.14,.54,.02);
  roof.rotation.y=Math.PI/4;
  const warmMini=standard('#f2bc83',{emissive:'#ffb878',emissiveIntensity:.22});
  box(diorama,.09,.115,.014,-.15,.29,.181,warmMini,.012,false);
  for(const x of [.19,.35]) {
    cylinder(diorama,.023,.031,.19,x,.23,-.12,'oakDark',8);
    oval(diorama,x,.408,-.12,.102,.157,.10,x>.3?'leafLight':'green');
  }
  const cloud=group(diorama);
  for(let i=0;i<3;i++) oval(cloud,.08+i*.092,.721+(i%2)*.031,-.135,.080,.052,.06,'cream').castShadow=false;
  return { glowScreens, chair, shade, lampSurface, lampGlow, warmMini, cloud, cover };
}

function recordArea(room, hotspots) {
  const turntable = group(room,-4.13,0,1.25);
  turntable.rotation.y = Math.PI/2;
  hotspots.set('vinyl',{object:turntable,anchor:new THREE.Vector3(-.35,1.82,.28),target:new THREE.Vector3(-.16,1.13,.1)});
  furnitureLegs(turntable,1.89,1.22,.27);
  box(turntable,1.91,1.02,1.24,0,.78,0,'oak',.09);
  box(turntable,1.66,.76,.046,0,.77,.633,'blue',.031);
  box(turntable,.78,.68,.050,-.438,.77,.667,'mist',.041);
  box(turntable,.57,.065,.031,-.438,1.008,.700,'blue',.015);
  books(turntable,.06,.43,.66,['cream','clay','mist','oak','cream'],.91);
  box(turntable,1.68,.16,1.14,0,1.38,0,'clay',.071);
  box(turntable,1.58,.059,1.03,0,1.477,0,'rose',.026);
  cylinder(turntable,.514,.514,.034,-.19,1.529,0,'blue',48);
  const record=group(turntable,-.19,1.557,0);
  cylinder(record,.488,.488,.026,0,0,0,'ink',56);
  const groove = standard('#475065',{roughness:.52});
  for (const radius of [.215,.259,.305,.35,.394,.438,.466]) {
    const ring=mesh(record,new THREE.TorusGeometry(radius,.0045,5,52),groove,0,.014,0,false);
    ring.rotation.x=-Math.PI/2;
  }
  cylinder(record,.161,.161,.010,0,.017,0,'clay',32);
  box(record,.11,.007,.024,-.035,.024,0,'cream',.003,false);
  oval(record,.075,.024,.058,.023,.008,.023,'cream');
  cylinder(turntable,.017,.017,.069,-.19,1.584,0,'brass',12);
  cylinder(turntable,.072,.084,.06,.59,1.55,-.275,'blue');
  cylinder(turntable,.042,.042,.091,.50,1.52,.235,'blue');
  const toneArm=group(turntable,.59,1.597,-.275);
  const toneTilt=group(toneArm);
  toneTilt.rotation.x=-.17;
  rod(toneTilt,[0,0,0],[-.01,.043,.505],.022,'brass');
  rod(toneTilt,[-.01,.043,.505],[-.26,.01,.595],.021,'brass');
  box(toneTilt,.12,.058,.075,-.265,.009,.605,'ink',.022);
  const portrait=group(turntable,0,2.76,-.93);
  box(portrait,1.45,1.79,.095,0,0,0,'blue',.052);
  mesh(portrait,new THREE.PlaneGeometry(1.32,1.66),standard('#ffffff',{map:posterArt()}),0,0,.052,false);
  return {record,toneArm,toneTilt};
}

function pianoArea(room, hotspots) {
  const piano = group(room,-4.07,0,-1.54);
  piano.rotation.y=Math.PI/2;
  hotspots.set('piano',{object:piano,anchor:new THREE.Vector3(.02,1.78,.54),target:new THREE.Vector3(0,1.03,.27)});
  box(piano,2.81,1.81,.67,0,.94,-.075,'blue',.075);
  box(piano,2.90,.104,.79,0,1.89,-.035,'mist',.043);
  box(piano,2.63,.154,.64,0,1.263,.335,'blue',.039);
  for (const x of [-1.30,1.30]) {
    box(piano,.148,1.18,.81,x,.62,.275,'blue',.046);
    box(piano,.14,.061,.56,x,.075,.32,'oakDark',.020);
  }
  box(piano,2.48,.55,.054,0,1.61,.282,'#42668c',.035);
  box(piano,2.26,.081,.055,0,1.45,.32,'mist',.026);
  const pianoKeys=[];
  for(let i=0;i<16;i++) {
    const x=-1.135+i*.151;
    const key=box(piano,.141,.064,.402,x,1.365,.49,i%5===0?'white':'cream',.013,false);
    if(i>=3&&i<11) { key.material=key.material.clone(); pianoKeys.push(key); }
    if(i<15&&[0,1,3,4,5].includes(i%7)) box(piano,.091,.071,.255,x+.074,1.428,.418,'ink',.012,false);
  }
  for(const x of [-.17,0,.17]) box(piano,.068,.053,.25,x,.135,.49,'brass',.023);
  const stand=group(piano,0,1.965,.013);
  stand.rotation.x=-.18;
  box(stand,.72,.36,.052,0,.20,0,'oakDark',.026);
  box(stand,.60,.28,.023,0,.211,.042,'cream',.009,false);
  for(let n=0;n<7;n++) box(stand,.47,.008,.01,0,.13+n*.027,.057,'mist',.003,false);
  const stool=group(piano,0,0,1.26);
  furnitureLegs(stool,1.01,.68,.62,'blue');
  box(stool,1.10,.164,.76,0,.64,0,'rose',.073);
  return pianoKeys;
}

function sportsArea(room, hotspots) {
  const sports=group(room,-.82,.10,2.42);
  hotspots.set('sport',{object:sports,anchor:new THREE.Vector3(-.22,.70,.52),target:new THREE.Vector3(.13,.30,.23)});
  const pool=group(sports,-.18,0,0);
  pool.rotation.y=-.12;
  box(pool,2.02,.136,1.30,0,.075,0,'blue',.06);
  const water=standard('#79aeca',{roughness:.25,metalness:.12,transparent:true,opacity:.90});
  const plastic=standard('#accfe1',{roughness:.25,transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide});
  box(pool,1.82,.08,1.10,0,.206,0,water,.025,false).receiveShadow=true;
  for (const z of [-.611,.611]) box(pool,1.99,.25,.076,0,.238,z,plastic,.028,false);
  for (const x of [-.959,.959]) box(pool,.076,.25,1.25,x,.237,0,plastic,.027,false);
  for(const z of [-.235,.23]) {
    rod(pool,[-.863,.254,z],[.862,.254,z],.017,'cream');
    for(let i=0;i<15;i++) oval(pool,-.822+i*.117,.255,z,.041,.028,.027,i%3?'cream':'clay');
  }
  for (const x of [.48,.69]) {
    rod(pool,[x,.258,-.49],[x,.485,-.49],.018,'cream');
    rod(pool,[x,.485,-.49],[x,.47,-.665],.018,'cream');
  }
  for(const y of [.284,.352,.42]) rod(pool,[.479,y,-.489],[.69,y,-.489],.016,'cream');
  const mat=group(sports,2.69,0,.30);
  mat.rotation.y=-.30;
  box(mat,1.12,.072,2.09,0,.038,0,'blue',.035);
  box(mat,1.01,.018,1.98,0,.080,0,'mist',.008,false);
  for(let i=0;i<11;i++) box(mat,.91,.006,.014,0,.093,-.78+i*.156,'#7398bc',.002,false);
  const roll=cylinder(mat,.18,.18,1.12,0,.20,-.92,'mist',26);
  roll.rotation.z=Math.PI/2;
  for(let j=0;j<2;j++) {
    const dumbbell=group(sports,1.38+j*.29,.12,.79+j*.24);
    dumbbell.rotation.y=.57+j*.31;
    rod(dumbbell,[-.19,0,0],[.19,0,0],.039,'oakDark');
    for(const x of [-.19,.19]) {
      const end=cylinder(dumbbell,.101,.101,.079,x,0,0,'clay',6);
      end.rotation.z=Math.PI/2;
    }
  }
}

function extraDetails(room) {
  plant(room,4.72,.025,-3.06,1.20,'mist');
  plant(room,-4.49,.020,3.42,1.14,'clay');
  const matBasket=group(room,3.85,.01,-.96);
  cylinder(matBasket,.31,.26,.41,0,.215,0,'oakDark');
  cylinder(matBasket,.321,.32,.055,0,.433,0,'oak');
  for(let i=0;i<4;i++) cylinder(matBasket,.286+i*.009,.286+i*.009,.018,0,.10+i*.082,0,'oak');
  oval(matBasket,-.04,.451,0,.21,.09,.20,'rose');
  const clock=group(room,4.58,3.00,-3.965);
  const bezel=cylinder(clock,.36,.36,.088,0,0,0,'clay',40);
  const clockFace=cylinder(clock,.315,.315,.09,0,0,.020,'cream',40);
  bezel.rotation.x=clockFace.rotation.x=Math.PI/2;
  rod(clock,[0,0,.071],[-.088,.148,.073],.015,'blue');
  rod(clock,[0,0,.075],[.174,.043,.075],.015,'blue');
  oval(clock,0,0,.080,.029,.029,.012,'clay');
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    oval(clock,.263*Math.cos(a),.263*Math.sin(a),.070,.011,.011,.009,'blue');
  }
}


function floorShadow(scene) {
  const alpha = texture(256,256,(ctx,w,h)=>{
    const fade=ctx.createRadialGradient(w/2,h/2,w*.09,w/2,h/2,w*.50);
    fade.addColorStop(0,'#382b4dbf');
    fade.addColorStop(.42,'#382b4d62');
    fade.addColorStop(.72,'#382b4d22');
    fade.addColorStop(1,'#382b4d00');
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,w,h);
  });
  const blob=new THREE.MeshBasicMaterial({map:alpha,transparent:true,depthWrite:false,opacity:.54});
  const soft=mesh(scene,new THREE.PlaneGeometry(16,13),blob,.72,-.81,.71,false);
  soft.rotation.x=-Math.PI/2;
  const shadow=new THREE.ShadowMaterial({opacity:.17,depthWrite:false});
  const ground=mesh(scene,new THREE.PlaneGeometry(58,58),shadow,0,-.803,0,false);
  ground.rotation.x=-Math.PI/2;
  ground.receiveShadow=true;
  return {blob,shadow};
}

function makeLights(scene, compact) {
  const ambient=new THREE.HemisphereLight('#fff0de','#c9b2b4',2.05);
  const key=new THREE.DirectionalLight('#fff0d6',2.45);
  key.position.set(5.5,11,7);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:35});
  key.shadow.normalBias=.028;
  key.shadow.bias=-.00011;
  key.shadow.radius=4;
  const rim=new THREE.DirectionalLight('#afc8ed',.42);
  rim.position.set(-2.1,7,-6.5);
  const windowLight=new THREE.SpotLight('#94b4ff',0,13,Math.PI*.14,.90,2);
  windowLight.position.set(-1.68,3.25,-3.85);
  windowLight.target.position.set(-.47,.30,1.88);
  scene.add(ambient,key,rim,windowLight,windowLight.target);
  return {ambient,key,rim,windowLight};
}

/** Add a Rodin-exported GLB, for example room.loadCustomGlb('./models/cat.glb',
 * { position: [3.2, 3.76, -3.6], scale: 0.3, rotationY: Math.PI / 4 }).
 * Positions use room units. `parent` is optional for shelf- or object-relative placement.
 */
export async function loadCustomGlb(url, { parent = currentRoom?.root, position = [0,0,0], scale = 1, rotationY = 0 } = {}) {
  if (!parent) throw new Error('Create the room before loading a GLB, or supply a parent.');
  const {scene: model}=await new GLTFLoader().loadAsync(url);
  model.position.fromArray(position);
  model.scale.setScalar(scale);
  model.rotation.y=rotationY;
  model.traverse((child)=>{
    if(child.isMesh) child.castShadow=child.receiveShadow=true;
  });
  parent.add(model);
  currentRoom?.refreshShadows();
  return model;
}

export function createRoom(stage,{onSelect,onHover,onProject,onFailure} = {}) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 760px)');
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.03;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  stage.prepend(canvas);

  const scene=new THREE.Scene();
  const root=group(scene);
  const hotspots=new Map();
  const nightView=buildArchitecture(root);
  const {glowScreens,chair,shade,lampSurface,lampGlow,warmMini,cloud,cover}=deskArea(root,hotspots);
  const {record,toneArm,toneTilt}=recordArea(root,hotspots);
  const pianoKeys=pianoArea(root,hotspots);
  sportsArea(root,hotspots);
  extraDetails(root);
  const {blob,shadow}=floorShadow(scene);
  const {ambient,key,rim,windowLight}=makeLights(scene,mobile.matches);
  const hitBoxes=[];
  const hitMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});
  const bbox=new THREE.Box3();
  const bsize=new THREE.Vector3();
  const bcenter=new THREE.Vector3();
  for(const [id,item] of hotspots) {
    item.object.userData.hotspot=id;
    item.orbitOffset=new THREE.Vector3(...HOTSPOT_ANGLES[id]).setLength(CAMERA_OFFSET.length());
    // Capture resting points so a hover lift cannot move the selected camera target.
    item.target=item.object.localToWorld(item.target.clone());
    // Create a clean, generous invisible hit volume per hotspot for silky hover & click
    item.object.updateWorldMatrix(true,true);
    bbox.setFromObject(item.object);
    bbox.getSize(bsize);
    bbox.getCenter(bcenter);
    const pad=(id==='lamp'||id==='diorama')?.14:.10;
    const proxy=new THREE.Mesh(new THREE.BoxGeometry(bsize.x+pad*2,bsize.y+pad*2,bsize.z+pad*2),hitMat);
    proxy.position.copy(bcenter);
    proxy.userData.hotspot=id;
    scene.add(proxy);
    hitBoxes.push(proxy);
  }

  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  camera.position.copy(ROOM_TARGET).add(CAMERA_OFFSET);
  const controls=new OrbitControls(camera,canvas);
  controls.target.copy(ROOM_TARGET);
  controls.enableDamping=true;
  controls.dampingFactor=.092;
  controls.enablePan=false;
  controls.rotateSpeed=.52;
  controls.zoomSpeed=.65;
  controls.minPolarAngle=.81;
  controls.maxPolarAngle=1.30;
  controls.minAzimuthAngle=.35;
  controls.maxAzimuthAngle=1.08;
  controls.minZoom=.82;
  controls.maxZoom=1.28;
  controls.update();

  const pan=new THREE.Vector2();
  const panGoal=new THREE.Vector2();
  const targetGoal=ROOM_TARGET.clone();
  const targetDelta=new THREE.Vector3();
  const projection=new THREE.Vector3();
  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  let width=1;
  let height=1;
  let selected=null;
  let returning=false;
  let hovered=null;
  let press=null;
  let zoomGoal=1;
  const orbitOffset=CAMERA_OFFSET.clone();
  const orbitGoal=CAMERA_OFFSET.clone();
  let night=0;
  let mode=0;
  let recordState='idle';
  let speed=.22;
  let armProgress=0;
  let cloudWake=0;
  let deskWake=-Infinity;
  let lampNod=-Infinity;
  let running=true;
  let last=performance.now();
  const warmSky=new THREE.Color('#fff0de');
  const nightSky=new THREE.Color('#a9bde9');
  const warmGround=new THREE.Color('#c9b2b4');
  const nightGround=new THREE.Color('#574b73');
  const dayKey=new THREE.Color('#fff0d6');
  const nightKey=new THREE.Color('#8caed4');

  function frameGoal() {
    const small=mobile.matches;
    panGoal.set(selected ? (small ? 0 : -.39) : (small ? .005 : .17),
      selected ? (small ? .62 : .01) : (small ? .195 : .07));
  }

  function updateProjection() {
    const aspect=width/height;
    const v=Math.max(mobile.matches ? 8.25 : 8.20, (mobile.matches ? 7.18 : 7.6)/aspect);
    const h=v*aspect;
    const x=-pan.x*h/camera.zoom;
    const y=-pan.y*v/camera.zoom;
    camera.left=x-h;
    camera.right=x+h;
    camera.bottom=y-v;
    camera.top=y+v;
    camera.updateProjectionMatrix();
  }

  function resize() {
    width=Math.max(1,stage.clientWidth);
    height=Math.max(1,stage.clientHeight);
    renderer.setSize(width,height,false);
    frameGoal();
    updateProjection();
  }

  function focus(id) {
    id=id??null;
    if(id&&!hotspots.has(id))return;
    orbitOffset.copy(camera.position).sub(controls.target);
    if(id==='desk'&&selected!==id)deskWake=performance.now();
    selected=id;
    returning=!id;
    targetGoal.copy(id ? hotspots.get(id).target : ROOM_TARGET);
    orbitGoal.copy(id ? hotspots.get(id).orbitOffset : CAMERA_OFFSET);
    const close=id==='diorama'||id==='lamp';
    zoomGoal=id ? (mobile.matches ? (close?1.96:1.52) : (close?2.40:1.78)) : 1;
    controls.maxZoom=Math.max(zoomGoal,1.28);
    controls.enabled=false;
    frameGoal();
  }

  function setHover(id) {
    hovered=id;
    canvas.classList.toggle('pointing',Boolean(id));
  }

  function pick(event) {
    const bounds=canvas.getBoundingClientRect();
    pointer.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
    raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(hitBoxes,false);
    if(hits.length) {
      // Prioritize smaller tabletop items (lamp / diorama) when overlapping the desk volume
      for(const h of hits) {
        const hid=h.object.userData.hotspot;
        if(hid==='lamp'||hid==='diorama')return hid;
      }
      return hits[0].object.userData.hotspot;
    }
    return null;
  }

  canvas.addEventListener('pointerdown',(event)=>{
    if(event.button!==0 || !event.isPrimary) { press=null; return; }
    press={x:event.clientX,y:event.clientY,id:event.pointerId,moved:false};
  });
  canvas.addEventListener('pointermove',(event)=>{
    if(press&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>5) {
      press.moved=true;
      canvas.classList.add('dragging');
    }
    if(event.pointerType==='touch'||press?.moved)return;
    const id=pick(event);
    setHover(id);
    onHover?.(id,event);
  });
  canvas.addEventListener('pointerup',(event)=>{
    if(press?.id===event.pointerId&&!press.moved&&Math.hypot(event.clientX-press.x,event.clientY-press.y)<6) {
      const id=pick(event);
      if(id)onSelect?.(id);
    }
    press=null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointercancel',()=>{press=null;canvas.classList.remove('dragging');});
  canvas.addEventListener('pointerleave',()=>{setHover(null);onHover?.(null);});
  canvas.addEventListener('webglcontextlost',(event)=>{
    event.preventDefault();
    running=false;
    canvas.style.visibility='hidden';
    onFailure?.();
  });

  function lightState(screenPulse) {
    ambient.color.copy(warmSky).lerp(nightSky,night);
    ambient.groundColor.copy(warmGround).lerp(nightGround,night);
    ambient.intensity=THREE.MathUtils.lerp(1.82,.49,night);
    key.color.copy(dayKey).lerp(nightKey,night);
    key.intensity=THREE.MathUtils.lerp(2.54,.49,night);
    rim.intensity=THREE.MathUtils.lerp(.38,1.02,night);
    windowLight.intensity=18*night;
    lampGlow.intensity=13.2*night;
    lampSurface.emissiveIntensity=.10+2.5*night;
    warmMini.emissiveIntensity=.11+1.25*night;
    for(const screen of glowScreens) screen.emissiveIntensity=.55+1.28*night+screenPulse;
    nightView.opacity=night;
    blob.opacity=.62-.16*night;
    shadow.opacity=.18-.075*night;
  }

  function animateProps(now, dt, ease) {
    function move(object, key, value) {
      if(Math.abs(object[key]-value)>.0006)renderer.shadowMap.needsUpdate=true;
      object[key]=value;
    }

    move(chair.rotation,'y',THREE.MathUtils.lerp(chair.rotation.y,selected==='desk'&&!motion.matches?.38:-.20,ease));
    const playing=recordState==='playing';
    armProgress=motion.matches?Number(playing):THREE.MathUtils.clamp(armProgress+(playing?1:-1)*dt*2.3,0,1);
    const swing=THREE.MathUtils.smoothstep(armProgress,0,.72);
    const lower=THREE.MathUtils.smoothstep(armProgress,.38,1);
    move(toneArm.rotation,'y',-.60*swing);
    move(toneTilt.rotation,'x',-.17*(1-lower));

    const awakened=!motion.matches&&(selected==='diorama'||hovered==='diorama');
    cloudWake=THREE.MathUtils.lerp(cloudWake,Number(awakened),ease);
    cloud.position.y=(.025+.025*Math.sin(now*.0034))*cloudWake;
    move(cover.position,'y',.087*cloudWake);

    const phase=(now-lampNod)/240;
    const nod=!motion.matches&&phase<1?Math.sin(phase*Math.PI*2)*(1-phase):0;
    shade.rotation.x=.29*nod;
    shade.position.y=1.063+.12*nod;
  }

  function animate(now) {
    if(!running)return;
    requestAnimationFrame(animate);
    const dt=Math.min((now-last)/1000,.05);
    last=now;
    const ease=motion.matches?1:1-Math.exp(-7.2*dt);
    const lightEase=motion.matches?1:1-Math.exp(-4.6*dt);
    night=THREE.MathUtils.lerp(night,mode,lightEase);
    if(Math.abs(night-mode)<.0005)night=mode;
    const pulse=(now-deskWake)/760;
    lightState(!motion.matches&&selected==='desk'&&pulse<1?.38*Math.sin(Math.PI*pulse):0);
    animateProps(now,dt,ease);
    pan.lerp(panGoal,ease);
    if(selected||returning) {
      targetDelta.copy(targetGoal).sub(controls.target).multiplyScalar(ease);
      controls.target.add(targetDelta);
      // Keep the viewing radius while the offset sweeps around the subject.
      const radius=THREE.MathUtils.lerp(orbitOffset.length(),orbitGoal.length(),ease);
      orbitOffset.lerp(orbitGoal,ease).setLength(radius);
      camera.position.copy(controls.target).add(orbitOffset);
      camera.zoom=THREE.MathUtils.lerp(camera.zoom,zoomGoal,ease);
      camera.lookAt(controls.target);
      if(returning&&controls.target.distanceToSquared(targetGoal)<.00001&&Math.abs(camera.zoom-zoomGoal)<.001&&orbitOffset.distanceToSquared(orbitGoal)<.0001) {
        controls.target.copy(ROOM_TARGET);
        camera.position.copy(ROOM_TARGET).add(CAMERA_OFFSET);
        camera.zoom=1;
        // Flush any remaining orbit inertia before re-enabling drag controls.
        controls.enableDamping=false;
        controls.update();
        camera.position.copy(ROOM_TARGET).add(CAMERA_OFFSET);
        controls.enableDamping=true;
        controls.update();
        returning=false;
        controls.maxZoom=1.28;
        controls.enabled=true;
      }
    } else controls.update();
    updateProjection();
    const velocity=recordState==='playing'?1.42:recordState==='idle'?.22:0;
    speed=THREE.MathUtils.lerp(speed,velocity,ease);
    if(!motion.matches)record.rotation.y+=speed*dt;
    for(const key of pianoKeys) {
      const elapsed=Math.max(0,(key.userData.playUntil??0)-now);
      key.position.y=1.365-(elapsed?.037:0);
      key.material.color.set(elapsed?'#e6a4b4':key.userData.tint);
    }
    for(const [id,item] of hotspots) {
      const active=hovered===id&&!motion.matches;
      item.hoverMix=THREE.MathUtils.lerp(item.hoverMix,Number(active),ease);
      const rebound=Math.sin(Math.PI*item.hoverMix)*.016;
      const scale=1+.035*item.hoverMix+rebound;
      const next=item.restY+.075*item.hoverMix+rebound;
      item.object.position.y=next;
      item.object.scale.setScalar(scale);
    }
    renderer.render(scene,camera);
    for(const [id,item] of hotspots) {
      projection.copy(item.anchor);
      item.object.localToWorld(projection).project(camera);
      onProject?.(id,(projection.x+1)*width/2,(1-projection.y)*height/2,
        Math.abs(projection.x)<.96&&Math.abs(projection.y)<.93);
    }
  }

  for(const item of hotspots.values()) {
    item.restY=item.object.position.y;
    item.hoverMix=0;
  }
  for(const key of pianoKeys)key.userData.tint=key.material.color.getHex();
  resize();
  pan.copy(panGoal);
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(stage);
  requestAnimationFrame(animate);
  currentRoom={root,refreshShadows:()=>{renderer.shadowMap.needsUpdate=true;}};
  return {
    focus,setHover,
    setNight: (enabled)=>{
      const next=Number(Boolean(enabled));
      if(next!==mode)lampNod=performance.now();
      mode=next;
    },
    setRecordState: (state)=>{recordState=state;},
    playKey: (index)=>{if(pianoKeys[index])pianoKeys[index].userData.playUntil=performance.now()+160;},
    loadCustomGlb: (url, options)=>loadCustomGlb(url,{parent:root,...options}),
  };
}
