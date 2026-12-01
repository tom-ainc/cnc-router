/* Cinema adapter, pinned to the vendored renderer. Only line materials are masked;
   surfaces are untouched. No readbacks, duplicate scene passes or idle render loop. */
window.createPaneGlass = function (viewer, host, rectangles) {
  const { scene, renderer, THREE } = viewer.three;
  const uniforms = {
    paneGlassRects: { value: new Float32Array(32 * 4) },
    paneGlassCount: { value: 0 },
    paneGlassViewport: { value: new THREE.Vector4() },
    paneGlassPaper: { value: new THREE.Color() },
  };
  const patched = new Map();
  const declarations = '\nuniform vec4 paneGlassRects[32];\nuniform int paneGlassCount;\nuniform vec4 paneGlassViewport;\nuniform vec3 paneGlassPaper;\n';
  const mask = `
    vec2 panePixel = vec2(gl_FragCoord.x / paneGlassViewport.z + paneGlassViewport.x,
      paneGlassViewport.y - gl_FragCoord.y / paneGlassViewport.w);
    float paneCover = 0.0;
    for (int paneIndex = 0; paneIndex < 32; paneIndex++) {
      if (paneIndex >= paneGlassCount) break;
      vec4 paneRect = paneGlassRects[paneIndex];
      vec2 paneInside = min(panePixel - paneRect.xy, paneRect.zw - panePixel);
      paneCover = max(paneCover, smoothstep(0.0, 2.0, min(paneInside.x, paneInside.y)));
    }
    gl_FragColor.rgb = mix(gl_FragColor.rgb, paneGlassPaper, paneCover * 0.97);
    gl_FragColor.a = mix(gl_FragColor.a, 1.0, paneCover * 0.97);
  `;
  function patch() {
    const present = new Set();
    scene.traverse(object => {
      // B-rep quad lines and the page's floor line overlay. Face materials never enter here.
      const wire = object.isLine || !!object.geometry?.getAttribute('instanceStart');
      if (!wire) return;
      for (const material of [object.material].flat().filter(Boolean)) {
        present.add(material);
        if (patched.has(material)) continue;
        const before = material.onBeforeCompile, key = material.customProgramCacheKey;
        patched.set(material, { before, key });
        material.onBeforeCompile = function (shader, render) {
          before.call(this, shader, render);
          Object.assign(shader.uniforms, uniforms);
          const end = shader.fragmentShader.lastIndexOf('}');
          shader.fragmentShader = declarations + shader.fragmentShader.slice(0, end) + mask + shader.fragmentShader.slice(end);
        };
        material.customProgramCacheKey = () => key.call(material) + '|pane-glass-v1';
        material.needsUpdate = true;
      }
    });
    // Overlay materials are replaced when the pose/theme changes. Do not retain them.
    for (const [material, old] of patched) if (!present.has(material)) {
      material.onBeforeCompile = old.before; material.customProgramCacheKey = old.key; patched.delete(material);
    }
  }
  const beforeScene = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) { beforeScene?.apply(this, args); patch(); };
  function update() {
    const canvas = renderer.domElement, rect = canvas.getBoundingClientRect();
    let regions = rectangles().filter(r => r.right > rect.left && r.left < rect.right && r.bottom > rect.top && r.top < rect.bottom);
    if (regions.length > 32) regions = [{ left: Math.min(...regions.map(r => r.left)), top: Math.min(...regions.map(r => r.top)), right: Math.max(...regions.map(r => r.right)), bottom: Math.max(...regions.map(r => r.bottom)) }];
    uniforms.paneGlassRects.value.fill(0);
    regions.forEach((r, i) => uniforms.paneGlassRects.value.set([r.left, r.top, r.right, r.bottom], i * 4));
    uniforms.paneGlassCount.value = regions.length;
    uniforms.paneGlassViewport.value.set(rect.left, rect.bottom, canvas.width / Math.max(1, rect.width), canvas.height / Math.max(1, rect.height));
    uniforms.paneGlassPaper.value.set(getComputedStyle(document.documentElement).getPropertyValue('--paper').trim());
    patch(); viewer.redraw();
  }
  return { update, get materialCount() { return patched.size; }, get regionCount() { return uniforms.paneGlassCount.value; }, dispose() {
    scene.onBeforeRender = beforeScene;
    for (const [material, old] of patched) { material.onBeforeCompile = old.before; material.customProgramCacheKey = old.key; material.needsUpdate = true; }
    patched.clear();
  } };
};
