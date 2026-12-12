/* The Friction Detective — minimal dependency-free canvas plotting. */
(function (root) {
  'use strict';

  function niceStep(span, target) {
    const raw = span / Math.max(1, target);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  function fmtTick(v, step) {
    if (Math.abs(v) < step * 1e-6) return '0';
    const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    const s = v.toFixed(Math.min(d, 6));
    return Math.abs(v) >= 1000 ? Number(s).toLocaleString('en-US') : s;
  }

  class FDPlot {
    constructor(canvas, opts) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts || {};
      this.spec = null;
      this.pad = { l: 62, r: 14, t: 12, b: 42 };
      const pos = (e) => {
        const r = this.c.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return [pt.clientX - r.left, pt.clientY - r.top];
      };
      canvas.addEventListener('mousemove', (e) => this.opts.onHover && this.opts.onHover(this.hit(...pos(e)), pos(e)));
      canvas.addEventListener('mouseleave', () => this.opts.onHover && this.opts.onHover(null));
      canvas.addEventListener('click', (e) => this.opts.onClick && this.opts.onClick(this.hit(...pos(e)), this.toData(...pos(e))));
    }

    /* data ↔ pixel transforms (valid after draw) */
    X(x) { const s = this.s; return s.l + ((x - s.x0) / (s.x1 - s.x0)) * s.w; }
    Y(y) {
      const s = this.s;
      const v = s.log ? Math.log10(y) : y;
      return s.t + s.h - ((v - s.y0) / (s.y1 - s.y0)) * s.h;
    }
    toData(px, py) {
      const s = this.s; if (!s) return null;
      const x = s.x0 + ((px - s.l) / s.w) * (s.x1 - s.x0);
      const v = s.y0 + ((s.t + s.h - py) / s.h) * (s.y1 - s.y0);
      return { x, y: s.log ? Math.pow(10, v) : v, inside: px >= s.l && px <= s.l + s.w && py >= s.t && py <= s.t + s.h };
    }

    /* nearest measured point to a pixel position */
    hit(px, py) {
      if (!this.spec || !this.s) return null;
      let best = null, bd = 18 * 18;
      this.spec.series.forEach((se, si) => {
        if (se.type !== 'points' || se.hidden) return;
        const stride = Math.max(1, Math.floor(se.x.length / 1500));
        for (let i = 0; i < se.x.length; i += stride) {
          const y = se.y[i];
          if (!Number.isFinite(y) || (this.s.log && y <= 0)) continue;
          const dx = this.X(se.x[i]) - px, dy = this.Y(y) - py, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = { si, i, x: se.x[i], y, label: se.label, color: se.color }; }
        }
      });
      return best;
    }

    draw(spec) {
      this.spec = spec;
      const dpr = window.devicePixelRatio || 1;
      const W = this.c.clientWidth, H = this.c.clientHeight;
      if (this.c.width !== Math.round(W * dpr) || this.c.height !== Math.round(H * dpr)) {
        this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr);
      }
      const g = this.ctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const pad = this.pad;
      const s = (this.s = { l: pad.l, t: pad.t, w: Math.max(10, W - pad.l - pad.r), h: Math.max(10, H - pad.t - pad.b), log: !!spec.yLog });

      // ranges
      let [x0, x1] = spec.xRange;
      let [y0, y1] = spec.yRange;
      if (s.log) { y0 = Math.log10(Math.max(y0, 1e-6)); y1 = Math.log10(Math.max(y1, y0 * 10)); }
      if (x1 <= x0) x1 = x0 + 1;
      if (y1 <= y0) y1 = y0 + 1;
      Object.assign(s, { x0, x1, y0, y1 });

      // frame & grid
      g.font = '11.5px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      g.fillStyle = '#74767b'; g.strokeStyle = '#ecebe6'; g.lineWidth = 1;
      const xs = niceStep(x1 - x0, Math.max(3, Math.floor(s.w / 90)));
      g.textAlign = 'center'; g.textBaseline = 'top';
      for (let v = Math.ceil(x0 / xs) * xs; v <= x1 + 1e-9; v += xs) {
        const px = Math.round(this.X(v)) + 0.5;
        g.beginPath(); g.moveTo(px, s.t); g.lineTo(px, s.t + s.h); g.stroke();
        g.fillText(fmtTick(v, xs), px, s.t + s.h + 6);
      }
      g.textAlign = 'right'; g.textBaseline = 'middle';
      if (s.log) {
        for (let d = Math.floor(y0); d <= Math.ceil(y1); d++) {
          for (const m of [1, 2, 5]) {
            const v = m * Math.pow(10, d), lv = Math.log10(v);
            if (lv < y0 - 1e-9 || lv > y1 + 1e-9) continue;
            const py = Math.round(this.Y(v)) + 0.5;
            g.strokeStyle = m === 1 ? '#e2e0d9' : '#f1f0ec';
            g.beginPath(); g.moveTo(s.l, py); g.lineTo(s.l + s.w, py); g.stroke();
            g.fillText(v >= 1 ? String(v) : v.toPrecision(1), s.l - 6, py);
          }
        }
      } else {
        const ys = niceStep(y1 - y0, Math.max(3, Math.floor(s.h / 55)));
        for (let v = Math.ceil(y0 / ys) * ys; v <= y1 + 1e-9; v += ys) {
          const py = Math.round(this.Y(v)) + 0.5;
          g.strokeStyle = Math.abs(v) < ys * 1e-6 ? '#c9c6bc' : '#ecebe6';
          g.beginPath(); g.moveTo(s.l, py); g.lineTo(s.l + s.w, py); g.stroke();
          g.fillText(fmtTick(v, ys), s.l - 6, py);
        }
      }
      g.strokeStyle = '#bdb9ad';
      g.strokeRect(s.l + 0.5, s.t + 0.5, s.w, s.h);

      // axis labels
      g.fillStyle = '#4a4c50'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = '12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      g.fillText(spec.xLabel || '', s.l + s.w / 2, H - 6);
      g.save(); g.translate(13, s.t + s.h / 2); g.rotate(-Math.PI / 2); g.fillText(spec.yLabel || '', 0, 0); g.restore();

      g.save();
      g.beginPath(); g.rect(s.l, s.t, s.w, s.h); g.clip();

      // horizontal bands (target window) and vertical markers
      for (const b of spec.bands || []) {
        const ya = this.Y(b.y0), yb = this.Y(b.y1);
        g.fillStyle = b.color || 'rgba(46,107,58,0.14)';
        g.fillRect(s.l, Math.min(ya, yb), s.w, Math.max(1.5, Math.abs(yb - ya)));
        g.strokeStyle = 'rgba(46,107,58,0.55)'; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(s.l, ya); g.lineTo(s.l + s.w, ya); g.moveTo(s.l, yb); g.lineTo(s.l + s.w, yb); g.stroke();
        g.setLineDash([]);
      }
      for (const v of spec.vlines || []) {
        const px = this.X(v.x);
        g.strokeStyle = v.color || '#bdb9ad'; g.setLineDash(v.dash || [2, 3]);
        g.beginPath(); g.moveTo(px, s.t); g.lineTo(px, s.t + s.h); g.stroke(); g.setLineDash([]);
        if (v.label) { g.fillStyle = '#74767b'; g.textAlign = 'left'; g.font = '11px system-ui, sans-serif'; g.fillText(v.label, px + 4, s.t + 12); }
      }

      // series: points first (measurements), lines over them (models)
      const ordered = spec.series.filter((x) => !x.hidden).sort((a, b) => (a.type === 'points' ? 0 : 1) - (b.type === 'points' ? 0 : 1));
      for (const se of ordered) {
        if (se.type === 'points') {
          g.fillStyle = se.color;
          g.globalAlpha = se.alpha || 0.75;
          const r = se.r || 1.7;
          for (let i = 0; i < se.x.length; i++) {
            const y = se.y[i];
            if (!Number.isFinite(y) || (s.log && y <= 0)) continue;
            const px = this.X(se.x[i]), py = this.Y(y);
            g.fillRect(px - r, py - r, 2 * r, 2 * r);
          }
          g.globalAlpha = 1;
        } else {
          g.strokeStyle = se.color; g.lineWidth = se.width || 2; g.setLineDash(se.dash || []);
          g.beginPath();
          let pen = false;
          for (let i = 0; i < se.x.length; i++) {
            const y = se.y[i];
            if (!Number.isFinite(y) || (s.log && y <= 0)) { pen = false; continue; }
            const px = this.X(se.x[i]), py = this.Y(y);
            if (!pen) { g.moveTo(px, py); pen = true; } else g.lineTo(px, py);
          }
          g.stroke(); g.setLineDash([]); g.lineWidth = 1;
        }
      }

      // two-point tool
      if (spec.tool && spec.tool.length) {
        g.strokeStyle = '#2f5f9e'; g.fillStyle = '#2f5f9e'; g.lineWidth = 1.5;
        const pts = spec.tool.map((p) => [this.X(p.x), this.Y(p.y)]);
        if (pts.length === 2) { g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); g.stroke(); }
        for (const [px, py] of pts) { g.beginPath(); g.arc(px, py, 4.5, 0, 2 * Math.PI); g.fill(); }
        g.lineWidth = 1;
      }
      if (spec.crosshair) {
        const px = this.X(spec.crosshair.x), py = this.Y(spec.crosshair.y);
        g.strokeStyle = spec.crosshair.color || '#1c1d1f'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(px, py, 5, 0, 2 * Math.PI); g.stroke(); g.lineWidth = 1;
      }
      g.restore();
    }
  }

  root.FDPlot = FDPlot;
  root.FDPlotUtil = { niceStep, fmtTick };
})(typeof self !== 'undefined' ? self : this);
