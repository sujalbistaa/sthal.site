/** A plain readout for a phone that does not show the scenes. Only loaded for /?check. */
export function check() {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const net = (navigator as { connection?: { effectiveType?: string; saveData?: boolean } }).connection;
  const facts = [
    navigator.userAgent,
    `screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}`,
    `asks for less motion: ${matchMedia('(prefers-reduced-motion: reduce)').matches}`,
    `visitor chose photographs: ${document.documentElement.dataset.motion === 'off'}`,
    `network ${net?.effectiveType ?? 'unknown'}, data saver ${net?.saveData ?? 'unknown'}`,
    `webgl2 ${!!gl}, ${gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : ''}`,
    `float ${!!gl?.getExtension('EXT_color_buffer_float')}, half ${!!gl?.getExtension('EXT_color_buffer_half_float')}, samples ${gl ? [...((gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null) ?? [])] : ''}, texture ${gl?.getParameter(gl.MAX_TEXTURE_SIZE)}`,
  ];
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;inset:auto 0 0;z-index:99;margin:0;padding:12px;background:#000;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap;word-break:break-word';
  document.body.append(box);
  const scenes = () => ['valley', 'report', 'river'].map((n) => {
    const s = document.querySelector<HTMLElement>(`[data-${n}]`);
    return `${n}: ${s?.classList.contains('live') ? 'running' : s?.classList.contains('still') ? 'photographs' : 'not started yet'}${s?.dataset.why ? `. ${s.dataset.why}` : ''}`;
  });
  const tell = () => (box.textContent = [...facts, ...scenes()].join('\n'));
  tell();
  setInterval(tell, 500);
}
