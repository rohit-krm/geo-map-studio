const StudioRenderer = {
  terrainPattern: null,

  cam: {
    scale: 1, x: 0, y: 0,
    startScale: 1, startX: 0, startY: 0,
    targetScale: 1, targetX: 0, targetY: 0,
    velScale: 0, velX: 0, velY: 0,
    moveStartTime: 0,
    moveDuration: 180
  },

  resetCamera() {
    this.cam = {
      scale: 1, x: 0, y: 0,
      startScale: 1, startX: 0, startY: 0,
      targetScale: 1, targetX: 0, targetY: 0,
      velScale: 0, velX: 0, velY: 0,
      moveStartTime: 0, moveDuration: 180
    };
  },

  setCameraTarget(tScale, tX, tY, duration = 180) {
    const c = this.cam;
    if (
      Math.abs(c.targetScale - tScale) < 0.001 &&
      Math.abs(c.targetX - tX) < 0.5 &&
      Math.abs(c.targetY - tY) < 0.5
    ) {
      return;
    }
    c.startScale = c.scale;
    c.startX = c.x;
    c.startY = c.y;
    c.targetScale = tScale;
    c.targetX = tX;
    c.targetY = tY;
    c.moveStartTime = performance.now();
    c.moveDuration = duration;
  },

  updateCamera(motionMode) {
    const c = this.cam;
    if (motionMode === 'instant') {
      c.scale = c.targetScale;
      c.x = c.targetX;
      c.y = c.targetY;
      return;
    }
    if (motionMode === 'spring') {
      const stiffness = 0.14;
      const damping = 0.72;
      c.velScale = (c.velScale + (c.targetScale - c.scale) * stiffness) * damping;
      c.scale += c.velScale;
      c.velX = (c.velX + (c.targetX - c.x) * stiffness) * damping;
      c.x += c.velX;
      c.velY = (c.velY + (c.targetY - c.y) * stiffness) * damping;
      c.y += c.velY;
      return;
    }

    const elapsed = performance.now() - c.moveStartTime;
    const rawT = c.moveDuration > 0 ? Math.min(1, elapsed / c.moveDuration) : 1;
    let t = rawT;
    if (motionMode === 'snappy') {
      t = 1 - Math.pow(1 - rawT, 3);
    } else if (motionMode === 'smooth') {
      t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
    }

    c.scale = c.startScale + (c.targetScale - c.startScale) * t;
    c.x = c.startX + (c.targetX - c.startX) * t;
    c.y = c.startY + (c.targetY - c.startY) * t;
  },

  getTerrainPattern(ctx) {
    if (this.terrainPattern) return this.terrainPattern;
    const off = document.createElement('canvas');
    off.width = 240;
    off.height = 240;
    const octx = off.getContext('2d');

    octx.fillStyle = 'rgba(255,255,255,0.03)';
    octx.fillRect(0, 0, 240, 240);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 240;
      const y = Math.random() * 240;
      const r = 4 + Math.random() * 18;
      const grad = octx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(x, y, r, 0, Math.PI * 2);
      octx.fill();
    }
    this.terrainPattern = ctx.createPattern(off, 'repeat');
    return this.terrainPattern;
  },

  getBestLabelPoint(feature, path) {
    if (feature.geometry.type === 'MultiPolygon') {
      let bestPoly = null;
      let maxArea = -1;
      feature.geometry.coordinates.forEach(coords => {
        const poly = { type: 'Polygon', coordinates: coords };
        const area = d3.geoArea(poly);
        if (area > maxArea) { maxArea = area; bestPoly = poly; }
      });
      if (bestPoly) return { centroid: path.centroid(bestPoly), bounds: path.bounds(bestPoly) };
    }
    return { centroid: path.centroid(feature), bounds: path.bounds(feature) };
  },

  getWrappedLines(ctx, text, maxWidth) {
    const words = text.trim().split(/\s+/);
    if (words.length <= 1 || ctx.measureText(text).width <= maxWidth) return [text];
    if (words.length === 2) return [words[0], words[1]];
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  },

  shadeColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, Math.min(255, (num >> 16) + amt));
    const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
    const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
  },

  drawSingleDistrict(ctx, d, path, isTerrain, isActive) {
    const { centroid } = this.getBestLabelPoint(d.feature, path);
    const liftAmount = d.uplift * (18 / this.cam.scale);
    const scaleBoost = 1 + d.uplift * 0.08;

    ctx.save();
    if (!isNaN(centroid[0]) && d.uplift > 0.005) {
      ctx.translate(centroid[0], centroid[1] - liftAmount);
      ctx.scale(scaleBoost, scaleBoost);
      ctx.translate(-centroid[0], -centroid[1]);
    }

    if (d.uplift > 0.02) {
      ctx.save();
      ctx.translate(0, liftAmount * 1.35);
      ctx.beginPath();
      path(d.feature);
      ctx.fillStyle = `rgba(0, 0, 0, ${0.48 * d.uplift})`;
      ctx.fill();
      ctx.restore();

      const wallColor = this.shadeColor(d.color, -32);
      for (let s = 5; s >= 1; s--) {
        ctx.save();
        ctx.translate(0, (liftAmount * 0.65 * s) / 5);
        ctx.beginPath();
        path(d.feature);
        ctx.fillStyle = wallColor;
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.beginPath();
    path(d.feature);
    ctx.fillStyle = d.color;
    ctx.fill();
    if (isTerrain) {
      ctx.fillStyle = this.getTerrainPattern(ctx);
      ctx.fill();
    }

    ctx.strokeStyle = isActive && d.uplift > 0.1 ? '#ffffff' : '#0f172a';
    ctx.lineWidth = (isActive ? 3.2 : 1.5) / this.cam.scale;
    ctx.stroke();
    ctx.restore();
  },

  render(canvas, ctx, state) {
    const W = canvas.width;
    const H = canvas.height;
    const { activeTab, districts, activeZoomIndex, currentGroup, currentLayerType, ui } = state;

    // 1. Base Canvas Fill
    ctx.fillStyle = ui.theme === 'dark' ? '#0b1120' : (ui.theme === 'cream' ? '#fcf7ec' : '#f8fafc');
    ctx.fillRect(0, 0, W, H);

    // ================= TAB 1: PURE REGIONS MAP STUDIO =================
    if (activeTab === 'regions') {
      ctx.strokeStyle = ui.theme === 'dark' ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.045)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      if (!districts.length) return;

      const collection = { type: 'FeatureCollection', features: districts.map(d => d.feature) };
      const projection = d3.geoMercator().fitExtent([[W * 0.07, H * 0.15], [W * 0.93, H * 0.90]], collection);
      const path = d3.geoPath(projection, ctx);

      const moveDur =
        ui.motionMode === 'snappy' ? Math.min(200, Math.max(100, ui.delaySec * 280)) :
        ui.motionMode === 'linear' ? Math.max(180, ui.delaySec * 850) :
        Math.min(550, Math.max(240, ui.delaySec * 650));

      if (activeZoomIndex >= 0 && districts[activeZoomIndex] && ui.zoomPower > 1.01) {
        const { centroid } = this.getBestLabelPoint(districts[activeZoomIndex].feature, path);
        if (!isNaN(centroid[0])) {
          const desiredX = (W / 2 - centroid[0]) * ui.zoomPower;
          const desiredY = (H / 2 - centroid[1]) * ui.zoomPower;
          const screenX = W / 2 + (centroid[0] - W / 2) * this.cam.targetScale + this.cam.targetX;
          const screenY = H / 2 + (centroid[1] - H / 2) * this.cam.targetScale + this.cam.targetY;
          const inSafeZone =
            Math.abs(this.cam.targetScale - ui.zoomPower) < 0.01 &&
            Math.abs(screenX - W / 2) < W * 0.17 &&
            Math.abs(screenY - H / 2) < H * 0.17;
          if (!inSafeZone) this.setCameraTarget(ui.zoomPower, desiredX, desiredY, moveDur);
        }
      } else {
        this.setCameraTarget(1, 0, 0, 420);
      }

      this.updateCamera(ui.motionMode);

      ctx.save();
      ctx.translate(W / 2 + this.cam.x, H / 2 + this.cam.y);
      ctx.scale(this.cam.scale, this.cam.scale);
      ctx.translate(-W / 2, -H / 2);

      // Base Shadow & Outline
      ctx.save();
      ctx.translate(0, 14 / this.cam.scale);
      districts.forEach(d => {
        ctx.beginPath();
        path(d.feature);
        ctx.fillStyle = ui.theme === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.18)';
        ctx.fill();
      });
      ctx.restore();

      districts.forEach(d => {
        ctx.beginPath();
        path(d.feature);
        ctx.fillStyle = ui.theme === 'dark' ? '#1e293b' : '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = ui.theme === 'dark' ? '#334155' : '#94a3b8';
        ctx.lineWidth = 1.4 / this.cam.scale;
        ctx.stroke();
      });

      const activeDistObj = activeZoomIndex >= 0 ? districts[activeZoomIndex] : null;
      districts.forEach(d => {
        const targetUplift = (ui.upliftEnabled && activeDistObj === d) ? 1 : 0;
        d.uplift += (targetUplift - d.uplift) * 0.24;
      });

      districts.forEach(d => {
        if (!d.revealed || d === activeDistObj) return;
        this.drawSingleDistrict(ctx, d, path, ui.theme === 'terrain', false);
      });
      if (activeDistObj && activeDistObj.revealed) {
        this.drawSingleDistrict(ctx, activeDistObj, path, ui.theme === 'terrain', true);
      }

      // Clean Labels (White Halo + Bold ONLY for Active Focus)
      const baseFont = Math.min(W, H) * 0.0165;
      districts.forEach(d => {
        if (!d.revealed) return;
        const { centroid, bounds } = this.getBestLabelPoint(d.feature, path);
        if (isNaN(centroid[0])) return;

        const isCurrent = (activeDistObj === d);
        const liftY = -d.uplift * (18 / this.cam.scale);
        const scaleBoost = isCurrent ? (1.16 + d.uplift * 0.08) : 0.96;
        const fontWeight = isCurrent ? '800' : '500';

        const polyW = Math.max(16, (bounds[1][0] - bounds[0][0]) * 0.85);
        const polyH = Math.max(14, (bounds[1][1] - bounds[0][1]) * 0.80);
        const text = d.label || d.origName;

        let fontSize = baseFont * scaleBoost;
        ctx.font = `${fontWeight} ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;

        const lines = this.getWrappedLines(ctx, text, polyW);
        const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width));
        const totalTextH = lines.length * fontSize * 1.12;
        const fitRatio = Math.min(1, polyW / Math.max(1, maxLineW), polyH / Math.max(1, totalTextH));

        if (fitRatio < 1) {
          fontSize = Math.max(baseFont * 0.68, fontSize * fitRatio);
          ctx.font = `${fontWeight} ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        const lineHeight = fontSize * 1.15;
        const startY = (centroid[1] + liftY) - ((lines.length - 1) * lineHeight) / 2;

        lines.forEach((line, i) => {
          const yPos = startY + i * lineHeight;
          if (isCurrent) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
            ctx.lineWidth = Math.max(2.6, fontSize * 0.26);
            ctx.strokeText(line, centroid[0], yPos);
          }
          ctx.fillStyle = '#090d16';
          ctx.fillText(line, centroid[0], yPos);
        });
      });

      ctx.restore();

      const revealedCount = districts.filter(d => d.revealed).length;
      this.drawOverlaysHUD(ctx, W, H, ui.headerTitle || currentGroup, `${revealedCount} / ${districts.length} ${currentLayerType}`);
      return;
    }

    // ================= TAB 2, 3, 4: RAILWAY / RIVER / HIGHWAY STUDIO =================
    const re = window.routeEngine;
    if (!re || re.pathCoords.length < 2) return;

    const fitFeatures = [{
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: re.pathCoords.map(c => [c.lon, c.lat]) }
    }];
    if (ui.showRouteBorder && districts.length > 0) {
      districts.forEach(d => fitFeatures.push(d.feature));
    }

    const projection = d3.geoMercator().fitExtent(
      [[W * 0.08, H * 0.16], [W * 0.92, H * 0.88]],
      { type: 'FeatureCollection', features: fitFeatures }
    );
    const path = d3.geoPath(projection, ctx);

    // Camera Focus Logic
    const vState = re.getVehicleState(projection);
    if (vState && ui.zoomPower > 1.01) {
      if (ui.focusBehavior === 'follow-always' && re.isPlaying) {
        const z = ui.zoomPower;
        this.setCameraTarget(z, (W / 2 - vState.curX) * z, (H / 2 - vState.curY) * z, 280);
      } else if (ui.focusBehavior === 'spotlight-zoom' && vState.inSpotlight) {
        const z = ui.zoomPower;
        this.setCameraTarget(z, (W / 2 - vState.curX) * z, (H / 2 - vState.curY) * z, 420);
      } else {
        this.setCameraTarget(1, 0, 0, 500);
      }
    } else {
      this.setCameraTarget(1, 0, 0, 420);
    }

    this.updateCamera('smooth');

    ctx.save();
    ctx.translate(W / 2 + this.cam.x, H / 2 + this.cam.y);
    ctx.scale(this.cam.scale, this.cam.scale);
    ctx.translate(-W / 2, -H / 2);

    // Real Satellite Imagery Layer
    if (ui.useSatellite && window.satelliteLayer) {
      window.satelliteLayer.enabled = true;
      window.satelliteLayer.opacity = 0.92;
      window.satelliteLayer.draw(ctx, projection, W, H, this.cam.scale);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1 / this.cam.scale;
      for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }

    // Optional District/State Border Overlay
    if (ui.showRouteBorder && districts.length > 0) {
      districts.forEach(d => {
        ctx.beginPath();
        path(d.feature);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.5 / this.cam.scale;
        ctx.stroke();
      });
    }

    // Draw Animated Railway / Flowing River / Highway
    re.draw(ctx, projection, this.cam.scale, ui.routeSpeed, ui.focusBehavior);

    ctx.restore();

    const pct = Math.round(re.progress * 100);
    const labelPrefix = activeTab === 'railway' ? '🚆 रेल सफर' : (activeTab === 'river' ? '🌊 नदी प्रवाह' : '🛣️ हाईवे रूट');
    this.drawOverlaysHUD(ctx, W, H, ui.headerTitle, `${labelPrefix}: ${pct}%`);
  },

  drawOverlaysHUD(ctx, W, H, title, footerText) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 13, 23, 0.84)';
    ctx.fillRect(0, 0, W, H * 0.12);

    ctx.font = `800 ${Math.round(W * 0.042)}px "Noto Sans Devanagari", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title, W / 2, H * 0.072);

    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(W / 2 - 65, H * 0.092, 130, 5);

    ctx.font = `700 ${Math.round(W * 0.025)}px "Noto Sans Devanagari", Inter, sans-serif`;
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(footerText, W / 2, H * 0.96);
    ctx.restore();
  }
};

window.StudioRenderer = StudioRenderer;
