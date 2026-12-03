class SatelliteLayer {
  constructor() {
    this.enabled = false;
    this.opacity = 0.85;
    this.tileCache = new Map();
    this.tileSize = 256;
  }

  lon2tile(lon, zoom) {
    return ((lon + 180) / 360) * Math.pow(2, zoom);
  }

  lat2tile(lat, zoom) {
    const rad = (lat * Math.PI) / 180;
    return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom);
  }

  tile2lon(x, z) {
    return (x / Math.pow(2, z)) * 360 - 180;
  }

  tile2lat(y, z) {
    const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z);
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  getTileImage(z, x, y) {
    const maxTile = Math.pow(2, z);
    const wrappedX = ((x % maxTile) + maxTile) % maxTile;
    if (y < 0 || y >= maxTile) return null;

    const key = `${z}/${wrappedX}/${y}`;
    if (this.tileCache.has(key)) {
      return this.tileCache.get(key);
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${wrappedX}`;
    this.tileCache.set(key, img);
    return img;
  }

  draw(ctx, projection, width, height, camScale = 1) {
    if (!this.enabled) return;

    // Determine geographic bounds visible on canvas
    const topLeft = projection.invert([0, 0]);
    const bottomRight = projection.invert([width, height]);
    if (!topLeft || !bottomRight) return;

    const minLon = Math.max(-179, Math.min(topLeft[0], bottomRight[0]));
    const maxLon = Math.min(179, Math.max(topLeft[0], bottomRight[0]));
    const minLat = Math.max(-85, Math.min(topLeft[1], bottomRight[1]));
    const maxLat = Math.min(85, Math.max(topLeft[1], bottomRight[1]));

    const lonSpan = Math.max(0.05, maxLon - minLon);
    let zoom = Math.round(Math.log2((360 / lonSpan) * (width / 256) * Math.min(2.5, camScale)));
    zoom = Math.max(4, Math.min(14, zoom));

    const xMin = Math.floor(this.lon2tile(minLon, zoom));
    const xMax = Math.floor(this.lon2tile(maxLon, zoom));
    const yMin = Math.floor(this.lat2tile(maxLat, zoom));
    const yMax = Math.floor(this.lat2tile(minLat, zoom));

    // Cap tile count to keep 30fps smooth
    if ((xMax - xMin + 1) * (yMax - yMin + 1) > 64) {
      zoom = Math.max(4, zoom - 1);
    }

    const txMin = Math.floor(this.lon2tile(minLon, zoom));
    const txMax = Math.floor(this.lon2tile(maxLon, zoom));
    const tyMin = Math.floor(this.lat2tile(maxLat, zoom));
    const tyMax = Math.floor(this.lat2tile(minLat, zoom));

    ctx.save();
    ctx.globalAlpha = this.opacity;

    for (let tx = txMin; tx <= txMax; tx++) {
      for (let ty = tyMin; ty <= tyMax; ty++) {
        const img = this.getTileImage(zoom, tx, ty);
        if (!img || !img.complete || img.naturalWidth === 0) continue;

        const wLon = this.tile2lon(tx, zoom);
        const eLon = this.tile2lon(tx + 1, zoom);
        const nLat = this.tile2lat(ty, zoom);
        const sLat = this.tile2lat(ty + 1, zoom);

        const p1 = projection([wLon, nLat]);
        const p2 = projection([eLon, sLat]);
        if (!p1 || !p2) continue;

        const drawW = p2[0] - p1[0] + 0.8;
        const drawH = p2[1] - p1[1] + 0.8;
        ctx.drawImage(img, p1[0], p1[1], drawW, drawH);
      }
    }

    ctx.restore();
  }
}

window.satelliteLayer = new SatelliteLayer();
