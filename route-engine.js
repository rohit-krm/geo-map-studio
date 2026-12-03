class RouteStudioEngine {
  constructor() {
    this.mode = 'railway'; // 'railway' | 'river' | 'highway'
    this.isPlaying = false;
    this.progress = 0; // 0 to 1
    this.lastTime = 0;
    this.waterOffset = 0;
    this.onComplete = null;

    // Continuous path points [{lon, lat}, ...]
    this.pathCoords = [];
    this.cumLengths = [];
    this.totalLength = 0;
    this.customFileLoaded = false;

    this.presets = {
      railway: {
        title: 'पटना → जौनपुर → दिल्ली रेल सफर',
        stops: [
          { name: 'पटना जंक्शन', lon: 85.1376, lat: 25.6022, spotlight: false },
          { name: 'वाराणसी जंक्शन', lon: 82.9866, lat: 25.3268, spotlight: false },
          { name: 'जफराबाद जंक्शन', lon: 82.7315, lat: 25.7024, spotlight: true },
          { name: 'जौनपुर जंक्शन', lon: 82.6837, lat: 25.7464, spotlight: true },
          { name: 'शाहगंज जंक्शन', lon: 82.6795, lat: 26.0528, spotlight: true },
          { name: 'अयोध्या कैंट', lon: 82.1422, lat: 26.7745, spotlight: false },
          { name: 'लखनऊ चारबाग', lon: 80.9211, lat: 26.8318, spotlight: false },
          { name: 'नई दिल्ली', lon: 77.2219, lat: 28.6429, spotlight: false }
        ]
      },
      river: {
        title: 'गोमती नदी का सफर (पीलीभीत → जौनपुर)',
        stops: [
          { name: 'गोमती उद्गम (पीलीभीत)', lon: 80.0689, lat: 28.6139, spotlight: false },
          { name: 'लखनऊ रिवरफ्रंट', lon: 80.9462, lat: 26.8467, spotlight: false },
          { name: 'सुल्तानपुर', lon: 82.0727, lat: 26.2648, spotlight: false },
          { name: 'बदलापुर घाट', lon: 82.4542, lat: 25.8955, spotlight: true },
          { name: 'शाही पुल, जौनपुर', lon: 82.6845, lat: 25.7495, spotlight: true },
          { name: 'केराकत घाट', lon: 82.9195, lat: 25.6392, spotlight: true },
          { name: 'गंगा संगम (कैथी)', lon: 83.1685, lat: 25.5055, spotlight: false }
        ]
      },
      highway: {
        title: 'जौनपुर नेशनल हाईवे नेटवर्क (NH-731)',
        stops: [
          { name: 'लखनऊ (NH-731)', lon: 80.9462, lat: 26.8467, spotlight: false },
          { name: 'सुल्तानपुर बाईपास', lon: 82.0727, lat: 26.2648, spotlight: false },
          { name: 'बदलापुर', lon: 82.4542, lat: 25.8955, spotlight: true },
          { name: 'जौनपुर शहर', lon: 82.6837, lat: 25.7464, spotlight: true },
          { name: 'केराकत मार्ग', lon: 82.9195, lat: 25.6392, spotlight: true },
          { name: 'वाराणसी रिंग रोड', lon: 82.9866, lat: 25.3268, spotlight: false }
        ]
      }
    };

    this.stops = [];
    this.loadPreset('railway');
  }

  setMode(mode) {
    this.mode = mode;
    if (!this.customFileLoaded) {
      this.loadPreset(mode);
    }
  }

  loadPreset(mode) {
    this.mode = mode;
    this.customFileLoaded = false;
    const p = this.presets[mode] || this.presets.railway;
    this.stops = JSON.parse(JSON.stringify(p.stops));
    this.buildPathFromCoords(this.stops.map(s => [s.lon, s.lat]));
    this.progress = 0;
    return p.title;
  }

  // Stitch Overpass GeoJSON LineStrings into one continuous smooth route!
  loadGeoJSONRoute(rawJson) {
    let geo = rawJson;
    if (rawJson.type === 'Topology' && typeof topojson !== 'undefined') {
      const key = Object.keys(rawJson.objects)[0];
      geo = topojson.feature(rawJson, rawJson.objects[key]);
    }

    const segments = [];
    (geo.features || []).forEach(f => {
      if (!f.geometry) return;
      if (f.geometry.type === 'LineString' && f.geometry.coordinates.length > 1) {
        segments.push(f.geometry.coordinates);
      } else if (f.geometry.type === 'MultiLineString') {
        f.geometry.coordinates.forEach(line => {
          if (line.length > 1) segments.push(line);
        });
      }
    });

    if (!segments.length) return 0;

    // Nearest-endpoint chain stitching so train/river follows exact track curves!
    const pool = [...segments];
    // Start from western-most or northern-most segment
    pool.sort((a, b) => a[0][0] - b[0][0]);
    const stitched = [...pool.shift()];

    while (pool.length > 0) {
      const tail = stitched[stitched.length - 1];
      let bestIdx = 0;
      let bestDist = Infinity;
      let reverseBest = false;

      for (let i = 0; i < pool.length; i++) {
        const seg = pool[i];
        const dStart = Math.hypot(seg[0][0] - tail[0], seg[0][1] - tail[1]);
        const dEnd = Math.hypot(seg[seg.length - 1][0] - tail[0], seg[seg.length - 1][1] - tail[1]);
        if (dStart < bestDist) { bestDist = dStart; bestIdx = i; reverseBest = false; }
        if (dEnd < bestDist) { bestDist = dEnd; bestIdx = i; reverseBest = true; }
      }

      const nextSeg = pool.splice(bestIdx, 1)[0];
      const orderedSeg = reverseBest ? [...nextSeg].reverse() : nextSeg;
      // Only append if reasonably connected (avoids wild cross-map jumps)
      if (bestDist < 0.35) {
        stitched.push(...orderedSeg);
      } else if (orderedSeg.length > stitched.length) {
        stitched.length = 0;
        stitched.push(...orderedSeg);
      }
    }

    this.customFileLoaded = true;
    this.buildPathFromCoords(stitched);
    this.progress = 0;
    return stitched.length;
  }

  buildPathFromCoords(coords) {
    this.pathCoords = coords.map(c => ({ lon: c[0], lat: c[1] }));
    this.cumLengths = [0];
    let total = 0;
    for (let i = 1; i < this.pathCoords.length; i++) {
      const d = Math.hypot(
        this.pathCoords[i].lon - this.pathCoords[i - 1].lon,
        this.pathCoords[i].lat - this.pathCoords[i - 1].lat
      );
      total += d;
      this.cumLengths.push(total);
    }
    this.totalLength = Math.max(0.0001, total);
  }

  addStop(name, lon, lat, spotlight = true) {
    this.stops.push({ name, lon: parseFloat(lon), lat: parseFloat(lat), spotlight });
    if (!this.customFileLoaded) {
      this.buildPathFromCoords(this.stops.map(s => [s.lon, s.lat]));
    }
  }

  removeStop(idx) {
    if (this.stops.length > 1) {
      this.stops.splice(idx, 1);
      if (!this.customFileLoaded && this.stops.length >= 2) {
        this.buildPathFromCoords(this.stops.map(s => [s.lon, s.lat]));
      }
    }
  }

  moveStop(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= this.stops.length) return;
    const [m] = this.stops.splice(fromIdx, 1);
    this.stops.splice(toIdx, 0, m);
    if (!this.customFileLoaded) {
      this.buildPathFromCoords(this.stops.map(s => [s.lon, s.lat]));
    }
  }

  play(onDone = null) {
    if (this.pathCoords.length < 2) return;
    if (this.progress >= 0.99) this.progress = 0;
    this.isPlaying = true;
    this.lastTime = performance.now();
    this.onComplete = onDone;
  }

  pause() {
    this.isPlaying = false;
  }

  reset() {
    this.isPlaying = false;
    this.progress = 0;
  }

  getVehicleState(projection) {
    if (this.pathCoords.length < 2) return null;

    const targetDist = this.progress * this.totalLength;
    let idx = 1;
    while (idx < this.cumLengths.length - 1 && this.cumLengths[idx] < targetDist) {
      idx++;
    }

    const prevD = this.cumLengths[idx - 1];
    const segD = Math.max(0.000001, this.cumLengths[idx] - prevD);
    const t = Math.min(1, Math.max(0, (targetDist - prevD) / segD));

    const p1 = this.pathCoords[idx - 1];
    const p2 = this.pathCoords[idx];
    const curLon = p1.lon + (p2.lon - p1.lon) * t;
    const curLat = p1.lat + (p2.lat - p1.lat) * t;

    const xy1 = projection([p1.lon, p1.lat]) || [0, 0];
    const xy2 = projection([p2.lon, p2.lat]) || [0, 0];
    const curXY = projection([curLon, curLat]) || xy1;
    const angle = Math.atan2(xy2[1] - xy1[1], xy2[0] - xy1[0]);

    // Check proximity to any Spotlight stop (e.g., Jaunpur stops)
    let inSpotlight = false;
    let nearestStop = null;
    let minStopDist = Infinity;

    this.stops.forEach(s => {
      const d = Math.hypot(s.lon - curLon, s.lat - curLat);
      if (d < minStopDist) {
        minStopDist = d;
        nearestStop = s;
      }
      if (s.spotlight && d < 0.28) {
        inSpotlight = true;
      }
    });

    return {
      curLon, curLat,
      curX: curXY[0], curY: curXY[1],
      angle,
      coordIndex: idx,
      inSpotlight,
      nearestStop,
      minStopDist
    };
  }

  update(speedMult = 1.0, zoomBehavior = 'spotlight-zoom') {
    this.waterOffset = (this.waterOffset + 1.5) % 40;
    if (!this.isPlaying) return;

    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Check if currently inside a Spotlight zone to auto-slow down for clarity
    const targetDist = this.progress * this.totalLength;
    let idx = 1;
    while (idx < this.cumLengths.length - 1 && this.cumLengths[idx] < targetDist) idx++;
    const curPt = this.pathCoords[idx] || this.pathCoords[0];

    const nearSpotlight = this.stops.some(
      s => s.spotlight && Math.hypot(s.lon - curPt.lon, s.lat - curPt.lat) < 0.28
    );

    let effectiveRate = 0.085 * speedMult; // Base full-journey speed (~12s)
    if (zoomBehavior === 'spotlight-zoom') {
      effectiveRate = nearSpotlight ? (0.032 * speedMult) : (0.14 * speedMult);
    }

    this.progress += effectiveRate * dt;
    if (this.progress >= 1) {
      this.progress = 1;
      this.isPlaying = false;
      if (this.onComplete) {
        setTimeout(() => this.onComplete(), 1500);
      }
    }
  }

  draw(ctx, projection, camScale, speedMult, zoomBehavior) {
    if (this.pathCoords.length < 2) return;
    this.update(speedMult, zoomBehavior);

    const vState = this.getVehicleState(projection);
    if (!vState) return;

    const projectedPts = this.pathCoords.map(c => projection([c.lon, c.lat]) || [0, 0]);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Subtle Guide Line for Remaining Route
    ctx.beginPath();
    projectedPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
    ctx.strokeStyle =
      this.mode === 'river' ? 'rgba(56, 189, 248, 0.25)' :
      this.mode === 'highway' ? 'rgba(251, 191, 36, 0.25)' :
      'rgba(248, 250, 252, 0.22)';
    ctx.lineWidth = 4 / camScale;
    ctx.setLineDash([8 / camScale, 8 / camScale]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Covered Route Path
    ctx.beginPath();
    for (let i = 0; i < vState.coordIndex; i++) {
      const pt = projectedPts[i];
      if (i === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.lineTo(vState.curX, vState.curY);

    if (this.mode === 'river') {
      // Flowing Water Glow + Animated Current Dashes
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
      ctx.lineWidth = 12 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6.5 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.6 / camScale;
      ctx.setLineDash([12 / camScale, 14 / camScale]);
      ctx.lineDashOffset = -this.waterOffset / camScale;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (this.mode === 'highway') {
      // Glowing Amber Highway
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.48)';
      ctx.lineWidth = 11 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5.5 / camScale;
      ctx.stroke();
    } else {
      // Railway Track (Dark Sleeper + Crisp White/Gold Dashed Rail)
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 8 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4.2 / camScale;
      ctx.setLineDash([10 / camScale, 7 / camScale]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Anti-Overlap Smart Station / Stop Labels
    const placedBoxes = [];
    this.stops.forEach((s, idx) => {
      const pt = projection([s.lon, s.lat]);
      if (!pt) return;

      const distToVehicle = Math.hypot(s.lon - vState.curLon, s.lat - vState.curLat);
      const isFocused = distToVehicle < 0.25;
      const reached = isFocused || this.progress >= (idx / Math.max(1, this.stops.length - 1));

      const r = (s.spotlight ? 7 : 5) / camScale;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      ctx.fillStyle = isFocused ? '#ef4444' : (reached ? '#22c55e' : '#64748b');
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 / camScale;
      ctx.stroke();

      if (reached || s.spotlight) {
        const fontSize = Math.max(12, (isFocused ? 21 : 16) / camScale);
        ctx.font = `800 ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;
        const padX = 8 / camScale;
        const padY = 4 / camScale;
        const w = ctx.measureText(s.name).width + padX * 2;
        const h = fontSize + padY * 2;

        // Smart Collision Avoidance: try above, below, right, left so labels NEVER overlap!
        const candidates = [
          { x: pt[0] - w / 2, y: pt[1] - r - h - 6 / camScale },
          { x: pt[0] - w / 2, y: pt[1] + r + 6 / camScale },
          { x: pt[0] + r + 8 / camScale, y: pt[1] - h / 2 },
          { x: pt[0] - r - w - 8 / camScale, y: pt[1] - h / 2 }
        ];

        let chosen = candidates[0];
        for (const cand of candidates) {
          const overlaps = placedBoxes.some(
            b => cand.x < b.x + b.w + 4 && cand.x + w + 4 > b.x && cand.y < b.y + b.h + 4 && cand.y + h + 4 > b.y
          );
          if (!overlaps) {
            chosen = cand;
            break;
          }
        }
        placedBoxes.push({ x: chosen.x, y: chosen.y, w, h });

        ctx.fillStyle = isFocused ? '#ef4444' : 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = s.spotlight ? '#fbbf24' : 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6 / camScale;
        ctx.beginPath();
        ctx.roundRect(chosen.x, chosen.y, w, h, 6 / camScale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.name, chosen.x + w / 2, chosen.y + h / 2);
      }
    });

    // 4. Moving Vehicle / Wave Head Marker
    ctx.save();
    ctx.translate(vState.curX, vState.curY);
    if (this.mode === 'railway' || this.mode === 'highway') {
      ctx.rotate(vState.angle);
      const w = 28 / camScale;
      const h = 13 / camScale;
      ctx.fillStyle = this.mode === 'railway' ? '#ef4444' : '#3b82f6';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2 / camScale;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 4 / camScale);
      ctx.fill();
      ctx.stroke();

      // Headlight beam
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.beginPath();
      ctx.moveTo(w / 2, -h / 3);
      ctx.lineTo(w / 2 + 18 / camScale, -h);
      ctx.lineTo(w / 2 + 18 / camScale, h);
      ctx.lineTo(w / 2, h / 3);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 9 / camScale, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 / camScale;
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }
}

window.routeEngine = new RouteStudioEngine();
