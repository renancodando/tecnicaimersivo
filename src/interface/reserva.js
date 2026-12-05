/*! RNCWEB · arte de reserva em SVG procedural para quem não tem WebGL 2 */
export function desenharArteReserva(alvo) {
  const L = 1600, A = 900;
  const onda = (base, amp, fase, freq) => {
    let d = `M0 ${A}`;
    for (let x = 0; x <= L; x += 20) {
      const y = base + Math.sin(x * freq + fase) * amp + Math.sin(x * freq * 2.7 + fase * 1.7) * amp * 0.35;
      d += ` L${x} ${y.toFixed(1)}`;
    }
    return `${d} L${L} ${A} Z`;
  };
  alvo.innerHTML = `<svg viewBox="0 0 ${L} ${A}" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="rl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2420"/><stop offset=".25" stop-color="#0d0b0a"/><stop offset="1" stop-color="#080706"/></linearGradient>
      <linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#b44717" stop-opacity="0"/><stop offset=".5" stop-color="#e07a3e" stop-opacity=".85"/><stop offset="1" stop-color="#b44717" stop-opacity="0"/></linearGradient>
      <linearGradient id="rt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a332e"/><stop offset=".5" stop-color="#0b0a09"/><stop offset="1" stop-color="#5a2c14"/></linearGradient>
    </defs>
    <g transform="translate(1080 140) rotate(18)"><rect width="300" height="610" rx="46" fill="#a66a45"/><rect x="9" y="9" width="282" height="592" rx="38" fill="url(#rt)"/><circle cx="150" cy="40" r="9" fill="#000"/></g>
    <path d="${onda(720, 26, 0.4, 0.004)}" fill="url(#rl)"/>
    <path d="${onda(735, 14, 1.9, 0.006)}" fill="none" stroke="url(#rb)" stroke-width="2"/>
    <path d="${onda(770, 10, 3.1, 0.005)}" fill="none" stroke="url(#rb)" stroke-width="1.2" opacity=".6"/>
  </svg>`;
}
