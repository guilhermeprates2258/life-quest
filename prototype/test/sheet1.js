() => {
  const W = 8*44, H = 3*52 + 190;
  const rb = new RB(W, H);
  rb.clear(packHex('#3a4150'));
  // ground fill per cell to see contact
  const spec = {skin:1, hair:'messy', hairColor:1, eyes:0, sig:'#3f8b85', body:'tee', weapon:'pipe', head:null, back:null, acc:null};
  const faces = [0,1,2,3,4,5,6,7].map(i=>i*Math.PI/4);
  const draw = (sp, pose, face, cx, cy, a) => {
    const cam = makeCam(a, 0, 0);
    // place figure at world origin then shift camera so origin projects at (cx,cy)
    cam.ox = cx; cam.oy = cy;
    const fig = buildFigure(sp, pose, {x:0,y:0,z:0,face}, {obj: 1000});
    const before = new RB(W,H); before.copyFrom(rb);
    const bb = drawFigure(rb, cam, fig);
    if (bb) { const src = new RB(W,H); src.copyFrom(rb); outlinePass(rb, bb[0]-1, bb[1]-1, bb[2]+1, bb[3]+1, src); }
    drawDecals(rb, cam, fig, false);
  };
  faces.forEach((f,i)=> draw(spec, POSES.idle(0.3), f, 22+i*44, 44, 16));
  for (let i=0;i<8;i++) draw(Object.assign({}, spec, {body:'jacket', weapon:'machete', head:'headlamp', back:'backpack'}), POSES.walk(i*0.09, 1), Math.PI/4, 22+i*44, 96, 16);
  for (let i=0;i<8;i++) draw(Object.assign({}, spec, {body:'vest', weapon:'axe', head:'helmet', back:null, acc:'beltradio'}), POSES.attack(i/8), Math.PI/4*3, 22+i*44, 148, 16);
  // close-ups
  draw(spec, POSES.idle(0.3), Math.PI/4, 50, 330, 52);
  draw(Object.assign({}, spec, {body:'hoodie', weapon:'bat', back:'backpack'}), POSES.idle(0.3), Math.PI*0.75, 135, 330, 52);
  draw(Object.assign({}, spec, {body:'jacket', weapon:'machete', head:'headlamp', back:'backpack'}), POSES.idle(0.3), Math.PI*0.25+0.3, 220, 330, 52);
  draw(Object.assign({}, spec, {body:'cape', weapon:'gateaxe', head:'helmet', acc:'opradio'}), POSES.idle(0.3), -Math.PI*0.25, 305, 330, 52);
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  const id = g.createImageData(W,H); new Uint32Array(id.data.buffer).set(rb.col); g.putImageData(id,0,0);
  return cv.toDataURL();
}
