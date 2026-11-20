() => {
  const W = 8*46, H = 3*58 + 4*0 + 210;
  const rb = new RB(W, H);
  rb.clear(packHex('#4a5160'));
  const base = {skin:1, hair:'messy', hairColor:1, eyes:2, sig:'#3f8b85', body:'tee', weapon:'pipe', head:null, back:null, acc:null};
  const draw = (sp, pose, face, cx, cy, a, sc) => {
    const cam = makeCam(a, cx, cy);
    const fig = buildFigure(sp, pose, {x:0,y:0,z:0,face}, {obj: 1000, scale: sc || HERO_SCALE});
    const bb = drawFigure(rb, cam, fig);
    if (bb) outlinePass(rb, bb[0]-1, bb[1]-1, bb[2]+1, bb[3]+1);
    drawDecals(rb, cam, fig, false);
  };
  for (let i=0;i<8;i++) draw(base, POSES.idle(0.3), i*Math.PI/4, 23+i*46, 52, 16);
  for (let i=0;i<8;i++) draw(Object.assign({}, base, {body:'jacket', weapon:'machete', head:'headlamp', back:'backpack'}), POSES.walk(i*0.075, 1), Math.PI/4, 23+i*46, 110, 16);
  for (let i=0;i<8;i++) draw(Object.assign({}, base, {body:'vest', weapon:'axe', head:'helmet', acc:'beltradio'}), POSES.attack(i/8), Math.PI*3/4, 23+i*46, 168, 16);
  draw(base, POSES.idle(0.3), Math.PI/4, 46, 368, 56);
  draw(Object.assign({}, base, {body:'hoodie', weapon:'bat', back:'backpack', hair:'long', hairColor:3}), POSES.idle(0.3), Math.PI*0.75, 138, 368, 56);
  draw(Object.assign({}, base, {body:'jacket', weapon:'machete', head:'headlamp', back:'backpack'}), POSES.idle(0.3), Math.PI*0.25+0.35, 230, 368, 56);
  draw(Object.assign({}, base, {body:'cape', weapon:'gateaxe', head:'helmet', acc:'opradio'}), POSES.idle(0.3), Math.PI*0.15, 322, 368, 56);
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  const id = g.createImageData(W,H); new Uint32Array(id.data.buffer).set(rb.col); g.putImageData(id,0,0);
  return cv.toDataURL();
}
