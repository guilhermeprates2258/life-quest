() => {
  const t0 = performance.now();
  const S = buildStatic(16);
  console.log('static', S.W, S.H, (performance.now()-t0).toFixed(0)+'ms', 'prims', S.env.prims.length);
  const cv = document.createElement('canvas'); cv.width=S.W; cv.height=S.H; const g=cv.getContext('2d');
  const id = g.createImageData(S.W,S.H); new Uint32Array(id.data.buffer).set(S.rb.col); g.putImageData(id,0,0);
  return cv.toDataURL();
}
