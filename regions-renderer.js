const StudioRenderer = {
  cam: {
    scale: 1, x: 0, y: 0,
    startScale: 1, startX: 0, startY: 0,
    targetScale: 1, targetX: 0, targetY: 0,
    velScale: 0, velX: 0, velY: 0,
    moveStartTime: 0,
    moveDuration: 220
  },

  cardAnim: {
    uid: null,
    startTime: 0
  },

  resetCamera() {
    this.cam = {
      scale: 1, x: 0, y: 0,
      startScale: 1, startX: 0, startY: 0,
      targetScale: 1, targetX: 0, targetY: 0,
      velScale: 0, velX: 0, velY: 0,
      moveStartTime: 0, moveDuration: 220
    };
    this.cardAnim = { uid: null, startTime: 0 };
  },

  setCameraTarget(tScale, tX, tY, duration = 220) {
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

  drawSingleDistrict(ctx, d, path, useSatellite, isActive) {
    const { centroid } = this.getBestLabelPoint(d.feature, path);
    const liftAmount = d.uplift * (18 / this.cam.scale);
    const scaleBoost = 1 + d.uplift * 0.08;

    ctx.save();
    if (!isNaN(centroid[0]) && d.uplift > 0.005) {
      ctx.translate(centroid[0], centroid[1] - liftAmount);
      ctx.scale(scaleBoost, scaleBoost);
      ctx.translate(-centroid[0], -centroid[1]);
    }

    if (d.uplift > 0.02 && !useSatellite) {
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

    if (useSatellite) {
      ctx.fillStyle = isActive ? 'rgba(59, 130, 246, 0.36)' : 'rgba(15, 23, 42, 0.18)';
      ctx.fill();
    } else {
      ctx.fillStyle = d.color;
      ctx.fill();
    }

    ctx.strokeStyle = isActive ? '#fbbf24' : (useSatellite ? 'rgba(255,255,255,0.75)' : '#0f172a');
    ctx.lineWidth = (isActive ? 3.5 : 1.5) / this.cam.scale;
    ctx.stroke();
    ctx.restore();
  },

  // Draws a Teardrop Location Pin strictly ABOVE the region's name (Large when Active, Persistent Small when Settled)
  drawPinAboveName(ctx, d, tipX, tipY, isCurrent, textAnimStyle, delaySec) {
    const hasPhoto = Boolean(d.photoImg && d.photoImg.complete && d.photoImg.naturalWidth > 0);
    const hasDetails = Boolean(d.details && d.details.trim().length > 0);

    // Only draw pin if user attached a photo or details
    if (!hasPhoto && !hasDetails) return;

    let popScale = 1;
    let alpha = 1;

    if (isCurrent) {
      if (this.cardAnim.uid !== d.uid) {
        this.cardAnim.uid = d.uid;
        this.cardAnim.startTime = performance.now();
      }
      const elapsedSec = (performance.now() - this.cardAnim.startTime) / 1000;
      const popProgress = Math.min(1, elapsedSec / 0.28);
      const c1 = 1.70158;
      const c3 = c1 + 1;
      popScale = popProgress === 1 ? 1 : 1 + c3 * Math.pow(popProgress - 1, 3) + c1 * Math.pow(popProgress - 1, 2);
      alpha = Math.min(1, popProgress * 2.5);
    }

    // Large spotlight pin when Active, compact persistent pin when Settled/Zoomed-Out!
    const headRadius = isCurrent
      ? (hasPhoto ? 34 / this.cam.scale : 16 / this.cam.scale)
      : (hasPhoto ? 17 / this.cam.scale : 9 / this.cam.scale);

    const headCenterY = tipY - headRadius * 2.25;

    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.scale(Math.max(0.01, popScale), Math.max(0.01, popScale));
    ctx.globalAlpha = alpha;
    ctx.translate(-tipX, -tipY);

    // 1. Small anchor dot right above the name
    ctx.beginPath();
    ctx.arc(tipX, tipY, (isCurrent ? 3.5 : 2) / this.cam.scale, 0, Math.PI * 2);
    ctx.fillStyle = isCurrent ? '#fbbf24' : '#ffffff';
    ctx.fill();

    // 2. Teardrop Pin Shape
    ctx.save();
    if (isCurrent) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 12 / this.cam.scale;
      ctx.shadowOffsetY = 5 / this.cam.scale;
    }

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.bezierCurveTo(
      tipX - headRadius * 0.22, tipY - headRadius * 0.85,
      tipX - headRadius * 1.12, headCenterY + headRadius * 0.55,
      tipX - headRadius, headCenterY
    );
    ctx.arc(tipX, headCenterY, headRadius, Math.PI, 0, false);
    ctx.bezierCurveTo(
      tipX + headRadius * 1.12, headCenterY + headRadius * 0.55,
      tipX + headRadius * 0.22, tipY - headRadius * 0.85,
      tipX, tipY
    );
    ctx.closePath();

    ctx.fillStyle = isCurrent ? '#ef4444' : (d.color || '#1e293b');
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = (isCurrent ? 2.5 : 1.5) / this.cam.scale;
    ctx.stroke();
    ctx.restore();

    // 3. Circular Photo inside Pin Head
    if (hasPhoto) {
      const pad = (isCurrent ? 3.5 : 2) / this.cam.scale;
      const innerR = Math.max(2, headRadius - pad);
      ctx.save();
      ctx.beginPath();
      ctx.arc(tipX, headCenterY, innerR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      const img = d.photoImg;
      const scale = Math.max((innerR * 2) / img.naturalWidth, (innerR * 2) / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, tipX - dw / 2, headCenterY - dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(tipX, headCenterY, headRadius * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // 4. Optional Short Detail Tag ABOVE the Pin Head (Only if user wrote extra details, never hides the map name!)
    if (isCurrent && hasDetails) {
      const fullDetail = d.details.trim();
      const elapsedSec = (performance.now() - this.cardAnim.startTime) / 1000;
      let visDetail = fullDetail;
      if (textAnimStyle === 'typewriter') {
        const typeWindow = Math.max(0.3, Math.min(0.9, delaySec * 0.5));
        const p = Math.min(1, Math.max(0, (elapsedSec - 0.12) / typeWindow));
        visDetail = fullDetail.slice(0, Math.floor(fullDetail.length * p));
      }

      if (visDetail.length > 0) {
        const fontSize = 13 / this.cam.scale;
        ctx.font = `700 ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;
        const padX = 7 / this.cam.scale;
        const padY = 4 / this.cam.scale;
        const boxW = ctx.measureText(fullDetail).width + padX * 2;
        const boxH = fontSize + padY * 2;
        const boxX = tipX - boxW / 2;
        const boxY = headCenterY - headRadius - boxH - (6 / this.cam.scale);

        ctx.fillStyle = 'rgba(11, 17, 32, 0.92)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4 / this.cam.scale;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 6 / this.cam.scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(visDetail, tipX, boxY + boxH / 2);
      }
    }

    ctx.restore();
  },

  render(canvas, ctx, state) {
    const W = canvas.width;
    const H = canvas.height;
    const { activeTab, districts, activeZoomIndex, currentGroup, currentLayerType, ui } = state;

    const isLight = ui.theme === 'light';
    const isCream = ui.theme === 'cream';
    const upliftEnabled = ui.theme !== 'flat-dark';

    ctx.fillStyle = isLight ? '#f8fafc' : (isCream ? '#fcf7ec' : '#0b1120');
    ctx.fillRect(0, 0, W, H);

    // ================= TAB 1: REGIONS MAP + PIN ABOVE NAME =================
    if (activeTab === 'regions') {
      if (!districts.length) return;

      const collection = { type: 'FeatureCollection', features: districts.map(d => d.feature) };
      const projection = d3.geoMercator().fitExtent([[W * 0.07, H * 0.15], [W * 0.93, H * 0.90]], collection);
      const path = d3.geoPath(projection, ctx);

      const moveDur =
        ui.motionMode === 'snappy' ? Math.min(220, Math.max(110, ui.delaySec * 220)) :
        ui.motionMode === 'linear' ? Math.max(200, ui.delaySec * 650) :
        Math.min(520, Math.max(250, ui.delaySec * 450));

      if (activeZoomIndex >= 0 && districts[activeZoomIndex] && ui.zoomPower > 1.01) {
        const { centroid } = this.getBestLabelPoint(districts[activeZoomIndex].feature, path);
        if (!isNaN(centroid[0])) {
          const desiredX = (W / 2 - centroid[0]) * ui.zoomPower;
          const desiredY = (H * 0.54 - centroid[1]) * ui.zoomPower;
          this.setCameraTarget(ui.zoomPower, desiredX, desiredY, moveDur);
        }
      } else {
        this.setCameraTarget(1, 0, 0, 420);
      }

      this.updateCamera(ui.motionMode);

      ctx.save();
      ctx.translate(W / 2 + this.cam.x, H / 2 + this.cam.y);
      ctx.scale(this.cam.scale, this.cam.scale);
      ctx.translate(-W / 2, -H / 2);

      // Optional Real Satellite Layer
      if (ui.useRegionSatellite && window.satelliteLayer) {
        window.satelliteLayer.enabled = true;
        window.satelliteLayer.opacity = 0.90;
        window.satelliteLayer.draw(ctx, projection, W, H, this.cam.scale);
      } else {
        ctx.strokeStyle = isLight || isCream ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1 / this.cam.scale;
        for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      }

      // Base Shadow & Unrevealed Outline
      if (!ui.useRegionSatellite) {
        ctx.save();
        ctx.translate(0, 14 / this.cam.scale);
        districts.forEach(d => {
          ctx.beginPath();
          path(d.feature);
          ctx.fillStyle = isLight || isCream ? 'rgba(15,23,42,0.18)' : 'rgba(0,0,0,0.55)';
          ctx.fill();
        });
        ctx.restore();
      }

      districts.forEach(d => {
        ctx.beginPath();
        path(d.feature);
        if (ui.useRegionSatellite) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.50)';
        } else {
          ctx.fillStyle = isLight || isCream ? '#e2e8f0' : '#1e293b';
          ctx.fill();
          ctx.strokeStyle = isLight || isCream ? '#94a3b8' : '#334155';
        }
        ctx.lineWidth = 1.4 / this.cam.scale;
        ctx.stroke();
      });

      const activeDistObj = activeZoomIndex >= 0 ? districts[activeZoomIndex] : null;
      districts.forEach(d => {
        const targetUplift = (upliftEnabled && activeDistObj === d) ? 1 : 0;
        d.uplift += (targetUplift - d.uplift) * 0.24;
      });

      districts.forEach(d => {
        if (!d.revealed || d === activeDistObj) return;
        this.drawSingleDistrict(ctx, d, path, ui.useRegionSatellite, false);
      });
      if (activeDistObj && activeDistObj.revealed) {
        this.drawSingleDistrict(ctx, activeDistObj, path, ui.useRegionSatellite, true);
      }

      // 1. Draw Clean Map Names First (Always visible, never hidden!)
      const baseFont = Math.min(W, H) * 0.0165;
      const labelTopAnchors = new Map();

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

        // Save the exact top edge above the first line of the name so the Pin sits right above it!
        const topOfNameY = startY - fontSize * 0.65 - (4 / this.cam.scale);
        labelTopAnchors.set(d.uid, { x: centroid[0], y: topOfNameY });

        lines.forEach((line, i) => {
          const yPos = startY + i * lineHeight;
          if (isCurrent || ui.useRegionSatellite) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
            ctx.lineWidth = Math.max(2.5, fontSize * 0.25);
            ctx.strokeText(line, centroid[0], yPos);
          }
          ctx.fillStyle = '#090d16';
          ctx.fillText(line, centroid[0], yPos);
        });
      });

      // 2. Draw Settled Small Pins ABOVE Names (Persistent after zoom-out!)
      districts.forEach(d => {
        if (!d.revealed || d === activeDistObj) return;
        const anchor = labelTopAnchors.get(d.uid);
        if (anchor) {
          this.drawPinAboveName(ctx, d, anchor.x, anchor.y, false, ui.cardTextStyle, ui.delaySec);
        }
      });

      // 3. Draw Active Spotlight Pin ABOVE Name on Top
      if (activeDistObj && activeDistObj.revealed) {
        const anchor = labelTopAnchors.get(activeDistObj.uid);
        if (anchor) {
          this.drawPinAboveName(ctx, activeDistObj, anchor.x, anchor.y, true, ui.cardTextStyle, ui.delaySec);
        }
      }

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

    if (ui.useSatellite && window.satelliteLayer) {
      window.satelliteLayer.enabled = true;
      window.satelliteLayer.opacity = 0.92;
      window.satelliteLayer.draw(ctx, projection, W, H, this.cam.scale);
    }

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
