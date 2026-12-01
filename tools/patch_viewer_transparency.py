"""Reapply the router's transparency policy after updating vendored Cinema.

Cinema's B-rep edges already use screen-space pixel quads. Keep that renderer,
set translucent-part edges to half opacity, and use white edges / 10% surface
opacity in dark mode. Opaque parts and zero-opacity surfaces retain their state.
"""
from pathlib import Path

PATCHES = [
    ('face:{color:f.color||u,opacity:f.opacity,visible:f.visible,surface:f.surface,side:f.side},edge:{strokeWidth:f.strokeWidth,visible:f.visible,showThrough:f.showThrough,color:b?.faces.size===0?f.color||u||lt.edge:f.opacity<1&&this.themeName()==="dark"?"#bdc8d8":lt.edge}',
     'face:{color:f.color||u,opacity:f.opacity>0&&f.opacity<1&&this.themeName()==="dark"?.1:f.opacity,visible:f.visible,surface:f.surface,side:f.side},edge:{strokeWidth:f.opacity<1?1:f.strokeWidth,opacity:f.opacity<1?.5:1,visible:f.visible,showThrough:f.showThrough,color:b?.faces.size===0?f.color||u||lt.edge:f.opacity<1&&this.themeName()==="dark"?"#ffffff":lt.edge}'),
    ('t.surface==="wireframe"&&(t.hiddenEdges.material.uniforms.opacity.value=1);let i=t.render.depthMode',
     't.edges.material.uniforms.opacity.value=n.opacity??1,t.hiddenEdges.material.uniforms.opacity.value=n.opacity<1?n.opacity:t.surface==="wireframe"?1:lt.hiddenEdges;let i=t.render.depthMode'),
    ('o.material.transparent=l||i!=="normal",o.material.depthTest=i!=="xray"||l',
     'o.material.transparent=l||i!=="normal"||o===t.edges&&n.opacity<1,o.material.depthTest=i!=="xray"||l'),
]

if __name__ == '__main__':
    path = Path(__file__).resolve().parents[1] / 'page/cinema/cinema.js'
    source = path.read_text()
    for before, after in PATCHES:
        if source.count(after) == 1:
            continue
        if source.count(before) != 1:
            raise SystemExit('Cinema changed: review the transparency patch before applying it')
        source = source.replace(before, after, 1)
    path.write_text(source)
