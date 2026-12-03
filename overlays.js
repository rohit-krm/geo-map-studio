class OverlayManager {
  constructor() {
    this.layers = {
      river: {
        name: 'नदी मार्ग',
        features: [],
        visible: true,
        progress: 0,
        animating: false,
        color: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.55)',
        width: 4.5,
        dash: []
      },
      rail: {
        name: 'रेलमार्ग',
        features: [],
        visible: true,
        progress: 0,
        animating: false,
        color: '#f8fafc',
        glow: 'rgba(248, 250, 252, 0.35)',
        width: 4.0,
        dash: [12, 8]
      },
      highway: {
        name: 'नेशनल हाईवे',
        features: [],
        visible: true,
        progress: 0,
        animating: false,
        color: '#fbbf24',
        glow: 'rgba(251, 191, 36, 0.55)',
        width: 5.0,
        dash: []
      }
    };
  }

  loadGeoJSON(type, rawJson) {
    let geo = rawJson;
    if (rawJson.type === 'Topology' && typeof topojson !== 'undefined') {
      const key = Object.keys(rawJson.objects)[0];
      geo = topojson.feature(rawJson, rawJson.objects[key]);
    }
    const feats = (geo.features || []).filter(f =>
      f.geometry && (f.geometry.type === 'LineString' || f.geometry.type === 'MultiLineString')
    );

    const layer = this.layers[type];
    if (!layer) return 0;

    layer.features = feats;
    layer.visible = true;
    layer.progress = 1;
    layer.animating = false;
    return feats.length;
  }

  hasAnyData() {
    return Object.values(this.layers).some(l => l.features.length > 0 && l.visible);
  }

  resetAnimations() {
    Object.values(this.layers).forEach(l => {
      if (l.features.length > 0 && l.visible) {
        l.progress = 0;
        l.animating = false;
      }
    });
  }

  showAllInstant() {
    Object.values(this.layers).forEach(l => {
      if (l.features.length > 0) {
        l.progress = 1;
        l.animating = false;
      }
    });
  }

  // Trigger sequential animated drawing of active overlays (River -> Rail -> Highway)
  playSequence(durationPerLayerMs = 1400, onAllDone = null) {
    const activeKeys = ['river', 'rail', 'highway'].filter(
      k => this.layers[k].features.length > 0 && this.layers[k].visible
    );
    if (activeKeys.length === 0) {
      if (onAllDone) onAllDone();
      return;
    }

    activeKeys.forEach(k => {
      this.layers[k].progress = 0;
      this.layers[k].animating = false;
    });

    let step = 0;
    const runStep = () => {
      if (step >= activeKeys.length) {
        if (onAllDone) onAllDone();
        return;
      }
      const key = activeKeys[step];
      const layer = this.layers[key];
      layer.animating = true;
      const start = performance.now();

      if (window.soundFX) window.soundFX.playWhoosh();

      const tick = (now) => {
        const t = Math.min(1, (now - start) / durationPerLayerMs);
        // Smooth ease-in-out stroke reveal
        layer.progress = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          layer.progress = 1;
          layer.animating = false;
          step++;
          setTimeout(runStep, 220);
        }
      };
      requestAnimationFrame(tick);
    };

    runStep();
  }

  draw(ctx, pathGenerator, camScale) {
    const order = ['river', 'rail', 'highway'];
    const labelsToDraw = [];

    order.forEach(key => {
      const layer = this.layers[key];
      if (!layer.visible || !layer.features.length || layer.progress <= 0) return;

      const visibleCount = Math.ceil(layer.features.length * layer.progress);
      const subset = layer.features.slice(0, visibleCount);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer Glow Stroke
      ctx.beginPath();
      subset.forEach(f => pathGenerator(f));
      ctx.strokeStyle = layer.glow;
      ctx.lineWidth = (layer.width * 2.4) / camScale;
      ctx.stroke();

      // Railway sleeper base under dashed track
      if (key === 'rail') {
        ctx.beginPath();
        subset.forEach(f => pathGenerator(f));
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = (layer.width + 2.2) / camScale;
        ctx.stroke();
      }

      // Main Core Stroke
      ctx.beginPath();
      subset.forEach(f => pathGenerator(f));
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = layer.width / camScale;
      if (layer.dash.length) {
        ctx.setLineDash(layer.dash.map(d => d / camScale));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Collect unique Highway / River labels (e.g., NH-731, Gomti River)
      if (layer.progress > 0.65) {
        const seenRefs = new Set();
        subset.forEach(f => {
          const p = f.properties || {};
          const ref = p.ref || p['addr:street'] || (key === 'river' ? p.name : null);
          if (ref && !seenRefs.has(ref) && seenRefs.size < 6) {
            seenRefs.add(ref);
            const pt = pathGenerator.centroid(f);
            if (!isNaN(pt[0])) {
              labelsToDraw.push({ text: String(ref), x: pt[0], y: pt[1], color: layer.color });
            }
          }
        });
      }
    });

    // Draw crisp floating badges for Highway numbers & Rivers
    labelsToDraw.forEach(lbl => {
      ctx.save();
      const fontSize = Math.max(12, 19 / camScale);
      ctx.font = `800 ${fontSize}px Inter, "Noto Sans Devanagari", sans-serif`;
      const padX = 8 / camScale;
      const padY = 4 / camScale;
      const w = ctx.measureText(lbl.text).width + padX * 2;
      const h = fontSize + padY * 2;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = lbl.color;
      ctx.lineWidth = 1.6 / camScale;
      ctx.beginPath();
      ctx.roundRect(lbl.x - w / 2, lbl.y - h / 2, w, h, 6 / camScale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lbl.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl.text, lbl.x, lbl.y);
      ctx.restore();
    });
  }
}

window.overlayManager = new OverlayManager();
