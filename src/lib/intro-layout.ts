export type Box = { x: number; y: number; w: number; h: number };
export function introLayout(vw: number, vh: number) {
  const w = Math.min(vw * .86, 520), h = Math.min(w * .58, vh * .55);
  const x = (vw-w)/2, y = (vh-h)/2;
  const mascotSize = Math.min(w*.23, vh*.22, Math.max(0, vh-y-h+ h*.25));
  return {
    board: {x,y,w,h},
    title: {x:x+w*.1,y:y+h*.14,w:w*.8,h:h*.42},
    ribbonH: {x,y:y+h*.62,w,h:Math.min(36,h*.18)},
    ribbonV: {x:x+w*.47,y,w:w*.06,h},
    bow: {x:x+w*.5-Math.min(35,h*.18),y:y+h*.62-Math.min(20,h*.1),w:Math.min(70,h*.36),h:Math.min(60,h*.31)},
    mascot: {x:x+w-mascotSize,y:Math.min(vh-mascotSize,y+h*.76),w:mascotSize,h:mascotSize},
    skip: {x:vw-100,y:16,w:84,h:40},
  };
}
