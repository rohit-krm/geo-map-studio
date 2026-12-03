class JourneyDirector {
  constructor() {
    this.active = false;
    this.isPlaying = false;
    this.mode = 'train'; // 'train' | 'river'
    this.progress = 0; // 0 to 1
    this.lastTime = 0;
    this.waterFlowOffset = 0;
    this.onFinish = null;

    // Default Sample Route (Patna -> Varanasi -> Jaunpur Slow-Zoom -> Lucknow -> Delhi)
    this.stops = [
      { id: 1, name: 'पटना जंक्शन', lon: 85.1376, lat: 25.6022, spotlight: false },
      { id: 2, name: 'वाराणसी जंक्शन', lon: 82.9866, lat: 25.3268, spotlight: false },
      { id: 3, name: 'जफराबाद जंक्शन', lon: 82.7315, lat: 25.7024, spotlight: true },
      { id: 4, name: 'जौनपुर जंक्शन', lon: 82.6837, lat: 25.7464, spotlight: true },
      { id: 5, name: 'शाहगंज जंक्शन', lon: 82.6795, lat: 26.0528, spotlight: true },
      { id: 6, name: 'अयोध्या कैंट', lon: 82.1422, lat: 26.7745, spotlight: false },
      { id: 7, name: 'लखनऊ चारबाग', lon: 80.9211, lat: 26.8318, spotlight: false },
      { id: 8, name: 'नई दिल्ली', lon: 77.2219, lat: 28.6429, spotlight: false }
    ];

    this.presets = {
      train: [
        { id: 1, name: 'पटना जंक्शन', lon: 85.1376, lat: 25.6022, spotlight: false },
        { id: 2, name: 'वाराणसी जंक्शन', lon: 82.9866, lat: 25.3268, spotlight: false },
        { id: 3, name: 'जफराबाद जंक्शन', lon: 82.7315, lat: 25.7024, spotlight: true },
        { id: 4, name: 'जौनपुर जंक्शन', lon: 82.6837, lat: 25.7464, spotlight: true },
        { id: 5, name: 'शाहगंज जंक्शन', lon: 82.6795, lat: 26.0528, spotlight: true },
        { id: 6, name: 'अयोध्या कैंट', lon: 82.1422, lat: 26.7745, spotlight: false },
        { id: 7, name: 'लखनऊ चारबाग', lon: 80.9211, lat: 26.8318, spotlight: false },
        { id: 8, name: 'नई दिल्ली', lon: 77.2219, lat: 28.6429, spotlight: false }
      ],
      river: [
        { id: 1, name: 'गोमती उद्गम (पीलीभीत)', lon: 80.0689, lat: 28.6139, spotlight: false },
        { id: 2, name: 'लखनऊ (गोमती रिवरफ्रंट)', lon: 80.9462, lat: 26.8467, spotlight: false },
        { id: 3, name: 'सुल्तानपुर', lon: 82.0727, lat: 26.2648, spotlight: false },
        { id: 4, name: 'बदलापुर (जौनपुर प्रवेश)', lon: 82.4542, lat: 25.8955, spotlight: true },
        { id: 5, name: 'शाही पुल, जौनपुर', lon: 82.6845, lat: 25.7495, spotlight: true },
        { id: 6, name: 'केराकत घाट', lon: 82.9195, lat: 25.6392, spotlight: true },
        { id: 7, name: 'गंगा-गोमती संगम (कैथी)', lon: 83.1685, lat: 25.5055, spotlight: false }
      ]
    };
  }

  loadPreset(type) {
    this.mode = type;
    this.stops = JSON.parse(JSON.stringify(this.presets[type] || this.presets.train));
    this.progress = 0;
  }

  addStop(name, lon, lat, spotlight = true) {
    this.stops.push({
      id: Date.now() + Math.random(),
      name: name || 'नया स्थान',
      lon: parseFloat(lon),
      lat: parseFloat(lat),
      spotlight
    });
  }

  removeStop(index) {
    if (this.stops.length > 2) {
      this.stops.splice(index, 1);
    }
  }

  moveStop(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= this.stops.length) return;
    const [item] = this.stops.splice(fromIdx, 1);
    this.stops.splice(toIdx, 0, item);
  }

  start(onFinishCallback = null) {
    if (this.stops.length < 2) return;
    this.active = true;
    this.isPlaying = true;
    this.progress = 0;
    this.lastTime = performance.now();
    this.onFinish = onFinishCallback;
  }

  stop() {
    this.isPlaying = false;
  }

  // Returns current position, angle, and whether currently inside a Spotlight (Slow-Zoom) segment
  getCurrentState(projection) {
    if (this.stops.length < 2) return null;

    const pts = this.stops.map(s => {
      const xy = projection([s.lon, s.lat]);
      return { ...s, x: xy ? xy[0] : 0, y: xy ? xy[1] : 0 };
    });

    const totalSegs = pts.length - 1;
    const exactPos = Math.min(totalSegs - 0.0001, Math.max(0, this.progress * totalSegs));
    const segIdx = Math.floor(exactPos);
    const localT = exactPos - segIdx;

    const pA = pts[segIdx];
    const pB = pts[segIdx + 1];

    const curX = pA.x + (pB.x - pA.x) * localT;
    const curY = pA.y + (pB.y - pA.y) * localT;
    const angle = Math.atan2(pB.y - pA.y, pB.x - pA.x);

    // Check if near or inside a spotlight stop (e.g., Jaunpur stops)
    const inSpotlight = Boolean(pA.spotlight || pB.spotlight);

    return { pts, segIdx, localT, curX, curY, angle, inSpotlight };
  }

  // Dynamic Speed Ramping: Fast on normal segments -> Slow Motion on Spotlight (Jaunpur) stops!
  update() {
    this.waterFlowOffset = (this.waterFlowOffset + 1.4) % 40;
    if (!this.isPlaying) return;

    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const totalSegs = Math.max(1, this.stops.length - 1);
    const segIdx = Math.min(totalSegs - 1, Math.floor(this.progress * totalSegs));
    const pA = this.stops[segIdx];
    const pB = this.stops[segIdx + 1];

    // Fast speed (0.28 seg/sec -> ~3.5x faster) vs Slow Spotlight speed (0.075 seg/sec)
    const isSlowZone = Boolean((pA && pA.spotlight) || (pB && pB.spotlight));
    const baseSpeed = isSlowZone ? 0.085 : 0.30;

    this.progress += (baseSpeed / totalSegs) * dt;

    if (this.progress >= 1) {
      this.progress = 1;
      this.isPlaying = false;
      if (this.onFinish) {
        setTimeout(() => this.onFinish(), 1500);
      }
    }
  }

  draw(ctx, projection, camScale) {
    if (!this.active || this.stops.length < 2) return;
    this.update();

    const state = this.getCurrentState(projection);
    if (!state) return;
    const { pts, segIdx, curX, curY, angle } = state;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Faint Full Upcoming Route Guide
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = this.mode === 'river' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 4 / camScale;
    ctx.setLineDash([8 / camScale, 8 / camScale]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Covered Traveled Path
    ctx.beginPath();
    for (let i = 0; i <= segIdx; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineTo(curX, curY);

    if (this.mode === 'river') {
      // Glowing Cyan River Base + Flowing Water Shimmer
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
      ctx.lineWidth = 11 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6 / camScale;
      ctx.stroke();

      // Animated water ripples flowing downstream
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5 / camScale;
      ctx.setLineDash([12 / camScale, 14 / camScale]);
      ctx.lineDashOffset = -this.waterFlowOffset / camScale;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Railway Sleeper Track + Golden Highlight
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7.5 / camScale;
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4 / camScale;
      ctx.setLineDash([10 / camScale, 7 / camScale]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Stop Points (Stations / Ghats) & Pop-up Labels
    pts.forEach((p, idx) => {
      const reached = idx <= segIdx || this.progress >= 0.99;
      const isCurrentFocus = idx === segIdx || (idx === segIdx + 1 && state.localT > 0.65);

      ctx.save();
      const radius = (p.spotlight ? 7.5 : 5.5) / camScale;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = reached ? (p.spotlight ? '#ef4444' : '#22c55e') : '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 / camScale;
      ctx.stroke();

      // Show stop label when reached or if it's a spotlight stop
      if (reached || p.spotlight) {
        const fontSize = Math.max(13, (p.spotlight ? 21 : 17) / camScale);
        ctx.font = `800 ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;
        const padX = 9 / camScale;
        const padY = 4 / camScale;
        const w = ctx.measureText(p.name).width + padX * 2;
        const h = fontSize + padY * 2;
        const boxY = p.y - radius - h - 6 / camScale;

        ctx.fillStyle = isCurrentFocus ? '#ef4444' : 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = p.spotlight ? '#fbbf24' : 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.6 / camScale;
        ctx.beginPath();
        ctx.roundRect(p.x - w / 2, boxY, w, h, 6 / camScale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.name, p.x, boxY + h / 2);
      }
      ctx.restore();
    });

    // 4. Moving Vehicle / Water Head Marker
    ctx.save();
    ctx.translate(curX, curY);
    if (this.mode === 'train') {
      ctx.rotate(angle);
      // Glowing Locomotive Capsule
      const w = 28 / camScale;
      const h = 13 / camScale;
      ctx.fillStyle = '#ef4444';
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
      // Glowing Water Wave Head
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

window.journeyDirector = new JourneyDirector();
