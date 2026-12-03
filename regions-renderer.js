const StudioRenderer = {
  cam: {
    scale: 1, x: 0, y: 0,
    startScale: 1, startX: 0, startY: 0,
    targetScale: 1, targetX: 0, targetY: 0,
    velScale: 0, velX: 0, velY: 0,
    moveStartTime: 0,
    moveDuration: 220
  },

  // Tracks active district spotlight pin animation timing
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

  // 3D Teardrop Location Pin Pointer with Circular Photo + Name/Details Pill Below
  drawFloatingSpotlightCard(ctx, W, H, activeDist, mapScreenX, mapScreenY, textAnimStyle, delaySec) {
    if (!activeDist) return;

    const hasPhoto = Boolean(activeDist.photoImg && activeDist.photoImg.complete && activeDist.photoImg.naturalWidth > 0);
    const hasDetails = Boolean(activeDist.details && activeDist.details.trim().length > 0);

    // Show pin if photo OR details exist
    if (!hasPhoto && !hasDetails) return;

    if (this.cardAnim.uid !== activeDist.uid) {
      this.cardAnim.uid = activeDist.uid;
      this.cardAnim.startTime = performance.now();
    }

    const elapsedSec = (performance.now() - this.cardAnim.startTime) / 1000;
    const popProgress = Math.min(1, elapsedSec / 0.30);
    // Elastic bounce pop directly from the pin tip
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const easePop = popProgress === 1 ? 1 : 1 + c3 * Math.pow(popProgress - 1, 3) + c1 * Math.pow(popProgress - 1, 2);

    const titleText = activeDist.label || activeDist.origName;
    const detailText = (activeDist.details || '').trim();

    let visibleTitle = titleText;
    let visibleDetail = detailText;
    if (textAnimStyle === 'typewriter') {
      const typeWindow = Math.max(0.35, Math.min(1.1, delaySec * 0.55));
      const textProgress = Math.min(1, Math.max(0, (elapsedSec - 0.14) / typeWindow));
      const totalChars = titleText.length + detailText.length;
      const charsToShow = Math.floor(totalChars * textProgress);

      visibleTitle = titleText.slice(0, Math.min(titleText.length, charsToShow));
      const remChars = Math.max(0, charsToShow - titleText.length);
      visibleDetail = detailText.slice(0, remChars);
    }

    ctx.save();

    // Pin Geometry anchored right at (mapScreenX, mapScreenY)
    const tipX = mapScreenX;
    const tipY = mapScreenY;
    const headRadius = hasPhoto ? Math.min(W * 0.095, 92) : 34;
    const headCenterY = tipY - headRadius * 2.25;

    // Scale pop animation directly from the pin's sharp tip
    ctx.translate(tipX, tipY);
    ctx.scale(Math.max(0.01, easePop), Math.max(0.01, easePop));
    ctx.globalAlpha = Math.min(1, popProgress * 2);
    ctx.translate(-tipX, -tipY);

    // 1. Ground Shadow & Glowing Dot at Pin Tip
    ctx.beginPath();
    ctx.ellipse(tipX, tipY + 2, headRadius * 0.42, headRadius * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(tipX, tipY, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();

    // 2. Classic Teardrop Location Pin Body
    const pinFill = activeDist.color || '#ef4444';
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    // Left curve up to circular head
    ctx.bezierCurveTo(
      tipX - headRadius * 0.22, tipY - headRadius * 0.85,
      tipX - headRadius * 1.12, headCenterY + headRadius * 0.55,
      tipX - headRadius, headCenterY
    );
    // Top circular arc
    ctx.arc(tipX, headCenterY, headRadius, Math.PI, 0, false);
    // Right curve down to sharp tip
    ctx.bezierCurveTo(
      tipX + headRadius * 1.12, headCenterY + headRadius * 0.55,
      tipX + headRadius * 0.22, tipY - headRadius * 0.85,
      tipX, tipY
    );
    ctx.closePath();

    ctx.fillStyle = pinFill;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();

    // 3. Fit Circular Photo Inside the Pin Head (or inner white dot if no photo)
    if (hasPhoto) {
      const innerR = headRadius - 9;
      ctx.save();
      ctx.beginPath();
      ctx.arc(tipX, headCenterY, innerR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      const img = activeDist.photoImg;
      const scale = Math.max((innerR * 2) / img.naturalWidth, (innerR * 2) / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, tipX - dw / 2, headCenterY - dh / 2, dw, dh);
      ctx.restore();

      // Crisp inner ring
      ctx.beginPath();
      ctx.arc(tipX, headCenterY, innerR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(tipX, headCenterY, headRadius * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // 4. Sleek Name & Short Details Pill Right Below the Pin Tip
    const maxPillW = Math.min(W * 0.62, 460);
    const padX = 20;
    const padY = 12;

    ctx.font = `800 30px "Noto Sans Devanagari", Inter, sans-serif`;
    const titleW = ctx.measureText(titleText).width;

    ctx.font = `600 22px "Noto Sans Devanagari", Inter, sans-serif`;
    const detailLines = hasDetails ? this.getWrappedLines(ctx, detailText, maxPillW - padX * 2) : [];
    const maxDetailW = detailLines.length ? Math.max(...detailLines.map(l => ctx.measureText(l).width)) : 0;

    const pillW = Math.max(160, Math.min(maxPillW, Math.max(titleW, maxDetailW) + padX * 2));
    const pillH = padY * 2 + 34 + (detailLines.length ? detailLines.length * 28 + 6 : 0);
    const pillX = Math.max(20, Math.min(W - pillW - 20, tipX - pillW / 2));
    const pillY = tipY + 14;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = 'rgba(11, 17, 32, 0.93)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 16);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Name Text
    ctx.font = `800 30px "Noto Sans Devanagari", Inter, sans-serif`;
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(visibleTitle, pillX + pillW / 2, pillY + padY);

    // Details Text Below Name
    if (hasDetails) {
      ctx.font = `600 22px "Noto Sans Devanagari", Inter, sans-serif`;
      ctx.fillStyle = '#f8fafc';
      const visLines = this.getWrappedLines(ctx, visibleDetail, pillW - padX * 2);
      visLines.forEach((line, idx) => {
        ctx.fillText(line, pillX + pillW / 2, pillY + padY + 38 + idx * 28);
      });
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

    // ================= TAB 1: REGIONS MAP + SPOTLIGHT PIN POINTER =================
    if (activeTab === 'regions') {
      if (!districts.length) return;

      const collection = { type: 'FeatureCollection', features: districts.map(d => d.feature) };
      const projection = d3.geoMercator().fitExtent([[W * 0.07, H * 0.15], [W * 0.93, H * 0.90]], collection);
      const path = d3.geoPath(projection, ctx);

      const moveDur =
        ui.motionMode === 'snappy' ? Math.min(220, Math.max(110, ui.delaySec * 220)) :
        ui.motionMode === 'linear' ? Math.max(200, ui.delaySec * 650) :
        Math.min(520, Math.max(250, ui.delaySec * 450));

      let activeCentroid = null;
      if (activeZoomIndex >= 0 && districts[activeZoomIndex] && ui.zoomPower > 1.01) {
        const { centroid } = this.getBestLabelPoint(districts[activeZoomIndex].feature, path);
        if (!isNaN(centroid[0])) {
          activeCentroid = centroid;
          // Shift focus slightly downward (H * 0.56) so Teardrop Pin above has plenty of headroom
          const desiredX = (W / 2 - centroid[0]) * ui.zoomPower;
          const desiredY = (H * 0.56 - centroid[1]) * ui.zoomPower;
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

      // Optional Real Satellite Layer in Regions Map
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

      // Map Labels (White Halo + Bold ONLY for Active Focus)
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
          if (isCurrent || ui.useRegionSatellite) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
            ctx.lineWidth = Math.max(2.5, fontSize * 0.25);
            ctx.strokeText(line, centroid[0], yPos);
          }
          ctx.fillStyle = '#090d16';
          ctx.fillText(line, centroid[0], yPos);
        });
      });

      ctx.restore();

      // Draw 3D Teardrop Location Pin Pointer in Screen Space
      if (activeDistObj && activeDistObj.revealed && activeCentroid) {
        const screenX = W / 2 + (activeCentroid[0] - W / 2) * this.cam.scale + this.cam.x;
        const screenY = H / 2 + (activeCentroid[1] - H / 2) * this.cam.scale + this.cam.y;
        this.drawFloatingSpotlightCard(ctx, W, H, activeDistObj, screenX, screenY, ui.cardTextStyle, ui.delaySec);
      }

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
