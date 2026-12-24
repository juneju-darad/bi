// A rabbit and a turtle in the style of a modern logo: few round shapes, flat tints, no outlines. Both look to the right and stand on y = 0, about 90 wide at scale 1.
const TAU = Math.PI * 2, mix = (a, b, q) => a + (b - a) * q;
const oval = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };

/** beat: position in the leap, 0 to 1. rest: 0 runs, 1 sits upright. ear: a small twitch, -1 to 1 */
export function rabbit(g, x, y, k, beat = 0, rest = 0, ear = 0, white = "#fff", shade = "#a9a9a9", tint = "#ff8f7a") {
  const u = Math.sin(beat * TAU) * (1 - rest), s = (u + 1) / 2, hop = Math.max(0, Math.sin(beat * TAU + 0.35)) * 14 * (1 - rest), s2 = (Math.sin(beat * TAU - 0.6) * (1 - rest) + 1) / 2, up = -hop;
  g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = "round"; g.lineJoin = "round";
  const leg = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
  if (rest < 0.5) { leg(shade, 6, -14, -17 + up, mix(-2, -28, s2), -9 + up, mix(15, -44, s2), -3 + up * mix(0.35, 1, s2)); leg(shade, 5.4, 21, -18 + up, mix(18, 33, s2), -11 + up, mix(2, 52, s2), -3 + up * mix(1, 0.6, s2)); }
  g.save(); g.translate(-14, -14 + up); g.rotate(mix(Math.cos(beat * TAU) * -0.13, -0.62, rest)); g.translate(14, 14);
  const long = s * 6 * (1 - rest), arch = (1 - s) * 7 * (1 - rest);
  g.fillStyle = shade; oval(g, -36 - long, -28, 5.4, 5.4);
  // one sweeping shape for back, belly and chest
  g.fillStyle = white; g.beginPath(); g.moveTo(-36 - long, -22); g.bezierCurveTo(-36 - long, -43 - arch, -6, -45 - arch, 16, -38); g.bezierCurveTo(30 + long, -34, 36 + long, -29, 32 + long, -22); g.bezierCurveTo(26 + long, -11, 8, -11 - arch, -10, -8 - arch * 0.4); g.bezierCurveTo(-26, -5, -36 - long, -8, -36 - long, -22); g.fill();
  g.save(); g.translate(33 + long, -33); g.rotate(rest * 0.62);
  const lean = mix(-1.1 + u * 0.12, -0.42 + ear * 0.12, rest);
  for (const [d, c] of [[0.26, shade], [0, white]]) { g.save(); g.translate(-4, -5); g.rotate(lean + d); g.fillStyle = c; g.beginPath(); g.moveTo(-4.4, 2); g.bezierCurveTo(-7.5, -14, -5, -31, 0.6, -36); g.bezierCurveTo(6, -30, 7.2, -13, 4.4, 2); g.fill(); if (!d) { g.fillStyle = tint; g.beginPath(); g.moveTo(-1.5, -6); g.bezierCurveTo(-3.2, -16, -2, -25, 0.6, -29); g.bezierCurveTo(3, -25, 3.4, -16, 2, -6); g.fill(); } g.restore(); }
  g.fillStyle = white; g.beginPath(); g.moveTo(-11, 2); g.bezierCurveTo(-11, -11, 4, -13, 12, -5); g.bezierCurveTo(18, 0, 19.5, 5, 14.5, 7.6); g.bezierCurveTo(7, 11, -11, 13, -11, 2); g.fill(); g.fillStyle = "#000"; oval(g, 6.5, -1.6, 2.2, 2.2); g.restore(); g.restore();
  if (rest < 0.5) { leg(white, 7.4, -19, -18 + up, mix(-2, -36, s), -10 + up, mix(18, -52, s), -3.4 + up * mix(0.3, 1, s)); leg(white, 6.4, 23, -20 + up, mix(18, 39, s), -11 + up, mix(-2, 57, s), -3 + up * mix(1, 0.55, s)); }
  else { leg(shade, 6, 12, -24, 13, -12, 12, -3); leg(white, 8, -18, -9, -20, -4, 1, -4); leg(white, 6.6, 17, -24, 20, -12, 19, -3); }
  g.restore();
}

/** step: position in the walk, 0 to 1. look: 0 head in, 1 head out */
export function turtle(g, x, y, k, step = 0, look = 1) {
  const a = Math.sin(step * TAU), b = Math.cos(step * TAU), up = Math.abs(a) * -0.9, skin = "#dff5e6", far = "#9fc9ae", T = ["#35b277", "#57c98f", "#8be0b0"];
  g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = "round"; g.lineJoin = "round";
  const leg = (hx, ang, c) => { g.save(); g.translate(hx, -14 + up); g.rotate(ang); g.fillStyle = c; g.beginPath(); g.roundRect(-6, 0, 12, 14 - up, 6); g.fill(); g.restore(); };
  leg(-14, -a * 0.42, far); leg(24, a * 0.42, far);
  const hx = 41 + look * 6 + b * 1.2, hy = -26 + up + a * 0.7; g.strokeStyle = skin; g.lineWidth = 11; g.beginPath(); g.moveTo(22, -16 + up); g.quadraticCurveTo(35, -14 + up, hx - 2, hy + 3); g.stroke(); g.fillStyle = skin; oval(g, hx + 2, hy, 10, 8.4, -0.08); g.fillStyle = "#000"; oval(g, hx + 5, hy - 1.6, 2.1, 2.1);
  // the shell: one dome, cut into flat facets
  g.save(); g.translate(0, up); g.beginPath(); g.moveTo(-36, -13); g.bezierCurveTo(-36, -36, -19, -48, 0, -48); g.bezierCurveTo(19, -48, 36, -36, 36, -13); g.closePath(); g.clip();
  const facet = (c, ...p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  facet(T[0], -40, -50, 40, -50, 40, -10, -40, -10); facet(T[2], -12, -39, 12, -39, 20, -25.5, 12, -12, -12, -12, -20, -25.5); facet(T[1], -12, -39, 12, -39, 19, -52, -19, -52); facet(T[1], 20, -25.5, 12, -12, 40, -12, 40, -25.5); facet(T[1], -20, -25.5, -12, -12, -40, -12, -40, -25.5);
  g.restore();
  leg(-21, a * 0.42, skin); leg(17, -a * 0.42, skin); g.restore();
}
