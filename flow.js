(() => {
  const canvas = document.getElementById('flow');
  const home = document.getElementById('home');
  const toggle = document.getElementById('motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false});
  const fallback = () => { canvas.style.display = toggle.style.display = 'none'; };
  if (!gl) return fallback();

  const vertex = `#version 300 es
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform vec2 resolution, cursor;
    uniform float clock, paper;
    out vec4 pixel;
    float hash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    mat2 rotate(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float fall(float x) { return exp(-abs(x)); }
    void main() {
      vec2 uv = gl_FragCoord.xy/resolution;
      float radius = min(resolution.y*.288, resolution.x*.408);
      vec2 p = (uv-vec2(.5,.535))*resolution/radius - cursor*.048;
      p = rotate(-.228+.035*sin(clock*.11)+cursor.y*.08)*p;
      float r = max(length(p),.0001);
      vec2 dir = p/r;
      float d = r-1.;
      float aa = 1./radius;
      float outside = smoothstep(-aa,aa,d);
      float t = clock*.072;
      // A thin inclined disc mapped through a radial lens. The central shadow
      // masks the far side while the near lip crosses in front of it.
      vec2 q = p*(1.-.95/(r*r+.08));
      float y = q.y + .23 - .04*sin(t) + cursor.y*.13;
      float orbit = length(vec2(q.x, y*6.8));
      float radial = orbit-1.56;
      vec2 spin = rotate(t)*dir;
      float haze = noise(spin*4.+r*.6)*.62 + noise(spin*13.-r*.5)*.38;
      float bright = pow(max(0., dot(dir,normalize(vec2(-.78,.62)+cursor*.7))),5.);
      float rim = (.1+bright*1.35+.47*pow(max(0.,dir.x),7.))*(.48+haze);
      float corona = rim*(.55*fall(d*8.)+.23*fall(d*2.2))*outside;
      float edge = rim*(.91*fall(d/(aa+.002))+.32*fall(d*85.));
      float arc = fall((d-.026)*180.)*.18*rim;
      float rings = noise(vec2(orbit*41.,spin.x*3.+t))*.7+noise(vec2(orbit*127.,spin.y*5.-t))*.3;
      float disk = (.14*fall(radial*1.55)+.53*fall(radial*9.)+.34*fall(radial*63.));
      disk *= (.21+rings*rings*1.6)*outside*(1.-.36*dir.x);
      float lip = p.y+.32+.039*p.x*p.x+cursor.y*.095;
      float front = (.16*fall(lip*17.)+.33*fall(lip*105.))*smoothstep(.4,1.25,abs(p.x))*fall(p.x*.52);
      float light = .78*corona + edge + arc + .58*disk + .45*front;
      vec3 tint = mix(vec3(.47,.68,1.),vec3(1.,.83,.63),smoothstep(-.25,.86,dir.x));
      vec3 base = vec3(.012,.017,.027)+outside*vec3(.012,.021,.034);
      vec3 color = base + tint*light + .38*light*light;
      vec3 ink = vec3(.967,.958,.934)-vec3(.043,.039,.03)*outside;
      color = mix(color,ink-light*vec3(.76,.64,.51),paper);
      float grain = hash(gl_FragCoord.xy)-.5;
      color += grain*(.021+.12*min(1.,light));
      pixel = vec4(color,1.);
    }`;

  let program, uniforms, frame, last=0, time=0, paused=reduced.matches;
  let x=0, y=0, tx=0, ty=0;
  function init() {
    program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return fallback();
    gl.useProgram(program);
    uniforms = Object.fromEntries(['resolution','cursor','clock','paper'].map(k=>[k,gl.getUniformLocation(program,k)]));
    sync();
  }
  function draw() {
    gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);
    gl.uniform2f(uniforms.cursor,x,y);
    gl.uniform1f(uniforms.clock,time);
    gl.uniform1f(uniforms.paper,document.documentElement.dataset.theme==='light'?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function tick(now) {
    const dt = now-last;
    if (dt>=32) {
      last=now;
      time+=Math.min(dt,80)*.001;
      const k=1-Math.exp(-dt*.004);
      x+=(tx-x)*k;
      y+=(ty-y)*k;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    toggle.setAttribute('aria-pressed',String(paused));
    toggle.setAttribute('aria-label',paused?'播放动画':'暂停动画');
    if (!uniforms || home.hidden || document.hidden || gl.isContextLost()) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(2400000/(w*h)));
    if (canvas.width!==Math.round(w*scale)) canvas.width=Math.round(w*scale);
    if (canvas.height!==Math.round(h*scale)) canvas.height=Math.round(h*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    draw();
    last=performance.now();
    if (!paused) frame=requestAnimationFrame(tick);
  }
  window.addEventListener('pointermove',e=>{
    if (paused || home.hidden || e.pointerType==='touch') return;
    tx=e.clientX/innerWidth-.5;
    ty=.5-e.clientY/innerHeight;
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{tx=ty=0;});
  toggle.addEventListener('click',()=>{paused=!paused;sync();});
  reduced.addEventListener('change',e=>{paused=e.matches;sync();});
  new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(sync).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);});
  canvas.addEventListener('webglcontextrestored',init);
  window.addEventListener('palette',sync);
  document.addEventListener('visibilitychange',sync);
  init();
})();
