() => {
  const W = 5*92, H = 210;
  const rb = new RB(W, H);
  rb.clear(packHex('#2b3240'));
  const base = {skin:1, hair:'messy', hairColor:1, eyes:2, sig:'#3f8b85', body:'tee', weapon:'pipe', head:null, back:null, acc:null};
  const draw = (sp, pose, face, cx, cy, a, sc) => {
    const cam = makeCam(a, cx, cy);
    const fig = buildFigure(sp, pose, {x:0,y:0,z:0,face}, {obj: 1000, scale: sc || 1});
    const bb = drawFigure(rb, cam, fig);
    if (bb) outlinePass(rb, bb[0]-1, bb[1]-1, bb[2]+1, bb[3]+1);
    drawDecals(rb, cam, fig, false);
  };
  const L = [
    Object.assign({}, base),
    Object.assign({}, base, {body:'hoodie', weapon:'bat', back:'backpack'}),
    Object.assign({}, base, {body:'jacket', weapon:'machete', head:'headlamp', back:'backpack'}),
    Object.assign({}, base, {body:'vest', weapon:'axe', acc:'beltradio', back:'backpack'}),
    Object.assign({}, base, {body:'cape', weapon:'gateaxe', head:'helmet', acc:'opradio'}),
  ];
  L.forEach((sp, i) => draw(sp, POSES.idle(0.3), Math.PI*0.25 + 0.25, 46 + i*92, 150, 62));
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  const id = g.createImageData(W,H); new Uint32Array(id.data.buffer).set(rb.col); g.putImageData(id,0,0);
  return cv.toDataURL();
}
