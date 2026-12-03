  (() => {
    'use strict';
    const TAU = Math.PI * 2;
    const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
    const mix = (a, b, t) => a + (b - a) * t;
    function seeded(seed) {
      return () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    }
    const card = document.getElementById('card');
    const greeting = document.getElementById('greeting');
    const viewport = window.visualViewport;
    const backdrop = document.getElementById('landscape');
    const aurora = document.getElementById('aurora');
    const scene = document.getElementById('scene');
    const ctx = scene.getContext('2d');
    const landscape = backdrop.getContext('2d', { alpha: false });
    const play = document.getElementById('play');
    const fullscreen = document.getElementById('fullscreen');
    const music = document.getElementById('music');
    const musicLabel = document.getElementById('music-label');
    const musicStatus = document.getElementById('music-status');
    const soundtrack = document.getElementById('soundtrack');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    if (!ctx || !landscape) return;

    function sprite(w, h, paint) {
      const layer = document.createElement('canvas');
      layer.width = w;
      layer.height = h;
      paint(layer.getContext('2d'), w, h);
      return layer;
    }

    // 一次生成极光纹理。不同颜色的曲线叠成半透明光幕，动画只移动外层画布。
    function makeAurora() {
      return sprite(680, 160, (c, w, h) => {
        const image = c.createImageData(w, h);
        const bands = [
          { y: .31, a: .105, f: 8.4, p: -1.8, s: .07, o: .56, rgb: [46, 204, 169], at: .15, spread: .19 },
          { y: .43, a: .123, f: 10.0, p: -.9, s: .086, o: .49, rgb: [110, 75, 228], at: .38, spread: .26 },
          { y: .39, a: .120, f: 11.8, p: -1.05, s: .118, o: .56, rgb: [199, 83, 168], at: .84, spread: .17 },
          { y: .58, a: .170, f: 9.9, p: .25, s: .123, o: .78, rgb: [45, 221, 180], at: .83, spread: .16 },
          { y: .69, a: .115, f: 8.0, p: 2.1, s: .100, o: .48, rgb: [34, 127, 231], at: .93, spread: .23 },
          { y: .23, a: .148, f: 7.0, p: -.7, s: .140, o: .24, rgb: [80, 133, 223], at: .47, spread: .39 }
        ];
        for (let ix = 0; ix < w; ix++) {
          const x = ix / (w - 1);
          const columns = bands.map(band => {
            const wave = x * band.f + band.p;
            const curve = band.y + Math.sin(wave) * band.a + Math.sin(2.1 * wave + .6) * .037;
            const folds = .73 + .13 * Math.sin(x * 105 + 5 * Math.sin(x * 17 + band.p))
              + .075 * Math.sin(x * 301 + band.p * 9) + .04 * Math.cos(x * 580);
            const envelope = Math.exp(-1.34 * ((x - band.at) / band.spread) ** 2);
            return { band, curve, opacity: band.o * envelope * folds };
          });
          for (let iy = 0; iy < h; iy++) {
            const y = iy / (h - 1);
            let r = 0, g = 0, b = 0, alpha = 0;
            const edge = Math.min(1, y * 9) * Math.min(1, (1 - y) * 7);
            for (const { band, curve, opacity } of columns) {
              const d = (y - curve) / band.s;
              const glow = .68 * Math.exp(-d * d * (d > 0 ? 7.8 : .60))
                + .2 * Math.exp(-d * d * (d > 0 ? 1.48 : .17));
              const weight = glow * opacity * edge;
              alpha += weight;
              r += band.rgb[0] * weight;
              g += band.rgb[1] * weight;
              b += band.rgb[2] * weight;
            }
            if (alpha < .002) continue;
            const i = (iy * w + ix) * 4;
            image.data[i] = r / alpha;
            image.data[i + 1] = g / alpha;
            image.data[i + 2] = b / alpha;
            image.data[i + 3] = 255 * (1 - Math.exp(-alpha * 1.55));
          }
        }
        c.putImageData(image, 0, 0);
      });
    }
    const auroraTexture = makeAurora();
    aurora.width = auroraTexture.width;
    aurora.height = auroraTexture.height;
    aurora.getContext('2d').drawImage(auroraTexture, 0, 0);

    const skyRandom = seeded(871);
    const skyStars = Array.from({ length: 355 }, () => ({
      x: skyRandom(), y: skyRandom(), size: .34 + 1.28 * skyRandom() ** 4,
      brightness: .09 + .54 * skyRandom() ** 2, tint: skyRandom()
    }));

    function drawRidge(c, w, horizon, unit, seed, front) {
      const random = seeded(seed);
      const peaks = [];
      const count = Math.ceil(w / (front ? 70 : 52)) + 2;
      const step = w / (count - 2);
      for (let i = 0; i < count; i++) {
        const x = (i - .5) * step + (random() - .5) * step * .49;
        const distance = Math.min(1, Math.abs(x - w / 2) / (w * .34)) ** .9;
        const y = horizon - (4 + random() * (front ? 27 : 42)) * unit * (.22 + distance * .78);
        peaks.push([x, y]);
      }
      c.beginPath();
      c.moveTo(-step, horizon + 7 * unit);
      for (const [x, y] of peaks) c.lineTo(x, y);
      c.lineTo(w + step, horizon + 7 * unit);
      c.closePath();
      c.fillStyle = front ? '#12293b' : '#192f43';
      c.fill();
      for (let i = 1; i < peaks.length - 1; i++) {
        const [x, y] = peaks[i];
        const [lx, ly] = peaks[i - 1];
        if (y > Math.min(ly, peaks[i + 1][1]) + 2 * unit) continue;
        const shadow = random();
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(mix(lx, x, .47), mix(ly, y, .53));
        c.lineTo(mix(lx, x, .5), horizon + 9 * unit);
        c.lineTo(x + (shadow - .56) * step * .55, horizon + 9 * unit);
        c.closePath();
        c.fillStyle = front ? `rgba(45,82,107,${.30 + shadow * .23})` : `rgba(75,111,142,${.11 + shadow * .21})`;
        c.fill();
      }
    }

    function wash(c, x, y, rx, ry, middle, edge) {
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, middle);
      gradient.addColorStop(.42, edge);
      gradient.addColorStop(1, 'transparent');
      c.fillStyle = gradient;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }

    let width, height, unit, center, starY, baseY, ratio;
    let greetingSpace, ringStretch = 1;
    function paintLandscape() {
      const c = landscape;
      const horizon = starY + 310 * unit;
      const sky = c.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#030611');
      sky.addColorStop(.39, '#050a18');
      sky.addColorStop(clamp(horizon / height, .4, .83), '#11243a');
      sky.addColorStop(1, '#040914');
      c.fillStyle = sky;
      c.fillRect(0, 0, width, height);
      wash(c, center, horizon - 18 * unit, width * .58, 140 * unit, '#294e713f', '#1e3e5d2b');
      for (const star of skyStars) {
        const y = horizon * star.y;
        c.globalAlpha = star.brightness;
        c.fillStyle = star.tint < .35 ? '#a0c8ff' : '#deedff';
        c.fillRect(star.x * width, y, star.size, star.size);
      }
      c.globalAlpha = 1;
      drawRidge(c, width, horizon, unit, 42, false);
      drawRidge(c, width, horizon + 9 * unit, unit, 325, true);

      const ice = c.createLinearGradient(0, horizon + 8 * unit, 0, height);
      ice.addColorStop(0, '#102638');
      ice.addColorStop(.2, '#0b1b2c');
      ice.addColorStop(.58, '#0a1526');
      ice.addColorStop(1, '#040710');
      c.fillStyle = ice;
      c.fillRect(0, horizon + 8 * unit, width, height - horizon);
      c.save();
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = .32;
      c.translate(0, horizon + 14 * unit);
      c.scale(1, -1);
      c.drawImage(auroraTexture, -width * .04, -(height - horizon) * 1.05, width * 1.08, (height - horizon) * .96);
      c.restore();
      wash(c, center, baseY + 12 * unit, width * .47, 76 * unit, '#649dd430', '#21466b28');
      wash(c, center, baseY - 1 * unit, 172 * unit, 38 * unit, '#aacef330', '#579bc62c');

      const random = seeded(153);
      for (let i = 0; i < 470; i++) {
        const depth = random() ** 1.85;
        const x = random() * width;
        const y = horizon + 12 * unit + depth * (height - horizon);
        const length = .6 + random() * (7 + 60 * depth ** 2) * unit;
        c.fillStyle = `rgba(113,169,212,${(1 - depth * .7) * random() * .063})`;
        c.fillRect(x, y, length, .45 + random() * depth);
      }
      const vignette = c.createRadialGradient(center, height * .46, Math.min(width, height) * .22,
        center, height * .46, Math.max(width, height) * .7);
      vignette.addColorStop(0, 'transparent');
      vignette.addColorStop(1, '#02040cda');
      c.fillStyle = vignette;
      c.fillRect(0, 0, width, height);
    }

    // 每层松枝的角度和长度各不相同，霜点随所附着的松枝一起旋转。
    const layers = [[60, 22], [110, 51], [157, 75], [204, 100], [252, 123], [301, 145], [350, 170], [389, 193]];
    const frostColors = ['#203e60', '#365a7d', '#537b9b', '#759fc2', '#a6ccef', '#c9e4ff', '#edf8ff'];
    const frost = frostColors.map(() => []);
    const crystals = [];
    const ornaments = [];
    const random = seeded(4871);
    function addFrost(x, y, z, brightness) {
      const grade = clamp(Math.floor(brightness * frost.length), 0, frost.length - 1);
      const point = { x, y, z, size: .65 + random() ** 2.7 * 1.45 };
      frost[grade].push(point);
      if (grade > 3 && random() < .034) crystals.push({ ...point, phase: random() * TAU });
    }
    for (let i = 0; i < 1350; i++) {
      const y = 28 + random() ** .8 * 391;
      const radius = .49 * (y - 12) * random() ** .57;
      const angle = random() * TAU;
      addFrost(Math.cos(angle) * radius, y, Math.sin(angle) * radius, .04 + random() ** 1.8 * .58);
    }
    for (const [index, [y, radius]] of layers.entries()) {
      const branches = 11 + index * 3;
      for (let j = 0; j < branches; j++) {
        const angle = TAU * (j + .8 * random()) / branches + index * 1.27;
        const dx = Math.cos(angle);
        const dz = Math.sin(angle);
        const tip = radius * (.77 + random() * .28);
        const level = y + (random() - .5) * (index < 2 ? 16 : 24);
        const pitch = 15 + random() * (index < 2 ? 14 : 23);
        const spread = 4 + radius * (.047 + .065 * random());
        const flecks = 36 + index * 2;
        for (let k = 0; k < flecks; k++) {
          const along = .16 + random() * .84;
          const side = (random() + random() - 1) * spread * (1.24 - along * .57);
          const rise = (random() + random() - 1) * (18 - along * 9);
          const r = tip * along;
          const heightOnBranch = level + pitch * (along - .56) + rise;
          const brightness = .12 + random() ** 1.43 * .68 + .10 * along - .09 * Math.max(0, rise) / 14;
          addFrost(dx * r - dz * side, heightOnBranch, dz * r + dx * side, brightness);
        }
        if (index > 0 && (j + index) % (index < 3 ? 5 : 6) === 0) {
          ornaments.push({ x: dx * tip * .92, z: dz * tip * .92, y: level + pitch * .40,
            kind: (j + index * 2) % 4, size: (.82 + index * .059) * (.82 + random() * .30), phase: random() * TAU });
        }
      }
    }
    for (let i = 0; i < 470; i++) {
      const y = 17 + random() * 66;
      const radial = random() ** .61 * (3 + (y - 17) * .36);
      const a = random() * TAU;
      addFrost(Math.cos(a) * radial, y, Math.sin(a) * radial, .21 + random() ** 1.5 * .65);
    }

    const goldBell = sprite(44, 54, c => {
      c.translate(22, 24);
      c.strokeStyle = '#f1db9e';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, -23); c.quadraticCurveTo(-3, -16, 0, -12); c.stroke();
      const fill = c.createLinearGradient(-15, -5, 17, 6);
      fill.addColorStop(0, '#574733'); fill.addColorStop(.33, '#f9d785');
      fill.addColorStop(.56, '#99734a'); fill.addColorStop(.80, '#deb176'); fill.addColorStop(1, '#463947');
      c.beginPath();
      c.moveTo(-2, -13); c.bezierCurveTo(-12, -13, -9, -2, -16, 11);
      c.quadraticCurveTo(0, 16, 16, 11); c.bezierCurveTo(8, -1, 12, -13, 2, -13);
      c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = '#ffe1a3'; c.stroke();
      c.beginPath(); c.ellipse(0, 12, 15, 3.6, 0, 0, TAU); c.fillStyle = '#654633'; c.fill(); c.stroke();
      c.beginPath(); c.arc(-1, 16, 2.5, 0, TAU); c.fillStyle = '#ffd68a'; c.fill();
      c.beginPath(); c.moveTo(-4, -9); c.quadraticCurveTo(-7, -4, -7, 4); c.strokeStyle = '#fff1c7bb'; c.stroke();
    });
    function bauble(colors) {
      return sprite(40, 52, c => {
        c.translate(20, 27);
        c.strokeStyle = '#e5c69b'; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(0, -26); c.lineTo(0, -11); c.stroke();
        c.fillStyle = '#c9a878'; c.fillRect(-3, -13, 6, 4);
        const fill = c.createRadialGradient(-4, -4, .6, .8, 2.1, 14.5);
        [0, .35, .69, 1].forEach((at, i) => fill.addColorStop(at, colors[i]));
        c.beginPath(); c.arc(0, 2, 12.2, 0, TAU); c.fillStyle = fill; c.fill();
        c.strokeStyle = colors[1] + '80'; c.lineWidth = .75; c.stroke();
        c.fillStyle = '#fff3d7c9';
        c.beginPath(); c.ellipse(-4, -3, 1.3, 2.35, .62, 0, TAU); c.fill();
      });
    }
    const ornamentArt = [goldBell, bauble(['#ffdac4', '#ee6860', '#a3293e', '#43152a']),
      bauble(['#fff7b9', '#eabe60', '#a87837', '#4c3430']), bauble(['#dbffec', '#77d5b3', '#317b66', '#193847'])];

    const halo = sprite(64, 64, c => {
      const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      glow.addColorStop(0, '#e4f5ffef'); glow.addColorStop(.15, '#bbdcffb8');
      glow.addColorStop(.34, '#89b7fa56'); glow.addColorStop(.66, '#6199f213'); glow.addColorStop(1, '#6199f200');
      c.fillStyle = glow; c.fillRect(0, 0, 64, 64);
    });
    function glowAt(x, y, radius, alpha) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(halo, x - radius, y - radius, radius * 2, radius * 2);
    }
    const starArt = sprite(132, 120, c => {
      c.translate(66, 60);
      const rays = [[0, 65, .84], [Math.PI / 2, 52, .75], [Math.PI / 4, 27, .53], [-Math.PI / 4, 31, .58]];
      for (const [angle, length, alpha] of rays) {
        c.save();
        c.rotate(angle);
        c.globalAlpha = alpha;
        const ray = c.createLinearGradient(-length, 0, length, 0);
        ray.addColorStop(0, '#a7d3ff00'); ray.addColorStop(.38, '#b8deff4a');
        ray.addColorStop(.5, '#f5fcff'); ray.addColorStop(.62, '#b8deff4a'); ray.addColorStop(1, '#a7d3ff00');
        c.fillStyle = ray;
        c.beginPath();
        c.moveTo(-length, 0); c.lineTo(0, -1.15); c.lineTo(length, 0); c.lineTo(0, 1.15);
        c.fill();
        c.restore();
      }
      c.rotate(.085);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 - Math.PI / 2;
        const size = [27, 18, 23, 17, 23, 16, 21, 18][i];
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(0, 0); c.lineTo(Math.cos(a) * size, Math.sin(a) * size);
          c.lineTo(Math.cos(a + side * Math.PI / 8) * 6.1, Math.sin(a + side * Math.PI / 8) * 6.1);
          c.closePath();
          c.fillStyle = side < 0 ? '#f5fcff' : '#a7c8e6'; c.fill();
        }
      }
      c.fillStyle = '#fff'; c.fillRect(-2, -2, 4, 4);
    });
    function drawStar(time, x, y, size, flash) {
      const pulse = .87 + .13 * Math.sin(time * 2.2);
      glowAt(x, y, (64 + 36 * flash) * size, clamp(pulse * .76 + flash, 0, 1));
      glowAt(x, y, 21 * size, .88);
      ctx.globalAlpha = .92 + pulse * .08;
      ctx.drawImage(starArt, x - 66 * size, y - 60 * size, 132 * size, 120 * size);
      ctx.globalAlpha = 1;
    }

    const ringRandom = seeded(702);
    const iceRings = [143, 210, 274, 330, 405].map((radius, index) => ({
      radius, alpha: [1, .91, .62, .33, .19][index], dots: Array.from({ length: 235 + index * 49 }, () => {
        const a = ringRandom() * TAU;
        const r = radius + (ringRandom() + ringRandom() - 1) * (6 + index * 3);
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, size: .42 + ringRandom() ** 2.4 * 1.55 };
      })
    }));
    function drawRings(time, progress, openingTime) {
      const angle = time * .08 + .37;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      ctx.save();
      ctx.translate(0, 420);
      ctx.scale(ringStretch, 1);
      for (const [index, { radius, alpha, dots }] of iceRings.entries()) {
        const opacity = index === 0 ? smoothstep(.55, 1.4, openingTime)
          : smoothstep(.04 + index * .09, .31 + index * .12, progress);
        if (opacity === 0) continue;
        ctx.strokeStyle = '#9bd3ff'; ctx.lineWidth = 1.1;
        ctx.globalAlpha = .11 * alpha * opacity;
        ctx.beginPath(); ctx.ellipse(0, 0, radius, radius * .118, -.012, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#b0d8ff';
        ctx.globalAlpha = .41 * alpha * opacity;
        for (const { x, z, size } of dots) {
          const rx = x * ca - z * sa;
          const rz = z * ca + x * sa;
          ctx.fillRect(rx, rz * .118 - rx * .011, size, size * .72);
        }
        const arc = .14 + .35 * Math.sin(time * .16 + radius);
        ctx.globalAlpha = .18 * alpha * opacity;
        ctx.lineWidth = 1.45;
        ctx.beginPath(); ctx.ellipse(0, 0, radius, radius * .118, -.012, arc, arc + .68); ctx.stroke();
      }
      ctx.restore();
    }

    function smoothstep(start, end, value) {
      const t = clamp((value - start) / (end - start), 0, 1);
      return t * t * (3 - 2 * t);
    }

    const ribbon = [];
    const ribbonSparks = [];
    const ribbonRandom = seeded(251);
    const ribbonSegments = 448;
    for (let i = 0; i <= ribbonSegments; i++) {
      const t = i / ribbonSegments;
      const phase = t * TAU * 6.35 + .78;
      const radius = 12 + 188 * t ** 1.04 + 2.6 * Math.sin(phase * .32);
      ribbon.push({ x: radius * Math.cos(phase), z: radius * Math.sin(phase), y: 44 + 370 * t,
        radius, fade: smoothstep(0, .074, t) * smoothstep(0, .079, 1 - t) });
    }
    for (let i = 0; i <= 365; i++) {
      const sparkle = ribbonRandom();
      if (sparkle >= .84) {
        ribbonSparks.push({ index: Math.round(i * ribbonSegments / 365), size: 4 + sparkle * 5, phase: i * .7 });
      }
    }
    function project(p, ca, sa) {
      const x = p.x * ca - p.z * sa;
      const z = p.z * ca + p.x * sa;
      const perspective = 1 + z * .00047;
      return { x: x * perspective, y: p.y + z * .121, z, perspective };
    }
    const ribbonScreen = ribbon.map(p => ({ x: 0, y: 0, nx: 0, ny: 0, light: 0, fade: p.fade }));
    const ribbonHead = { x: 0, y: 0, nx: 0, ny: 0, light: 0, fade: 0 };
    let firstRibbonPoint = ribbonSegments;
    function traceRibbon(angle, progress) {
      // 只投影已画出的区段，并保留前方相邻点来计算端点法线。
      const index = (1 - progress) * ribbonSegments;
      firstRibbonPoint = Math.ceil(index);
      const ca = Math.cos(angle), sa = Math.sin(angle);
      projectRibbon(ca, sa, Math.floor(index));
      const prior = ribbonScreen[Math.floor(index)];
      const next = ribbonScreen[firstRibbonPoint];
      const fraction = index % 1;
      ribbonHead.x = mix(prior.x, next.x, fraction);
      ribbonHead.y = mix(prior.y, next.y, fraction);
      ribbonHead.nx = mix(prior.nx, next.nx, fraction);
      ribbonHead.ny = mix(prior.ny, next.ny, fraction);
      ribbonHead.light = mix(prior.light, next.light, fraction);
      ribbonHead.fade = mix(prior.fade, next.fade, fraction);
    }
    function projectRibbon(ca, sa, headIndex) {
      for (let i = Math.max(0, headIndex - 1); i < ribbon.length; i++) {
        const p = ribbon[i];
        const x = p.x * ca - p.z * sa;
        const z = p.z * ca + p.x * sa;
        const screen = ribbonScreen[i];
        screen.x = x * (1 + z * .00047);
        screen.y = p.y + z * .121;
        // 侧面转向正面时，让高光逐渐变强。
        screen.light = p.fade * smoothstep(-.21, .73, z / p.radius);
      }
      for (let i = headIndex; i < ribbonScreen.length; i++) {
        const before = ribbonScreen[Math.max(0, i - 1)];
        const after = ribbonScreen[Math.min(ribbonScreen.length - 1, i + 1)];
        const dx = after.x - before.x;
        const dy = after.y - before.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const inverse = 1 / Math.max(length, 1e-6);
        ribbonScreen[i].nx = -dy * inverse;
        ribbonScreen[i].ny = dx * inverse;
      }
    }

    // 两边沿同一条曲线的法线展开，线宽和亮度随深度连续变化。
    function fillRibbonBand(halfWidth, color, alpha, highlight) {
      const headWidth = halfWidth * (highlight ? ribbonHead.light : ribbonHead.fade);
      ctx.beginPath();
      ctx.moveTo(ribbonHead.x + ribbonHead.nx * headWidth, ribbonHead.y + ribbonHead.ny * headWidth);
      for (let i = firstRibbonPoint; i < ribbonScreen.length; i++) {
        const p = ribbonScreen[i];
        const offset = halfWidth * (highlight ? p.light : p.fade);
        ctx.lineTo(p.x + p.nx * offset, p.y + p.ny * offset);
      }
      for (let i = ribbonScreen.length - 1; i >= firstRibbonPoint; i--) {
        const p = ribbonScreen[i];
        const offset = halfWidth * (highlight ? p.light : p.fade);
        ctx.lineTo(p.x - p.nx * offset, p.y - p.ny * offset);
      }
      ctx.lineTo(ribbonHead.x - ribbonHead.nx * headWidth, ribbonHead.y - ribbonHead.ny * headWidth);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fill();
    }
    function prismInk(time) {
      const gradient = ctx.createLinearGradient(0, 42, 0, 433);
      for (let i = 0; i <= 4; i++) gradient.addColorStop(i / 4, 'hsl(' + (time * 49 + i * 72) % 360 + ' 87% 78%)');
      return gradient;
    }
    function drawRibbon(front, time, spectrum) {
      const [rim, line, core] = activeTheme.ink;
      const light = settings.glow;
      if (front) {
        fillRibbonBand(3.95, spectrum || rim, .116 * light, true);
        fillRibbonBand(1.46, spectrum || line, .39 * light, true);
        fillRibbonBand(.46, core, Math.min(1, .82 * light), true);
        ctx.fillStyle = '#e6f3ff';
        for (const { index, size, phase } of ribbonSparks) {
          const p = ribbonScreen[index];
          if (index < firstRibbonPoint || p.light <= 0) continue;
          const lit = firstRibbonPoint === 0 ? 1 : smoothstep(0, 9, index - firstRibbonPoint);
          const intensity = (.42 + .27 * Math.sin(phase + time * 2.5)) * p.light * lit;
          glowAt(p.x, p.y, size, intensity);
          ctx.globalAlpha = .60 * intensity;
          ctx.fillRect(p.x - .8, p.y - .8, 1.6, 1.6);
        }
      } else {
        fillRibbonBand(1.8, spectrum || (settings.theme === 'ice' ? '#85bdff' : rim), .13 * light, false);
        fillRibbonBand(.41, spectrum || (settings.theme === 'ice' ? '#e3f2ff' : core), .35 * light, false);
      }
      ctx.globalAlpha = 1;
    }

    function drawRibbonWake(strength) {
      if (strength <= 0 || firstRibbonPoint >= ribbonSegments) return;
      const start = firstRibbonPoint;
      const end = Math.min(start + 40, ribbonSegments);
      // 在正在画的末端加一道贴合轨迹、越往后越细的短光尾。
      ctx.beginPath();
      ctx.moveTo(ribbonHead.x + ribbonHead.nx, ribbonHead.y + ribbonHead.ny);
      for (let i = start; i <= end; i++) {
        const { x, y, nx, ny } = ribbonScreen[i];
        const w = (end - i) / 40;
        ctx.lineTo(x + nx * w, y + ny * w);
      }
      for (let i = end; i >= start; i--) {
        const { x, y, nx, ny } = ribbonScreen[i];
        const w = (end - i) / 40;
        ctx.lineTo(x - nx * w, y - ny * w);
      }
      ctx.lineTo(ribbonHead.x - ribbonHead.nx, ribbonHead.y - ribbonHead.ny);
      ctx.closePath();
      ctx.fillStyle = settings.theme === 'ice' ? '#d8efff' : activeTheme.ink[2];
      ctx.globalAlpha = Math.min(1, .78 * strength * settings.glow);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    function drawFrost(ca, sa, time, revealY) {
      // 按色彩批绘雪点，每帧只算一次树身的旋转角。
      ctx.globalAlpha = .76;
      for (let group = 0; group < frost.length; group++) {
        const points = frost[group];
        ctx.fillStyle = activeTheme.frost[group];
        for (let i = 0; i < points.length; i += particleStep) {
          const p = points[i];
          if (p.y <= revealY) continue;
          const emergence = Math.min(1, (p.y - revealY) / 42);
          const x = p.x * ca - p.z * sa;
          const z = p.z * ca + p.x * sa;
          const perspective = 1 + z * .00047;
          const size = p.size * perspective * emergence;
          ctx.fillRect(x * perspective - size * .5, p.y + z * .121, size, size * .80);
        }
      }
      for (const crystal of crystals) {
        const emergence = smoothstep(revealY, revealY + 46, crystal.y);
        if (emergence === 0) continue;
        const p = project(crystal, ca, sa);
        const near = clamp((p.z + 26) / 50, 0, 1);
        const light = (.28 + .44 * Math.sin(time * 2.35 + crystal.phase)) * near * emergence;
        if (light <= 0) continue;
        glowAt(p.x, p.y, 4 + crystal.size * 3.7, light);
        ctx.fillStyle = '#f1fbff'; ctx.globalAlpha = light;
        ctx.fillRect(p.x - .85, p.y - .85, 1.7, 1.7);
      }
      ctx.globalAlpha = 1;
    }

    function drawOrnaments(ca, sa, time, front, bornAt) {
      for (const ornament of ornaments) {
        const delay = .48 * clamp(1 - ornament.y / 410, 0, 1);
        const opacity = smoothstep(delay, delay + .62, bornAt);
        if (opacity === 0) continue;
        const { x, y, z, perspective } = project(ornament, ca, sa);
        if ((z >= 0) !== front) continue;
        const scale = ornament.size * perspective;
        const sway = Math.sin(2.1 * time + ornament.phase) * .07;
        const art = ornamentArt[ornament.kind];
        const w = art.width * .48 * scale;
        const h = art.height * .48 * scale;
        ctx.save();
        ctx.globalAlpha = opacity * (.56 + .4 * clamp(z / 44, -.79, 1));
        ctx.translate(x, y);
        ctx.rotate(sway);
        ctx.drawImage(art, -w / 2, 0, w, h);
        ctx.restore();
      }
    }

    const snowRandom = seeded(357);
    const snow = Array.from({ length: 116 }, () => ({
      x: snowRandom(), y: snowRandom(), size: .57 + snowRandom() ** 2 * 2.2,
      pace: .011 + snowRandom() * .044, sway: snowRandom() * TAU, opacity: .11 + snowRandom() * .46
    }));
    function drawSnow(time) {
      ctx.fillStyle = '#deefff';
      const pad = 24;
      const count = Math.round(snow.length * settings.snow);
      for (let i = 0; i < count; i++) {
        const flake = snow[i];
        const x = flake.x * (width + pad * 2) - pad + Math.sin(time * .49 + flake.sway) * (10 + flake.size * 5);
        const y = ((flake.y + time * flake.pace) % 1) * (height + pad * 2) - pad;
        ctx.globalAlpha = flake.opacity;
        if (flake.size > 1.9) {
          ctx.drawImage(halo, x - flake.size * 2, y - flake.size * 2, flake.size * 4, flake.size * 4);
        } else {
          ctx.fillRect(x, y, flake.size, flake.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    const sparks = [];
    const sparkRandom = seeded(1337);
    function addSparks(x, y) {
      for (let i = 0; i < 30; i++) {
        const a = sparkRandom() * TAU;
        const speed = 10 + sparkRandom() * 96;
        sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 23,
          life: .54 + sparkRandom() * .71, start: time, size: .7 + sparkRandom() * 2.1 });
      }
      if (sparks.length > 150) sparks.splice(0, sparks.length - 150);
    }
    function drawSparks(time) {
      ctx.fillStyle = '#f5fbff';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const age = time - s.start;
        if (age >= s.life) { sparks.splice(i, 1); continue; }
        const x = s.x + s.vx * age;
        const y = s.y + s.vy * age + 37 * age * age;
        const fade = (1 - age / s.life) ** 1.4;
        glowAt(x, y, 3 + s.size * 2.2, fade);
        ctx.globalAlpha = fade;
        ctx.fillRect(x, y, s.size, s.size);
      }
      ctx.globalAlpha = 1;
    }

    const treeGlow = sprite(398, 144, c => {
      wash(c, 199, 72, 199, 72, '#89b8ea1a', '#5e91c317');
    });
    const traceStart = 1.67;
    const traceEnd = 7.24;
    const crownEnd = 7.95;
    const openingEnd = 9.35;
    // 让星星从树底中央接入，第一圈先往左掠过冰面。
    const ribbonPhaseOffset = -Math.PI / 2 - (TAU * 6.35 + .78) - .14 - traceStart * .48;
    let openingTime = reducedMotion.matches ? openingEnd : 0;
    let greetingOpacity = 0;
    let time = 0, angle = .14, targetAngle = angle;
    let last = 0, frameId = null, paused = reducedMotion.matches;
    let slowFrames = 0, particleStep = 1;
    let resizePending = false, rotationPending = false;
    let drag = null;
    const byId = id => document.getElementById(id);
    const studio = byId('studio');
    const studioTitle = byId('studio-title');
    const studioBody = byId('studio-body');
    const studioTools = byId('studio-tools');
    const panels = [...studio.querySelectorAll('[data-panel]')];
    const panelTitles = { photos: '拍立得暗房', letter: '冬夜信笺', gift: '星愿礼盒', light: '光影工坊' };
    const storageKey = 'aurora-christmas-studio-v1';
    function loadStudio() {
      try { return JSON.parse(localStorage.getItem(storageKey)) || {}; }
      catch { return {}; }
    }
    const stored = loadStudio();
    const maxPhotos = 6;
    const photos = [];
    let selectedPhoto = null;
    const filmTones = ['natural', 'warm', 'silver'];
    const letter = {
      to: typeof stored.letter?.to === 'string' ? stored.letter.to.slice(0, 30) : '',
      message: typeof stored.letter?.message === 'string' ? stored.letter.message.slice(0, 180) : '',
      from: typeof stored.letter?.from === 'string' ? stored.letter.from.slice(0, 30) : '',
      photo: typeof stored.letter?.photo === 'string' ? stored.letter.photo : ''
    };
    const themes = {
      ice: { name: '极光冰蓝', hue: 0, ink: ['#76bbff', '#9bccff', '#edf8ff'], frost: frostColors },
      teal: { name: '松林流萤', hue: -40, ink: ['#3ad7b6', '#85ebce', '#edfff6'], frost: ['#164b52', '#2a6766', '#3b9590', '#56b6a9', '#81d9bc', '#b6efdb', '#e6fff3'] },
      gold: { name: '金铃暖冬', hue: -161, ink: ['#f1a54a', '#ffcc83', '#fff5d7'], frost: ['#59412b', '#775239', '#9d7850', '#bd9b64', '#e1ba7b', '#fae0ae', '#fffae6'] },
      rose: { name: '莓雪晚霞', hue: 104, ink: ['#f27aa8', '#ffb9d1', '#fff0f8'], frost: ['#542d54', '#79446c', '#9e5c86', '#c07ba4', '#df9ec1', '#fac4df', '#ffecf7'] },
      violet: { name: '紫雾星穹', hue: 48, ink: ['#a58afa', '#d5b3ff', '#f9efff'], frost: ['#382859', '#533d77', '#715396', '#9176b6', '#b6a0d5', '#dac6f5', '#f4eaff'] },
      prism: { name: '五色流光', hue: 8, ink: ['#78dfc4', '#bac9ff', '#fff5e9'], frost: frostColors }
    };
    const defaults = { theme: 'ice', glow: 1, aurora: 1, snow: 1, tempo: 1 };
    const settings = { ...defaults };
    if (Object.hasOwn(themes, stored.settings?.theme)) settings.theme = stored.settings.theme;
    const sliders = [...studio.querySelectorAll('[data-setting]')];
    for (const range of sliders) {
      const value = stored.settings?.[range.dataset.setting];
      if (typeof value === 'number' && Number.isFinite(value)) settings[range.dataset.setting] = clamp(value, +range.min, +range.max);
    }
    let activeTheme = themes[settings.theme];
    function saveStudio(status) {
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          photos: photosReady ? photos.map(({ id, src, caption, tone, hung }) => ({ id, src, caption, tone, hung })) : stored.photos,
          letter, settings
        }));
      } catch {
        if (status) status.textContent = '浏览器存储不可用，本次修改将在页面关闭后清除。';
      }
    }
    // 跨面板的所有改动只从本机读取和保存。大图仅在导入或导出时解码、绘制。
    function readImage(src) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
      });
    }
    function coverImage(c, image, x, y, w, h) {
      const iw = image.width, ih = image.height;
      const scale = Math.max(w / iw, h / ih);
      const sw = w / scale, sh = h / scale;
      c.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
    }
    function textLines(c, text, maxWidth) {
      const lines = [];
      for (const paragraph of text.split('\n')) {
        let line = '';
        for (const character of paragraph) {
          if (line && c.measureText(line + character).width > maxWidth) {
            lines.push(line.trimEnd());
            line = '';
          }
          line += character;
        }
        lines.push(line.trimEnd());
      }
      return lines;
    }
    function paintPhoto(c, photo, x, y, width, height, fit) {
      const supportsFilter = 'filter' in c;
      c.save();
      if (supportsFilter && photo.tone !== 'natural') c.filter = photo.tone === 'silver'
        ? 'grayscale(1) contrast(1.08)' : 'sepia(.24) saturate(1.16)';
      if (fit) {
        const scale = Math.min(width / photo.image.width, height / photo.image.height);
        const w = photo.image.width * scale, h = photo.image.height * scale;
        c.drawImage(photo.image, x + (width - w) / 2, y + (height - h) / 2, w, h);
      } else {
        coverImage(c, photo.image, x, y, width, height);
      }
      if (!supportsFilter && photo.tone !== 'natural') {
        c.globalCompositeOperation = photo.tone === 'silver' ? 'saturation' : 'soft-light';
        c.fillStyle = photo.tone === 'silver' ? '#aaa' : '#d5a26780';
        c.fillRect(x, y, width, height);
      }
      c.restore();
    }
    function drawPolaroid(surface, photo) {
      const c = surface.getContext('2d');
      const w = surface.width, h = surface.height, inset = Math.round(w * .063);
      const side = w - 2 * inset;
      c.clearRect(0, 0, w, h);
      const paper = c.createLinearGradient(0, 0, w, h);
      paper.addColorStop(0, '#fff6e9');
      paper.addColorStop(1, '#dccaBD');
      c.fillStyle = paper; c.fillRect(0, 0, w, h);
      c.lineWidth = w * .004;
      c.strokeStyle = '#97796564'; c.strokeRect(inset * .45, inset * .45, w - inset * .9, h - inset * .9);
      c.save();
      c.beginPath(); c.roundRect(inset, inset, side, side, w * .012); c.clip();
      c.fillStyle = '#202035'; c.fillRect(inset, inset, side, side);
      paintPhoto(c, photo, inset, inset, side, side, true);
      c.restore();
      const start = inset + side + (h - inset - side) * .36;
      const fontSize = Math.round(w * .042);
      if (photo.caption.trim()) {
        c.fillStyle = '#493744'; c.font = `${fontSize}px Georgia, "Songti SC", SimSun, serif`;
        textLines(c, photo.caption, side).slice(0, 2).forEach((line, i) => c.fillText(line, inset, start + fontSize * i * 1.16));
      } else {
        c.textAlign = 'center'; c.font = `${fontSize}px Georgia, serif`; c.fillStyle = '#866957';
        c.fillText('✧', w / 2, start + fontSize * .34);
        c.textAlign = 'start';
      }
    }
    function drawPhotoOrnament(surface, photo) {
      const c = surface.getContext('2d');
      c.clearRect(0, 0, surface.width, surface.height);
      c.strokeStyle = '#d8b782c7'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(48, 4); c.bezierCurveTo(33, 14, 66, 30, 48, 44); c.stroke();
      c.fillStyle = '#edce97'; c.beginPath(); c.arc(48, 5, 4, 0, TAU); c.fill();
      c.strokeStyle = '#f5d499'; c.lineWidth = 3.5;
      c.beginPath(); c.ellipse(48, 41, 8, 9, 0, 0, TAU); c.stroke();
      const rim = c.createLinearGradient(10, 48, 84, 152);
      rim.addColorStop(0, '#c4b5e6'); rim.addColorStop(.3, '#534868'); rim.addColorStop(.68, '#2a283f'); rim.addColorStop(1, '#a394c2');
      c.beginPath(); c.roundRect(5, 47, 86, 100, [33, 33, 31, 31]);
      c.fillStyle = rim; c.fill(); c.strokeStyle = '#d8c3e49c'; c.lineWidth = 2; c.stroke();
      c.save();
      c.beginPath(); c.roundRect(13, 55, 70, 79, [27, 27, 25, 25]); c.clip();
      paintPhoto(c, photo, 13, 55, 70, 79, false);
      const glass = c.createLinearGradient(17, 56, 81, 133);
      glass.addColorStop(0, '#e4d2ff3b'); glass.addColorStop(.37, '#a4a4e800'); glass.addColorStop(1, '#14142f69');
      c.fillStyle = glass; c.fillRect(13, 55, 70, 79);
      c.restore();
      c.beginPath(); c.roundRect(13, 55, 70, 79, [27, 27, 25, 25]);
      c.lineWidth = 2; c.strokeStyle = '#1a1a30a6'; c.stroke();
      c.fillStyle = '#e9cfa2'; c.beginPath(); c.moveTo(48, 136); c.lineTo(52, 140); c.lineTo(48, 144); c.lineTo(44, 140); c.fill();
    }
    function preparePhoto(photo) {
      photo.art = sprite(96, 152, c => drawPhotoOrnament(c.canvas, photo));
      return photo;
    }
    const photoPreview = byId('photo-preview');
    const photoState = byId('photo-state');
    const photoEditor = byId('photo-editor');
    const photoPreviewCopy = byId('photo-preview-copy');
    const photoCaption = byId('photo-caption');
    const photoFilter = byId('photo-filter');
    const photoStatus = byId('photo-status');
    const photoFiles = byId('photo-files');
    const photoPicks = byId('photo-picks');
    const photoHang = byId('photo-hang');
    const photoSave = byId('photo-save');
    const photoRemove = byId('photo-remove');
    let importing = false;
    let photosReady = false;
    let saveTimer = 0;
    function queueSave(status) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { saveTimer = 0; saveStudio(status); }, 300);
    }
    function refreshPhotos(rebuild = true) {
      byId('photo-count').textContent = `${photos.length} / ${maxPhotos} 张`;
      byId('photo-empty').hidden = Boolean(selectedPhoto);
      photoPreview.hidden = !selectedPhoto;
      photoEditor.hidden = !selectedPhoto;
      photoPreviewCopy.hidden = Boolean(selectedPhoto);
      for (const control of [photoCaption, photoFilter, photoHang, photoSave, photoRemove]) control.disabled = !selectedPhoto;
      photoFiles.disabled = !photosReady || importing || photos.length >= maxPhotos;
      photoCaption.value = selectedPhoto?.caption || '';
      photoFilter.value = selectedPhoto?.tone || 'natural';
      photoHang.textContent = selectedPhoto?.hung ? '从树上取下' : '挂到树上';
      photoState.dataset.hung = String(Boolean(selectedPhoto?.hung));
      photoState.textContent = !selectedPhoto ? '' : selectedPhoto.hung ? '已挂在树上' : '仅保存在相册';
      if (selectedPhoto && studio.open && studio.dataset.active === 'photos') drawPolaroid(photoPreview, selectedPhoto);
      if (!rebuild) {
        for (const [index, button] of [...photoPicks.children].entries()) updatePhotoPick(button, photos[index], index);
        return;
      }
      photoPicks.replaceChildren();
      for (const [index, photo] of photos.entries()) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.photoId = photo.id;
        updatePhotoPick(button, photo, index);
        const thumbnail = document.createElement('img');
        thumbnail.src = photo.src;
        thumbnail.alt = '';
        button.append(thumbnail);
        photoPicks.append(button);
      }
    }
    function updatePhotoPick(button, photo, index) {
      button.dataset.hung = String(photo.hung);
      button.setAttribute('aria-label', `照片 ${index + 1}，${photo.hung ? '已挂在树上' : '仅保存在相册'}`);
      button.setAttribute('aria-pressed', String(photo === selectedPhoto));
    }
    function selectPhoto(photo) {
      selectedPhoto = photo;
      refreshPhotos(false);
    }
    photoPicks.addEventListener('click', event => {
      const id = event.target.closest('button')?.dataset.photoId;
      const photo = photos.find(item => item.id === id);
      if (photo) selectPhoto(photo);
    });
    async function importPhoto(file) {
      if (file.type && !file.type.startsWith('image/')) throw new Error('Unsupported image');
      const url = URL.createObjectURL(file);
      try {
        const original = await readImage(url);
        const scale = Math.min(1, 960 / Math.max(original.width, original.height));
        const image = sprite(Math.max(1, Math.round(original.width * scale)), Math.max(1, Math.round(original.height * scale)), c => {
          c.fillStyle = '#f8efdc'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
          c.drawImage(original, 0, 0, c.canvas.width, c.canvas.height);
        });
        const src = image.toDataURL('image/jpeg', .82);
        const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
        return preparePhoto({ id, src, image, caption: '', tone: 'natural', hung: true });
      } finally { URL.revokeObjectURL(url); }
    }
    photoFiles.addEventListener('change', async () => {
      if (!photosReady || importing) return;
      const files = [...photoFiles.files];
      photoFiles.value = '';
      if (!files.length) return;
      importing = true;
      refreshPhotos(false);
      photoStatus.textContent = '正在冲印照片…';
      const batch = files.slice(0, maxPhotos - photos.length);
      let added = 0;
      for (const file of batch) {
        try {
          selectedPhoto = await importPhoto(file);
          photos.push(selectedPhoto);
          added++;
        } catch { /* 保留同批次中浏览器能够解码的照片 */ }
      }
      importing = false;
      refreshPhotos();
      const skipped = files.length - added;
      photoStatus.textContent = added ? `已挂上 ${added} 张照片。${skipped ? `有 ${skipped} 张未导入。` : ''}`
        : '没有可导入的照片，请试试 JPG、PNG 或 WebP。';
      saveStudio(photoStatus);
      requestSceneDraw();
    });
    for (const control of [photoCaption, photoFilter]) control.addEventListener('input', () => {
      if (!selectedPhoto) return;
      selectedPhoto.caption = photoCaption.value;
      if (selectedPhoto.tone !== photoFilter.value) {
        selectedPhoto.tone = photoFilter.value;
        drawPhotoOrnament(selectedPhoto.art, selectedPhoto);
        if (selectedPhoto.hung) requestSceneDraw();
      }
      drawPolaroid(photoPreview, selectedPhoto);
      queueSave(photoStatus);
    });
    photoHang.addEventListener('click', () => {
      if (!selectedPhoto) return;
      selectedPhoto.hung = !selectedPhoto.hung;
      photoStatus.textContent = selectedPhoto.hung ? '已挂到树上。' : '已从树上取下，照片仍在暗房。';
      refreshPhotos(false);
      saveStudio(photoStatus);
      requestSceneDraw();
    });
    photoRemove.addEventListener('click', () => {
      if (!selectedPhoto) return;
      const index = photos.indexOf(selectedPhoto);
      if (letter.photo === selectedPhoto.id) letter.photo = '';
      photos.splice(index, 1);
      selectedPhoto = photos[Math.min(index, photos.length - 1)] || null;
      refreshPhotos();
      photoStatus.textContent = '已移除照片。';
      saveStudio(photoStatus);
      requestSceneDraw();
    });
    function exportPNG(canvas, name, status) {
      canvas.toBlob(blob => {
        if (!blob) { status.textContent = '导出失败，请重试。'; return; }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
        status.textContent = '已生成 PNG。';
      }, 'image/png');
    }
    photoSave.addEventListener('click', () => {
      if (!selectedPhoto) return;
      const image = document.createElement('canvas');
      image.width = 900;
      image.height = 1076;
      drawPolaroid(image, selectedPhoto);
      exportPNG(image, '冬夜拍立得.png', photoStatus);
    });
    async function restorePhotos() {
      refreshPhotos();
      const saved = Array.isArray(stored.photos) ? stored.photos.slice(0, maxPhotos) : [];
      const restored = await Promise.allSettled(saved.filter(item => typeof item?.id === 'string' && /^data:image\/jpeg;base64,/.test(item.src)).map(async item => {
        const image = await readImage(item.src);
        return preparePhoto({ id: item.id, src: item.src, image,
          caption: typeof item.caption === 'string' ? item.caption.slice(0, 44) : '',
          tone: filmTones.includes(item.tone) ? item.tone : 'natural', hung: item.hung !== false });
      }));
      photos.push(...restored.filter(result => result.status === 'fulfilled').map(result => result.value));
      photosReady = true;
      selectedPhoto = photos[0] || null;
      refreshPhotos();
      refreshLetterImages();
      requestSceneDraw();
    }

    const letterUnseal = byId('letter-unseal');
    const letterOpen = byId('letter-open');
    const letterActions = byId('letter-actions');
    const letterImage = byId('letter-image');
    const letterPhoto = byId('letter-photo');
    const letterStatus = byId('letter-status');
    const letterInputs = { to: byId('letter-to'), message: byId('letter-message'), from: byId('letter-from') };
    function setSeal(open) {
      letterUnseal.hidden = open;
      letterOpen.hidden = !open;
      letterActions.hidden = !open;
      studio.classList.toggle('letter-sealed', !open);
    }
    function refreshLetterPhoto() {
      const photo = photos.find(item => item.id === letter.photo);
      letterPhoto.hidden = !photo;
      if (photo) drawPolaroid(letterPhoto, photo);
    }
    function refreshLetterImages() {
      const choices = [new Option('不附照片', '')];
      photos.forEach((photo, i) => choices.push(new Option(photo.caption.trim() || `照片 ${i + 1}`, photo.id)));
      letterImage.replaceChildren(...choices);
      letterImage.value = choices.some(option => option.value === letter.photo) ? letter.photo : '';
      refreshLetterPhoto();
    }
    letterUnseal.addEventListener('click', () => { setSeal(true); letterOpen.focus({ preventScroll: true }); });
    byId('letter-seal').addEventListener('click', () => { setSeal(false); letterUnseal.focus(); });
    for (const [key, input] of Object.entries(letterInputs)) {
      input.value = letter[key];
      input.addEventListener('input', () => { letter[key] = input.value; queueSave(letterStatus); });
    }
    letterImage.addEventListener('change', () => {
      letter.photo = letterImage.value;
      refreshLetterPhoto();
      saveStudio(letterStatus);
    });
    byId('letter-save').addEventListener('click', () => {
      const photo = photos.find(item => item.id === letter.photo);
      const w = photo ? 1320 : 900;
      const h = 1050;
      const image = sprite(w, h, c => {
        const paper = c.createLinearGradient(0, 0, w, h);
        paper.addColorStop(0, '#fff8df'); paper.addColorStop(1, '#e5d7b7');
        c.fillStyle = paper; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#b7a17c'; c.lineWidth = 3; c.strokeRect(38, 38, w - 76, h - 76);
        if (photo) {
          c.save(); c.translate(276, 510); c.rotate(-.045);
          c.shadowColor = '#5843293c'; c.shadowBlur = 32; c.shadowOffsetY = 12;
          const print = document.createElement('canvas');
          print.width = 360;
          print.height = 430;
          drawPolaroid(print, photo);
          c.drawImage(print, -180, -215);
          c.restore();
        }
        const left = photo ? 537 : 116;
        const textWidth = w - left - 100;
        c.fillStyle = '#5e4936'; c.font = '600 58px Georgia, "Songti SC", SimSun, serif';
        c.fillText('冬夜来信', left, 176);
        c.font = '31px Georgia, "Songti SC", SimSun, serif';
        c.fillText(`致 ${letter.to.trim() || '亲爱的你'}`, left, 260, textWidth);
        c.font = '32px Georgia, "Songti SC", SimSun, serif';
        const lines = textLines(c, letter.message.trim() || '愿你圣诞快乐，平安如愿。', textWidth);
        const lineHeight = Math.min(50, 525 / Math.max(1, lines.length));
        if (lineHeight < 32) c.font = `${Math.max(12, lineHeight * .8)}px Georgia, "Songti SC", SimSun, serif`;
        lines.forEach((line, i) => c.fillText(line, left, 334 + lineHeight * i));
        c.textAlign = 'right'; c.font = '29px Georgia, "Songti SC", SimSun, serif';
        c.fillText(letter.from.trim() || '冬夜寄信人', w - 100, 940, textWidth);
      });
      exportPNG(image, '冬夜信笺.png', letterStatus);
    });

    const themePicks = byId('theme-picks');
    for (const [key, theme] of Object.entries(themes)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.theme = key;
      const label = document.createElement('span');
      label.textContent = theme.name;
      button.append(label);
      button.style.setProperty('--swatch', theme.ink[1]);
      themePicks.append(button);
    }
    function miniatureTree(theme, key) {
      return sprite(184, 100, c => {
        const w = c.canvas.width, h = c.canvas.height;
        const random = seeded(492);
        const sky = c.createLinearGradient(0, 0, w, h);
        sky.addColorStop(0, '#101022'); sky.addColorStop(1, '#090d1b');
        c.fillStyle = sky; c.fillRect(0, 0, w, h);
        const auroraLight = c.createLinearGradient(9, 0, 164, 77);
        auroraLight.addColorStop(0, '#ffffff00'); auroraLight.addColorStop(.36, theme.ink[0] + '8c');
        auroraLight.addColorStop(.68, (key === 'prism' ? '#e18db6' : theme.ink[1]) + '6e');
        auroraLight.addColorStop(1, '#ffffff00');
        c.strokeStyle = auroraLight; c.lineWidth = 9;
        c.beginPath(); c.moveTo(-8, 50); c.bezierCurveTo(50, 34, 62, -7, 119, 26);
        c.bezierCurveTo(144, 43, 162, 47, 195, 27); c.stroke();
        for (let i = 0; i < 34; i++) {
          c.fillStyle = theme.ink[2] + (i % 4 ? '75' : 'bf');
          c.fillRect(random() * w, random() * h, 1.15, 1.15);
        }
        c.fillStyle = '#17172c';
        c.beginPath(); c.moveTo(0, 80); c.lineTo(26, 65); c.lineTo(55, 81);
        c.lineTo(84, 68); c.lineTo(120, 84); c.lineTo(157, 67); c.lineTo(184, 77);
        c.lineTo(184, 100); c.lineTo(0, 100); c.fill();
        for (let i = 0; i < 214; i++) {
          const height = random() * 65, radius = height * .53;
          c.fillStyle = theme.frost[2 + i % 5];
          c.fillRect(92 + (random() * 2 - 1) * radius, 20 + height, .8 + random() * 1.35, 1);
        }
        c.strokeStyle = theme.ink[2]; c.lineWidth = 1;
        c.beginPath();
        for (let i = 0; i <= 100; i++) {
          const t = i / 100;
          const x = 92 + t * 34 * Math.sin(t * TAU * 4.3);
          const y = 20 + t * 65 + t * 4 * Math.cos(t * TAU * 4.3);
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = theme.ink[2]; c.beginPath();
        c.moveTo(92, 12); c.lineTo(94, 18); c.lineTo(100, 20); c.lineTo(94, 22);
        c.lineTo(92, 28); c.lineTo(90, 22); c.lineTo(84, 20); c.lineTo(90, 18); c.fill();
      });
    }
    let swatchesReady = false;
    function prepareThemeSwatches() {
      if (swatchesReady) return;
      swatchesReady = true;
      for (const button of themePicks.children) {
        const key = button.dataset.theme;
        const swatch = miniatureTree(themes[key], key);
        swatch.className = 'theme-swatch';
        swatch.setAttribute('aria-hidden', 'true');
        button.prepend(swatch);
      }
    }
    function updateLight() {
      activeTheme = themes[settings.theme];
      aurora.style.visibility = settings.aurora ? '' : 'hidden';
      aurora.style.filter = settings.aurora === 1 && activeTheme.hue === 0 ? ''
        : `hue-rotate(${activeTheme.hue}deg) brightness(${settings.aurora})`;
      for (const button of themePicks.children) button.setAttribute('aria-pressed', String(button.dataset.theme === settings.theme));
      studio.style.setProperty('--active-light', activeTheme.ink[1]);
      for (const range of sliders) {
        range.value = settings[range.dataset.setting];
        const percentage = `${Math.round(Number(range.value) * 100)}%`;
        const fill = (Number(range.value) - Number(range.min)) / (Number(range.max) - Number(range.min));
        range.style.setProperty('--fill', `${fill * 100}%`);
        range.nextElementSibling.textContent = percentage;
        range.setAttribute('aria-valuetext', percentage);
      }
      requestSceneDraw();
    }
    themePicks.addEventListener('click', event => {
      const key = event.target.closest('button')?.dataset.theme;
      if (!Object.hasOwn(themes, key)) return;
      settings.theme = key;
      updateLight();
      saveStudio();
    });
    for (const range of sliders) range.addEventListener('input', () => {
      settings[range.dataset.setting] = Number(range.value);
      updateLight();
      queueSave();
    });
    byId('light-reset').addEventListener('click', () => {
      Object.assign(settings, defaults);
      updateLight();
      saveStudio();
    });
    function requestSceneDraw() {
      rotationPending = true;
      queueFrame();
    }

    function makeGiftArt([light, dark, ribbon]) {
      return sprite(180, 170, c => {
        const box = c.createLinearGradient(32, 63, 146, 151);
        box.addColorStop(0, light); box.addColorStop(1, dark);
        c.fillStyle = '#100a1880'; c.beginPath(); c.ellipse(90, 149, 57, 8, 0, 0, TAU); c.fill();
        c.fillStyle = box; c.beginPath(); c.roundRect(35, 65, 110, 80, 7); c.fill();
        c.strokeStyle = '#ffecbc69'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = '#0003'; c.fillRect(36, 79, 108, 8);
        c.fillStyle = ribbon; c.fillRect(83, 78, 14, 66); c.fillRect(36, 105, 108, 8);
        c.fillStyle = '#fff6db5e'; c.fillRect(85, 78, 3, 65);
        c.fillStyle = box; c.beginPath(); c.roundRect(28, 56, 124, 24, 6); c.fill(); c.stroke();
        c.fillStyle = ribbon; c.fillRect(82, 57, 16, 23);
        c.strokeStyle = '#fff0c3'; c.lineWidth = 3.7;
        c.beginPath(); c.moveTo(90, 57); c.bezierCurveTo(80, 19, 39, 18, 55, 42);
        c.bezierCurveTo(63, 52, 81, 57, 90, 57); c.bezierCurveTo(96, 21, 139, 16, 125, 39);
        c.bezierCurveTo(119, 49, 103, 58, 90, 57); c.stroke();
        c.strokeStyle = ribbon; c.lineWidth = 2.8;
        c.beginPath(); c.moveTo(90, 55); c.quadraticCurveTo(73, 61, 69, 88);
        c.moveTo(90, 55); c.quadraticCurveTo(111, 60, 115, 86); c.stroke();
        c.fillStyle = '#fff3d7'; c.beginPath(); c.arc(90, 56, 5, 0, TAU); c.fill();
      });
    }
    const gifts = [
      { title: '金铃礼盒', message: '愿忙碌的日子里，总有片刻留给自己。', ink: ['#d18591', '#80374f', '#f8d6a4'], y: 360, angle: .1, radius: 160 },
      { title: '星光礼盒', message: '愿你惦念的人平安，也有人惦念着你。', ink: ['#91cbe0', '#327496', '#f6dfad'], y: 320, angle: 2.35, radius: 143 },
      { title: '松雪礼盒', message: '愿明年的今天，你会喜欢现在的生活。', ink: ['#99ceb3', '#3b796c', '#f6dda1'], y: 377, angle: 4.25, radius: 166 }
    ].map(gift => ({ ...gift, x: Math.cos(gift.angle) * gift.radius, z: Math.sin(gift.angle) * gift.radius,
      art: makeGiftArt(gift.ink) }));
    // 相框从树冠往下错落铺开。半径略收，边缘留给丝带和原有挂饰。
    const photoSlots = [[107, .85], [146, 3.35], [189, 1.65], [233, 4.24], [275, .28], [307, 5.18]].map(([y, a]) => {
      const radius = y * .40;
      return { y, x: Math.cos(a) * radius, z: Math.sin(a) * radius };
    });
    const decorationHits = [];
    function drawStudioDecorations(ca, sa, front, opacity) {
      if (opacity <= 0) return;
      for (const [index, gift] of gifts.entries()) {
        const p = project(gift, ca, sa);
        if ((p.z >= 0) !== front) continue;
        const size = 43 * p.perspective;
        const depth = smoothstep(-102, 74, p.z);
        ctx.globalAlpha = opacity * (.35 + .61 * depth);
        ctx.drawImage(gift.art, p.x - size / 2, p.y - size / 2, size, size * 170 / 180);
        if (opacity > .4 && depth > .24) decorationHits.push({ gift: index, x: p.x, y: p.y, w: size * .36, h: size * .35 });
      }
      for (let index = 0; index < photos.length; index++) {
        const photo = photos[index];
        if (!photo.hung) continue;
        const p = project(photoSlots[index], ca, sa);
        if ((p.z >= 0) !== front) continue;
        const depth = smoothstep(-82, 66, p.z);
        const w = (24 + 4 * depth) * p.perspective;
        const h = w * 152 / 96;
        const lean = (index % 2 === 0 ? -.075 : .075) + Math.sin(time * 1.6 + index) * .027;
        ctx.save();
        ctx.globalAlpha = opacity * (.36 + .64 * depth);
        ctx.translate(p.x, p.y);
        ctx.rotate(lean);
        ctx.drawImage(photo.art, -w / 2, -h * .03, w, h);
        ctx.restore();
        if (opacity > .4 && depth > .24) decorationHits.push({ photo, x: p.x - h * .61 * Math.sin(lean),
          y: p.y + h * .61, w: w * .45, h: h * .33 });
      }
      ctx.globalAlpha = 1;
    }
    function findDecoration(clientX, clientY) {
      if (card.classList.contains('clean')) return;
      const x = (clientX - center) / unit;
      const y = (clientY - starY) / unit;
      for (let i = decorationHits.length - 1; i >= 0; i--) {
        const hit = decorationHits[i];
        if (Math.abs(x - hit.x) <= Math.max(hit.w, 16 / unit) && Math.abs(y - hit.y) <= Math.max(hit.h, 16 / unit)) return hit;
      }
    }

    let giftIndex = 0;
    let wishStart = null;
    const wish = byId('wish');
    const giftHero = byId('gift-hero');
    const giftPreview = byId('gift-preview');
    const giftContext = giftPreview.getContext('2d');
    function selectGift(index, point) {
      giftIndex = index;
      wishStart = point;
      const gift = gifts[index];
      byId('gift-message').textContent = gift.message;
      giftHero.style.setProperty('--gift-halo', gift.ink[0] + '50');
      giftContext.clearRect(0, 0, giftPreview.width, giftPreview.height);
      giftContext.drawImage(gift.art, 0, 0);
      if (studio.open && studio.dataset.active === 'gift') studioTitle.textContent = gifts[index].title;
    }
    let panelTrigger = null;
    function openStudio(panel, trigger) {
      if (studio.open) return;
      panelTrigger?.setAttribute('aria-expanded', 'false');
      panelTrigger = trigger;
      studio.dataset.active = panel;
      studio.classList.remove('letter-sealed');
      byId('panel-icon').className = 'studio-icon ' + ({ photos: 'photo', letter: 'mail', gift: 'gift', light: 'light' })[panel];
      studioTitle.textContent = panel === 'gift' ? gifts[giftIndex].title : panelTitles[panel];
      for (const section of panels) section.hidden = section.dataset.panel !== panel;
      if (panel === 'letter') { setSeal(false); refreshLetterImages(); }
      if (panel === 'light') prepareThemeSwatches();
      if (panel === 'gift') wish.value = '';
      studio.showModal();
      if (panel === 'photos') refreshPhotos(false);
      studioBody.scrollTop = 0;
      panelTrigger?.setAttribute('aria-expanded', 'true');
      studioTitle.focus({ preventScroll: true });
      syncPlayback();
    }
    studioTools.addEventListener('click', event => {
      const trigger = event.target.closest('button[data-open]');
      if (!trigger) return;
      if (trigger.dataset.open === 'gift') selectGift(giftIndex, null);
      openStudio(trigger.dataset.open, trigger);
    });
    byId('studio-close').addEventListener('click', () => studio.close());
    studio.addEventListener('click', event => {
      if (event.target !== studio) return;
      const rect = studio.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) studio.close();
    });
    studio.addEventListener('close', () => {
      if (studio.open) return;
      panelTrigger?.setAttribute('aria-expanded', 'false');
      panelTrigger?.focus({ preventScroll: true });
      panelTrigger = null;
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; saveStudio(); }
      syncPlayback();
    });
    window.addEventListener('pagehide', () => {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; saveStudio(); }
    });
    function setClean(clean) {
      card.classList.toggle('clean', clean);
      studioTools.hidden = clean;
      byId('exit-clean').hidden = !clean;
      byId(clean ? 'exit-clean' : 'clean').focus({ preventScroll: true });
    }
    byId('clean').addEventListener('click', () => setClean(true));
    byId('exit-clean').addEventListener('click', () => setClean(false));
    byId('gift-next').addEventListener('click', () => selectGift((giftIndex + 1) % gifts.length, null));

    const effectRandom = seeded(3721);
    const bursts = [];
    const lanterns = [];
    const emberColors = ['#f8e0ad', '#91efda', '#f4a6cb', '#a7bdff'];
    const lanternArt = sprite(52, 65, c => {
      const light = c.createRadialGradient(26, 40, 2, 26, 35, 23);
      light.addColorStop(0, '#fff9cc'); light.addColorStop(.53, '#ffd390'); light.addColorStop(1, '#cf674f');
      c.fillStyle = light; c.beginPath(); c.moveTo(13, 22);
      c.quadraticCurveTo(26, 11, 39, 22); c.quadraticCurveTo(45, 39, 35, 51);
      c.lineTo(17, 51); c.quadraticCurveTo(7, 39, 13, 22); c.fill();
      c.strokeStyle = '#ffefc4b0'; c.beginPath(); c.ellipse(26, 51, 9, 2.4, 0, 0, TAU); c.stroke();
    });
    let toastTimer = 0;
    function tellScene(text) {
      const toast = byId('scene-toast');
      toast.textContent = text;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.textContent = ''; }, 4200);
    }
    function runEffects() {
      if (reducedMotion.matches) return false;
      paused = false;
      syncPlayback();
      return true;
    }
    byId('wish-form').addEventListener('submit', event => {
      event.preventDefault();
      const words = wish.value.trim() || '愿这个冬天有好事发生';
      const x = wishStart ? (center + wishStart.x * unit) / width : .52;
      const y = wishStart ? (starY + wishStart.y * unit) / height : baseY / height;
      studio.close();
      if (runEffects()) {
        lanterns.push({ x, y, start: time, sway: effectRandom() * TAU });
        if (lanterns.length > 4) lanterns.shift();
      }
      tellScene(words);
    });
    function addFirework(x, y, color, delay) {
      const dots = Array.from({ length: 65 }, () => {
        const a = effectRandom() * TAU;
        const radius = 12 + 74 * Math.sqrt(effectRandom());
        return { x: Math.cos(a) * radius, y: Math.sin(a) * radius, size: 1.1 + effectRandom() * 1.6 };
      });
      bursts.push({ x, y, start: time + delay, color, dots });
      if (bursts.length > 6) bursts.shift();
    }
    byId('fireworks').addEventListener('click', () => {
      studio.close();
      if (!runEffects()) { tellScene('圣诞快乐 ✦'); return; }
      addFirework(.24, .25, 1, .06);
      addFirework(.77, .23, 2, .32);
      addFirework(.35, .17, 0, .72);
    });
    function drawFestiveEffects() {
      const scale = clamp(Math.min(width, height) / 550, .53, 1.28);
      for (let i = bursts.length - 1; i >= 0; i--) {
        const firework = bursts[i];
        const age = time - firework.start;
        if (age < 0) continue;
        if (age >= 1.8) { bursts.splice(i, 1); continue; }
        const x = width * firework.x, y = height * firework.y;
        const spread = scale * (1 - Math.exp(-age * 3));
        const fall = age * age * 17 * scale;
        const fade = (1 - age / 1.8) ** 1.45;
        ctx.fillStyle = emberColors[firework.color];
        ctx.globalAlpha = fade;
        for (const dot of firework.dots) {
          const px = x + dot.x * spread, py = y + dot.y * spread + fall;
          ctx.fillRect(px, py, dot.size * scale, dot.size * scale);
        }
        glowAt(x, y + fall, 40 * scale, .52 * fade);
      }
      for (let i = lanterns.length - 1; i >= 0; i--) {
        const lantern = lanterns[i];
        const age = time - lantern.start;
        if (age >= 4) { lanterns.splice(i, 1); continue; }
        const x = clamp(lantern.x * width + Math.sin(age * 2 + lantern.sway) * age * 7, 20, width - 20);
        const y = height * (lantern.y - ((age / 4) ** .85) * .59);
        const size = (1 - age * .13) * clamp(scale, .72, 1.1);
        const opacity = 1 - smoothstep(2.85, 4, age);
        glowAt(x, y, 37 * size, opacity * .78);
        ctx.globalAlpha = opacity;
        ctx.drawImage(lanternArt, x - 26 * size, y - 33 * size, 52 * size, 65 * size);
      }
      ctx.globalAlpha = 1;
    }
    byId('replay').addEventListener('click', () => {
      studio.close();
      openingTime = 0;
      time = 0;
      angle = .14;
      targetAngle = angle;
      last = 0;
      sparks.length = bursts.length = lanterns.length = 0;
      paused = false;
      syncPlayback();
    });

    function draw() {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width + 1, height + 1);
      ctx.save();
      ctx.translate(center, starY);
      ctx.scale(unit, unit);
      const travel = clamp((openingTime - traceStart) / (traceEnd - traceStart), 0, 1);
      const progress = mix(travel, smoothstep(0, 1, travel), .20);
      const crown = smoothstep(traceEnd, crownEnd, openingTime);
      decorationHits.length = 0;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const ribbonAngle = angle + ribbonPhaseOffset + time * .15;
      traceRibbon(ribbonAngle, progress);
      if (openingTime > .55) drawRings(time, progress, openingTime);
      if (progress > 0) {
        const revealY = mix(435, 44, progress) - 80 * crown;
        const decorationTime = openingTime - 8.15;
        const appearance = smoothstep(.1, .75, decorationTime);
        const spectrum = settings.theme === 'prism' ? prismInk(time) : null;
        ctx.globalAlpha = Math.min(1, smoothstep(0, .36, progress) * settings.glow);
        ctx.drawImage(treeGlow, -199, 299);
        drawRibbon(false, time, spectrum);
        drawOrnaments(ca, sa, time, false, decorationTime);
        drawStudioDecorations(ca, sa, false, appearance);
        drawFrost(ca, sa, time, revealY);
        drawRibbon(true, time, spectrum);
        drawOrnaments(ca, sa, time, true, decorationTime);
        drawStudioDecorations(ca, sa, true, appearance);
        drawRibbonWake(smoothstep(0, .045, progress) * (1 - crown));
      }
      if (openingTime < traceStart) {
        const approach = smoothstep(.57, traceStart, openingTime);
        const x = mix(-35 + 32 * Math.sin(openingTime * 2.1), ribbonHead.x, approach);
        const y = mix(296 - 14 * Math.sin(openingTime * 2.8), ribbonHead.y, approach);
        drawStar(time, x, y, mix(1.08, .60, approach), 0);
      } else {
        const flash = .25 * smoothstep(7.72, crownEnd, openingTime) * (1 - smoothstep(crownEnd, 8.48, openingTime));
        drawStar(time, ribbonHead.x * (1 - crown), ribbonHead.y * (1 - crown), mix(.60, 1, crown), flash);
      }
      const caption = smoothstep(8.52, openingEnd, openingTime);
      if (caption !== greetingOpacity) {
        greetingOpacity = caption;
        greeting.style.opacity = caption;
      }
      ctx.restore();
      drawSnow(time);
      drawSparks(time);
      if (bursts.length || lanterns.length) drawFestiveEffects();
    }
    function fitGreeting() {
      // 实测当前设备字体的宽度，包含斜体变换增加的空间。
      const textWidth = greeting.offsetWidth + Math.tan(Math.PI / 18) * greeting.offsetHeight;
      if (!textWidth || !greetingSpace) return;
      const scale = Math.min(1, greetingSpace / textWidth);
      greeting.style.setProperty('--greeting-scale', scale);
    }
    function fit() {
      resizePending = false;
      // 微信等内嵌浏览器的可视高度可能因顶部和底部工具栏变化。
      if (viewport && viewport.height > 0 && Math.abs(viewport.scale - 1) < .02) {
        card.style.setProperty('--visible-height', `${Math.floor(viewport.height)}px`);
      } else {
        card.style.removeProperty('--visible-height');
      }
      width = card.clientWidth;
      height = card.clientHeight;
      if (!width || !height) return;
      const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(card);
      const left = parseFloat(paddingLeft);
      const top = parseFloat(paddingTop);
      const usableWidth = Math.max(1, width - left - parseFloat(paddingRight));
      const usableHeight = Math.max(1, height - top - parseFloat(paddingBottom));
      const portrait = usableWidth / usableHeight < 1.15;
      const mobilePortrait = portrait && usableWidth <= 600;
      const compactControls = mobilePortrait || (usableHeight <= 420 && usableWidth <= 900);
      card.classList.toggle('compact-controls', compactControls);
      const stageHeight = Math.max(1, usableHeight - (compactControls ? 68 : 0));
      const gutter = mobilePortrait ? clamp(usableWidth * .055, 16, 28) : 18;
      const stageWidth = Math.max(1, usableWidth - 2 * gutter);
      center = left + usableWidth / 2;
      greetingSpace = stageWidth;
      unit = Math.min(stageWidth / (portrait ? 435 : 630), stageHeight / (mobilePortrait ? 572 : 650));
      starY = mobilePortrait
        ? top + (stageHeight - 536 * unit) * .48 + 43 * unit
        : top + stageHeight * .442 - 198 * unit;
      baseY = starY + 412 * unit;
      ringStretch = mobilePortrait ? Math.min(1, usableWidth / (700 * unit)) : 1;
      ratio = Math.min(devicePixelRatio || 1, 1.85, Math.sqrt(3_500_000 / (width * height)));
      for (const layer of [backdrop, scene]) {
        layer.width = Math.round(width * ratio);
        layer.height = Math.round(height * ratio);
      }
      landscape.setTransform(ratio, 0, 0, ratio, 0, 0);
      const auroraHeight = Math.max(height * (portrait ? .35 : .40), starY + 60 * unit);
      aurora.style.top = `${portrait ? Math.max(-18, starY - auroraHeight * .65) : -height * .04}px`;
      aurora.style.height = `${auroraHeight}px`;
      card.style.setProperty('--tree-center', `${center}px`);
      card.style.setProperty('--greeting-y', `${baseY + (mobilePortrait ? 74 : 55) * unit}px`);
      card.style.setProperty('--greeting-size', `${(mobilePortrait ? 53 : 62) * unit}px`);
      fitGreeting();
      paintLandscape();
    }
    function queueFrame() {
      if (frameId === null && !document.hidden) frameId = requestAnimationFrame(onFrame);
    }
    function onFrame(now) {
      frameId = null;
      if (document.hidden) return;
      const needsDraw = resizePending || rotationPending;
      if (resizePending) fit();
      rotationPending = false;
      if (paused || studio.open) {
        if (needsDraw) {
          angle = targetAngle;
          draw();
        }
        return;
      }
      const elapsed = last ? now - last : 1000 / 60;
      const dt = Math.min(elapsed / 1000, .05);
      last = now;
      time += dt;
      openingTime = Math.min(openingEnd, openingTime + dt);
      const spin = drag ? 0 : dt * .33 * (openingTime < openingEnd ? 1 : settings.tempo);
      targetAngle += spin;
      angle += spin;
      // 只在刷新时更新角度，平滑处理触摸事件的时间间隔。
      angle += (targetAngle - angle) * -Math.expm1(-dt * 30);
      if (particleStep === 1) {
        slowFrames = elapsed > 26 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (slowFrames > 34) particleStep = 2;
      }
      draw();
      queueFrame();
    }
    function syncPlayback() {
      const suspended = paused || studio.open || document.hidden;
      card.classList.toggle('paused', suspended);
      const label = paused ? '播放动画' : '暂停动画';
      play.setAttribute('aria-label', label);
      play.title = label;
      if (suspended) {
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = null;
        last = 0;
      }
      if (!suspended || resizePending || rotationPending) queueFrame();
    }

    scene.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0) return;
      drag = { id: event.pointerId, start: event.clientX, y: event.clientY, angle, moved: false };
      scene.setPointerCapture(event.pointerId);
    });
    scene.addEventListener('pointermove', event => {
      if (!drag) {
        if (event.pointerType === 'mouse') scene.classList.toggle('has-decoration', Boolean(findDecoration(event.clientX, event.clientY)));
        return;
      }
      if (drag.id !== event.pointerId) return;
      const delta = event.clientX - drag.start;
      if (Math.hypot(delta, event.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      scene.classList.add('dragging');
      targetAngle = drag.angle + delta / (167 * Math.max(.7, unit));
      rotationPending = true;
      queueFrame();
    });
    scene.addEventListener('pointerleave', () => scene.classList.remove('has-decoration'));
    function release(event) {
      if (drag?.id !== event.pointerId) return;
      const tapped = event.type === 'pointerup' && !drag.moved;
      drag = null;
      scene.classList.remove('dragging');
      if (!tapped) return;
      const hit = findDecoration(event.clientX, event.clientY);
      if (hit?.photo) { selectPhoto(hit.photo); openStudio('photos'); }
      else if (hit) { selectGift(hit.gift, hit); openStudio('gift'); }
      else if (!paused) addSparks(event.clientX, event.clientY);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) scene.addEventListener(type, release);
    play.addEventListener('click', () => { paused = !paused; syncPlayback(); });
    reducedMotion.addEventListener('change', ({ matches }) => {
      paused = matches;
      if (matches) {
        openingTime = openingEnd;
        rotationPending = true;
      }
      syncPlayback();
    });
    // 原创音乐盒旋律。首次点击时合成 PCM，作为循环音轨交给浏览器解码播放。
    function makeSoundtrack() {
      const sampleRate = 24000;
      const beat = 60 / 96;
      const beatsPerBar = 4;
      const score = [
        { chord: [55, 62, 67, 71], melody: [[0, 79], [1, 83], [2.5, 86], [3.5, 83]] },
        { chord: [54, 62, 66, 69], melody: [[0, 81], [1.5, 78], [2.5, 74]] },
        { chord: [52, 59, 64, 67], melody: [[0, 76], [1, 79], [2, 83], [3.5, 81]] },
        { chord: [48, 55, 60, 64], melody: [[0, 79], [1.5, 76], [2.5, 72]] },
        { chord: [57, 64, 67, 72], melody: [[0, 81], [1, 84], [2, 88], [3.5, 84]] },
        { chord: [50, 57, 60, 66], melody: [[0, 86], [1, 81], [2.5, 78]] },
        { chord: [55, 62, 67, 71], melody: [[0, 79], [1.5, 74], [2.5, 71], [3.5, 74]] },
        { chord: [55, 62, 67, 71], melody: [[0, 79], [1.5, 83], [2.5, 79]] }
      ];
      const samples = Math.round(score.length * beatsPerBar * beat * sampleRate);
      const dry = new Float32Array(samples);
      const tones = new Map();
      const toneLength = Math.round(1.58 * sampleRate);
      // 相同音色共用包络，避免为每个音高重复计算起音和衰减。
      const body = new Float32Array(toneLength);
      const partial = new Float32Array(toneLength);
      const chime = new Float32Array(toneLength);
      for (let i = 0; i < toneLength; i++) {
        const t = i / sampleRate;
        const envelope = (1 - Math.exp(-t * 560)) * Math.min(1, (1.58 - t) * 12);
        body[i] = envelope * Math.exp(-t * 4.35);
        partial[i] = envelope * .29 * Math.exp(-t * 8.7);
        chime[i] = envelope * .16 * Math.exp(-t * 15.5);
      }
      function addNote(startBeat, midi, gain) {
        if (!tones.has(midi)) {
          const tone = new Float32Array(toneLength);
          const pitch = 440 * 2 ** ((midi - 69) / 12);
          const radiansPerSample = TAU * pitch / sampleRate;
          for (let i = 0; i < tone.length; i++) {
            const phase = i * radiansPerSample;
            tone[i] = Math.sin(phase) * body[i] + Math.sin(2.004 * phase) * partial[i]
              + Math.sin(3.998 * phase) * chime[i];
          }
          tones.set(midi, tone);
        }
        const tone = tones.get(midi);
        const offset = Math.round(startBeat * beat * sampleRate);
        for (let i = 0; i < tone.length; i++) dry[(offset + i) % samples] += gain * tone[i];
      }
      score.forEach(({ chord, melody }, bar) => {
        const start = bar * beatsPerBar;
        addNote(start, chord[0], .087);
        addNote(start + .52, chord[1], .051);
        addNote(start + 1.52, chord[2], .057);
        addNote(start + 2.02, chord[1], .040);
        addNote(start + 3.02, chord[3], .058);
        melody.forEach(([when, pitch], i) => addNote(start + when, pitch, i === 0 ? .20 : .172));
      });

      // WAV 文件头与单声道 16 位采样。回声跨越循环接缝。
      const wav = new DataView(new ArrayBuffer(44 + samples * 2));
      function tag(offset, name) {
        for (let i = 0; i < name.length; i++) wav.setUint8(offset + i, name.charCodeAt(i));
      }
      tag(0, 'RIFF'); wav.setUint32(4, 36 + samples * 2, true);
      tag(8, 'WAVE'); tag(12, 'fmt '); wav.setUint32(16, 16, true);
      wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
      wav.setUint32(24, sampleRate, true); wav.setUint32(28, sampleRate * 2, true);
      wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
      tag(36, 'data'); wav.setUint32(40, samples * 2, true);
      const echo1 = Math.round(.168 * sampleRate);
      const echo2 = Math.round(.292 * sampleRate);
      const echo3 = Math.round(.431 * sampleRate);
      for (let i = 0; i < samples; i++) {
        const sample = dry[i] + .22 * dry[(i + samples - echo1) % samples]
          + .13 * dry[(i + samples - echo2) % samples] + .065 * dry[(i + samples - echo3) % samples];
        wav.setInt16(44 + i * 2, Math.round(clamp(sample * 1.35, -1, 1) * 32767), true);
      }
      return new Blob([wav.buffer], { type: 'audio/wav' });
    }

    function syncMusicButton() {
      music.classList.toggle('playing', !soundtrack.paused);
      musicLabel.textContent = soundtrack.paused ? '播放音乐' : '暂停音乐';
    }
    music.addEventListener('click', async () => {
      musicStatus.textContent = '';
      if (!soundtrack.paused) {
        soundtrack.pause();
        return;
      }
      try {
        if (!soundtrack.hasAttribute('src')) soundtrack.src = URL.createObjectURL(makeSoundtrack());
        // play() 直接在点击事件内调用，保留手机浏览器要求的用户手势。
        await soundtrack.play();
      } catch (error) {
        if (error.name === 'AbortError') return;
        syncMusicButton();
        musicLabel.textContent = '重试播放';
        musicStatus.textContent = '音乐未能播放，请点击重试播放。';
      }
    });
    soundtrack.addEventListener('playing', syncMusicButton);
    soundtrack.addEventListener('pause', syncMusicButton);
    document.addEventListener('visibilitychange', () => {
      syncPlayback();
      if (document.hidden) soundtrack.pause();
    });
    fullscreen.hidden = !document.fullscreenEnabled || !card.requestFullscreen;
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await card.requestFullscreen();
      } catch {
        fullscreen.hidden = true;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const full = document.fullscreenElement === card;
      fullscreen.setAttribute('aria-pressed', String(full));
      fullscreen.setAttribute('aria-label', full ? '退出全屏' : '全屏');
      fullscreen.title = full ? '退出全屏' : '全屏';
    });
    function requestFit() {
      resizePending = true;
      queueFrame();
    }
    window.addEventListener('resize', requestFit);
    viewport?.addEventListener('resize', requestFit);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fitGreeting).observe(greeting);
    selectGift(0, null);
    updateLight();
    fit();
    draw();
    syncPlayback();
    restorePhotos();
  })();
