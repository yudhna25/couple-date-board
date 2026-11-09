export type Box = { x: number; y: number; w: number; h: number };
export function introLayout(vw: number, vh: number) {
  const w = Math.min(vw * .86, 520), h = Math.min(w * .58, vh * .55);
  const x = (vw-w)/2, y = (vh-h)/2;
  const mascotSize = w * .35;
  const bowW = Math.min(70, h * .30), bowH = Math.min(60, h * .24);
  const crossX = x + w * .83, crossY = y + h * .81;
  return {
    board: {x,y,w,h},
    title: {x:x+w*.08,y:y+h*.1,w:w*.58,h:h*.44},
    ribbonH: {x,y:crossY-Math.min(36,h*.14)/2,w,h:Math.min(36,h*.14)},
    ribbonV: {x:crossX-w*.03,y,w:w*.06,h},
    bow: {x:crossX-bowW/2,y:crossY-bowH/2,w:bowW,h:bowH},
    mascot: {x:Math.min(vw-mascotSize,x+w-mascotSize*.5),y:Math.min(vh-mascotSize,y+h*.65),w:mascotSize,h:mascotSize},
    skip: {x:vw-100,y:16,w:84,h:44},
  };
}
