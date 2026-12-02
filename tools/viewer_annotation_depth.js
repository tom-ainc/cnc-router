// A world-space allowance along the viewing direction, in model millimetres.
// Screen position stays fixed; only the depth test moves toward the camera.
const ROUTER_ANNOTATION_BUFFER_MM = 25;
function routerAnnotationDepth(material) {
  if (material.userData.routerDepthBuffer) return;
  material.userData.routerDepthBuffer = true;
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.routerAnnotationBuffer = {value: ROUTER_ANNOTATION_BUFFER_MM};
    shader.vertexShader = 'uniform float routerAnnotationBuffer;\n' + shader.vertexShader;
    const end = shader.vertexShader.lastIndexOf('}');
    shader.vertexShader = shader.vertexShader.slice(0,end) + `
      // Preserve XY and perspective size while allowing nearby surfaces behind annotations.
      if (projectionMatrix[2][3] < -0.5) {
        float bufferedDepth = max(gl_Position.w - routerAnnotationBuffer, 0.001);
        float bufferedNdc = -projectionMatrix[2][2] + projectionMatrix[3][2] / bufferedDepth;
        gl_Position.z = max(-0.999999, bufferedNdc) * gl_Position.w;
      } else {
        gl_Position.z = max(-0.999999 * gl_Position.w,
          gl_Position.z + projectionMatrix[2][2] * routerAnnotationBuffer);
      }
    ` + shader.vertexShader.slice(end);
  };
  material.needsUpdate = true;
}
