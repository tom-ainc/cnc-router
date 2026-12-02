// Screen-space packing shared by all annotation groups in a frame.
// Cards keep their anchor depth; only their camera-plane position changes.
let routerAnnotationRects = [];
function routerPlaceAnnotation(anchor, width, height, viewport, occupied) {
  const gap = 6, inset = 8;
  if (width + 2 * inset > viewport.width || height + 2 * inset > viewport.height) return null;
  const fit = (x, y) => {
    x = Math.max(inset + width / 2, Math.min(viewport.width - inset - width / 2, x));
    y = Math.max(inset + height / 2, Math.min(viewport.height - inset - height / 2, y));
    const rect = {x, y, left:x-width/2, right:x+width/2, top:y-height/2, bottom:y+height/2};
    if (occupied.some(r => rect.left < r.right+gap && rect.right > r.left-gap &&
      rect.top < r.bottom+gap && rect.bottom > r.top-gap)) return null;
    return rect;
  };
  let result = fit(anchor.x, anchor.y);
  // Candidate boundaries give the nearest free rectangle without a pixel-grid scan.
  if (!result) {
    const xs = new Set([anchor.x, inset+width/2, viewport.width-inset-width/2]);
    const ys = new Set([anchor.y, inset+height/2, viewport.height-inset-height/2]);
    for (const rect of occupied) {
      xs.add(rect.left-gap-width/2); xs.add(rect.right+gap+width/2);
      ys.add(rect.top-gap-height/2); ys.add(rect.bottom+gap+height/2);
    }
    const candidates = [];
    for (const x of xs) for (const y of ys) candidates.push({x,y,
      distance:(x-anchor.x)**2+(y-anchor.y)**2, sideways:Math.abs(x-anchor.x)});
    candidates.sort((a,b)=>a.distance-b.distance || a.sideways-b.sideways || a.y-b.y);
    for (const point of candidates) {
      result=fit(point.x,point.y);
      if (result) break;
    }
  }
  if (result) occupied.push(result);
  return result; // Hide a card if the viewport has no collision-free space.
}
