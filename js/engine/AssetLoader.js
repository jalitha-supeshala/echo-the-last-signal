window.ECHO = window.ECHO || {};

(function (ECHO) {
  // Fast precomputed Filmic Dark-Gothic S-Curve LUT generator (zero Math.pow per pixel!)
  function buildGothicCurveLUT(shadowPow, sBlend) {
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      const crush = Math.pow(x, shadowPow);
      const sCurve = x * x * (3 - 2 * x);
      const v = (1 - sBlend) * crush + sBlend * sCurve;
      lut[i] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
    return lut;
  }

  // Category-tuned Gothic Realism Profiles (matches high-contrast hand-painted dark fantasy!)
  const GOTHIC_PROFILES = {
    stone: {
      lut: buildGothicCurveLUT(1.34, 0.42),
      sharpen: 1.24,
      sat: 1.12,
      coolShadow: 0.10
    },
    foliage: {
      lut: buildGothicCurveLUT(1.30, 0.42),
      sharpen: 1.12,
      sat: 1.20,
      coolShadow: 0.08
    },
    character: {
      lut: buildGothicCurveLUT(1.22, 0.36),
      sharpen: 0.92,
      sat: 1.16,
      coolShadow: 0.06
    },
    bg: {
      lut: buildGothicCurveLUT(1.18, 0.34),
      sharpen: 0.76,
      sat: 1.10,
      coolShadow: 0.05
    },
    emissive: {
      lut: buildGothicCurveLUT(1.06, 0.20),
      sharpen: 0.48,
      sat: 1.12,
      coolShadow: 0.0
    }
  };

  function classifyAssetRole(key) {
    if (!key) return null;
    // Never touch VFX sprite sheets or Nyra puppet (keep luminous magic & angelic wings silky!)
    if (key.startsWith('fx_') || key.startsWith('nyra_') || key === 's2_waterfall_tex') return null;
    if (key.startsWith('sm_') || key.startsWith('ls_') || key.startsWith('golem_')) return 'character';
    if (key.includes('crystal') || key.includes('lantern') || key === 'memory_fragment') return 'emissive';
    if (key.includes('tree') || key.includes('grass') || key.includes('foliage') || key.includes('flora') || key.includes('purple') || key.includes('banner')) return 'foliage';
    if (key.includes('stone') || key.includes('ground') || key.includes('arch') || key.includes('pillar') || key.includes('crumbling') || key.includes('crate') || key.includes('barricade') || key.includes('statue') || key.includes('gate') || key.includes('cage') || key.includes('chain') || key.includes('wheel') || key.includes('gear') || key.includes('lever') || key.includes('spikes') || key.includes('bell')) return 'stone';
    if (key.startsWith('bg_') || key.startsWith('s1_') || key.startsWith('s2_')) return 'bg';
    return null;
  }

  class AssetLoader {
    constructor() {
      this.images = {};
      this.lowRamMode = false;
      this.highResScale = 1.0; // Scales prop maxHeight up on ULTRA / EXTREMELY ULTRA for crisp textures
      this.realismEnabled = true;
      // Heavy per-pixel work (trim + Gothic realism) used to run synchronously
      // inside every img.onload, back-to-back — tens of millions of pixel ops
      // with no yield, which froze the tab for seconds at boot / S2 load.
      // Loaded images are now queued and processed ONE per macrotask, so the
      // browser stays responsive (loading bar keeps moving) while visuals stay
      // byte-identical: same functions, same order, just spread over time.
      this._processQueue = [];
      this._processDraining = false;
    }

    _drainProcessQueue() {
      if (this._processDraining) return;
      this._processDraining = true;
      const step = () => {
        const job = this._processQueue.shift();
        if (!job) { this._processDraining = false; return; }
        // The 15s stall timeout may already have settled this entry; skip it.
        if (job.entry.settled) { setTimeout(step, 0); return; }
        const { entry, key, img, options, resolve } = job;
        try {
          let processed = img;
          if (options.trim) {
            processed = this._trimSingle(img, options);
          } else if (this.lowRamMode && options.lowRamMaxW && img.width > options.lowRamMaxW) {
            const sc = options.lowRamMaxW / img.width;
            const cw = Math.max(1, Math.round(img.width * sc));
            const ch = Math.max(1, Math.round(img.height * sc));
            const c = document.createElement('canvas');
            c.width = cw;
            c.height = ch;
            const cctx = c.getContext('2d', { alpha: !options.opaque });
            cctx.imageSmoothingEnabled = true;
            cctx.imageSmoothingQuality = 'high';
            cctx.drawImage(img, 0, 0, cw, ch);
            processed = c;
          }
          // Apply Load-Time Gothic Realism Micro-Sharpening & Obsidian Contrast Pass!
          entry.img = this._applyGothicRealism(processed, key, options);
        } catch (_) {
          // Any processing failure falls back to the raw loaded image.
          entry.img = img;
        }
        entry.loaded = true;
        entry.failed = false;
        entry.settled = true;
        entry.loading = false;
        resolve(entry);
        // Yield to the browser between images so the tab never blocks.
        setTimeout(step, 0);
      };
      setTimeout(step, 0);
    }

    _cropTight(srcCanvas, x0, y0, x1, y1) {
      const w = Math.max(1, x1 - x0 + 1);
      const h = Math.max(1, y1 - y0 + 1);
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const octx = out.getContext('2d');
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(srcCanvas, x0, y0, w, h, 0, 0, w, h);
      return out;
    }

    // Alpha-safe once-at-load Unsharp-Mask Sharpening + Obsidian Gothic S-Curve Tone Mapping!
    // Substitutes center RGB for transparent neighbors -> ZERO dark halo fringes around cutouts!
    _applyGothicRealism(source, key, options) {
      if (!this.realismEnabled || this.lowRamMode) return source;
      const role = options.realismRole || classifyAssetRole(key);
      if (!role || !GOTHIC_PROFILES[role]) return source;

      const prof = GOTHIC_PROFILES[role];
      const w = source.width || 0;
      const h = source.height || 0;
      // Skip huge raw 4K sheets only if > 2600px wide so boot stays instant on mobile
      if (w < 8 || h < 8 || (w * h) > 3600000) return source;

      let workCanvas = source;
      let createdNew = false;
      try {
        if (workCanvas.tagName !== 'CANVAS') {
          workCanvas = document.createElement('canvas');
          workCanvas.width = w;
          workCanvas.height = h;
          createdNew = true;
          const wctx = workCanvas.getContext('2d', { willReadFrequently: true, alpha: !options.opaque });
          wctx.drawImage(source, 0, 0, w, h);
        }

        const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
        const imgData = ctx.getImageData(0, 0, w, h);
        const src = imgData.data;
        const orig = new Uint8ClampedArray(src);
        const lut = prof.lut;
        const sh = prof.sharpen;
        const sat = prof.sat;
        const cool = prof.coolShadow;
        const rowStride = w * 4;

        for (let y = 0; y < h; y++) {
          const yOff = y * rowStride;
          const upOff = (y > 0 ? y - 1 : 0) * rowStride;
          const dnOff = (y < h - 1 ? y + 1 : h - 1) * rowStride;

          for (let x = 0; x < w; x++) {
            const idx = yOff + x * 4;
            const a = orig[idx + 3];
            if (a <= 10) continue;

            const r0 = orig[idx];
            const g0 = orig[idx + 1];
            const b0 = orig[idx + 2];

            // Alpha-safe 5-tap cross unsharp-mask blur (never bleeds black transparent pixels!)
            const lIdx = yOff + (x > 0 ? x - 1 : 0) * 4;
            const rIdx = yOff + (x < w - 1 ? x + 1 : w - 1) * 4;
            const uIdx = upOff + x * 4;
            const dIdx = dnOff + x * 4;

            const lOk = orig[lIdx + 3] > 20;
            const rOk = orig[rIdx + 3] > 20;
            const uOk = orig[uIdx + 3] > 20;
            const dOk = orig[dIdx + 3] > 20;

            const br = ((lOk ? orig[lIdx] : r0) + (rOk ? orig[rIdx] : r0) + (uOk ? orig[uIdx] : r0) + (dOk ? orig[dIdx] : r0) + r0 * 2) * 0.1666667;
            const bg = ((lOk ? orig[lIdx + 1] : g0) + (rOk ? orig[rIdx + 1] : g0) + (uOk ? orig[uIdx + 1] : g0) + (dOk ? orig[dIdx + 1] : g0) + g0 * 2) * 0.1666667;
            const bb = ((lOk ? orig[lIdx + 2] : b0) + (rOk ? orig[rIdx + 2] : b0) + (uOk ? orig[uIdx + 2] : b0) + (dOk ? orig[dIdx + 2] : b0) + b0 * 2) * 0.1666667;

            let sr = r0 + (r0 - br) * sh;
            let sg = g0 + (g0 - bg) * sh;
            let sb = b0 + (b0 - bb) * sh;

            sr = sr < 0 ? 0 : (sr > 255 ? 255 : sr | 0);
            sg = sg < 0 ? 0 : (sg > 255 ? 255 : sg | 0);
            sb = sb < 0 ? 0 : (sb > 255 ? 255 : sb | 0);

            // Fast O(1) LUT Obsidian Gothic S-Curve Tone Map
            let gr = lut[sr];
            let gg = lut[sg];
            let gb = lut[sb];

            // Controlled saturation pop (vivid purple trees, crimson cape, electric cyan crystals!)
            const lum = 0.299 * gr + 0.587 * gg + 0.114 * gb;
            gr = lum + (gr - lum) * sat;
            gg = lum + (gg - lum) * sat;
            gb = lum + (gb - lum) * sat;

            // Subtle midnight-sapphire tint in deep shadows (eliminates muddy warm grey!)
            if (cool > 0 && lum < 115) {
              const dw = (115 - lum) / 115;
              gr *= (1 - cool * dw);
              gb *= (1 + cool * 0.72 * dw);
            }

            src[idx]     = gr < 0 ? 0 : (gr > 255 ? 255 : gr);
            src[idx + 1] = gg < 0 ? 0 : (gg > 255 ? 255 : gg);
            src[idx + 2] = gb < 0 ? 0 : (gb > 255 ? 255 : gb);
          }
        }

        ctx.putImageData(imgData, 0, 0);
        return workCanvas;
      } catch (_) {
        // Safe graceful fallback if browser security blocks getImageData (e.g. strict file:// WebView)
        if (createdNew && workCanvas) {
          workCanvas.width = 0;
          workCanvas.height = 0;
        }
        return source;
      }
    }

    _trimSingle(img, options) {
      let temp = null;
      try {
        const baseMaxH = Math.round((options.maxHeight || 480) * (this.lowRamMode ? 1.0 : this.highResScale));
        const maxH = this.lowRamMode ? Math.min(baseMaxH, 280) : Math.min(baseMaxH, 768);
        const scale = img.height > maxH ? maxH / img.height : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        temp = document.createElement('canvas');
        temp.width = w;
        temp.height = h;
        const tctx = temp.getContext('2d', { willReadFrequently: true });
        tctx.imageSmoothingEnabled = true;
        tctx.imageSmoothingQuality = 'high';
        tctx.drawImage(img, 0, 0, w, h);

        const data = tctx.getImageData(0, 0, w, h).data;
        let minX = w, minY = h, maxX = 0, maxY = 0;
        let found = false;

        for (let y = 0; y < h; y++) {
          const rowOff = y * w * 4;
          for (let x = 0; x < w; x++) {
            if (data[rowOff + x * 4 + 3] > 25) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              found = true;
            }
          }
        }

        if (!found) {
          temp.width = 0;
          temp.height = 0;
          return img;
        }
        const cropped = this._cropTight(temp, minX, minY, maxX, maxY);
        temp.width = 0;
        temp.height = 0;
        return cropped;
      } catch (_) {
        if (temp) {
          temp.width = 0;
          temp.height = 0;
        }
        return img;
      }
    }

    loadImage(key, src, options = {}) {
      const existing = this.images[key];
      if (existing && existing.src === src && (existing.loaded || existing.loading)) {
        return existing.promise;
      }

      const img = new Image();
      const entry = {
        img,
        src,
        group: options.group || 'core',
        loaded: false,
        failed: false,
        settled: false,
        loading: true,
        promise: null
      };

      let triedAlt = false;
      entry.promise = new Promise((resolve) => {
        // A stalled request (neither load nor error — e.g. a hung local
        // server) used to leave this promise pending forever, so boot / S2
        // load never finished. 15s timeout: mark failed and move on.
        const stallTimer = setTimeout(() => {
          if (entry.settled) return;
          try { img.src = ''; } catch (_) {}
          entry.loaded = false;
          entry.failed = true;
          entry.settled = true;
          entry.loading = false;
          resolve(entry);
        }, 15000);
        const settle = (fn) => { clearTimeout(stallTimer); fn(); };
        img.onload = () => {
          if (entry.settled) return; // stall timeout already handled it
          // Heavy processing runs in the queue (one image per macrotask) so
          // the tab stays responsive; the promise resolves when processed.
          this._processQueue.push({ entry, key, img, options, resolve: (e) => settle(() => resolve(e)) });
          this._drainProcessQueue();
        };
        img.onerror = () => {
          if (!triedAlt && options.altSrc) {
            triedAlt = true;
            img.src = options.altSrc;
            return;
          }
          settle(() => {
            entry.loaded = false;
            entry.failed = true;
            entry.settled = true;
            entry.loading = false;
            resolve(entry);
          });
        };
        img.src = src;
      });

      this.images[key] = entry;
      return entry.promise;
    }

    loadManifest(items, onProgress) {
      let settledCount = 0;
      const total = Math.max(1, items.length);
      const promises = items.map((item) =>
        this.loadImage(item.key, item.src, item.options || {}).then((entry) => {
          settledCount++;
          if (onProgress) onProgress(settledCount, total, entry);
          return entry;
        })
      );
      return Promise.all(promises);
    }

    unloadGroup(groupName) {
      const keys = Object.keys(this.images);
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const entry = this.images[key];
        if (entry && entry.group === groupName) {
          if (entry.img && entry.img.tagName === 'CANVAS') {
            entry.img.width = 0;
            entry.img.height = 0;
          } else if (entry.img) {
            entry.img.src = '';
          }
          delete this.images[key];
        }
      }
    }

    get(key) {
      const entry = this.images[key];
      return entry && entry.loaded ? entry.img : null;
    }
  }

  ECHO.AssetLoader = AssetLoader;
})(window.ECHO);
