"use client";

import { useEffect, useRef, useState } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";

/** Two photos divided by a moving waterline: refraction, light shafts and a bright edge below, clear air above. */
const FRAGMENT = `precision highp float;
varying vec2 v;uniform sampler2D A,B;uniform vec2 R;uniform float t,p,sa,sb,force;uniform vec2 m;uniform vec2 fa,fb;
float hash(float n){return fract(sin(n)*43758.5453);}
float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}
vec2 cover(vec2 u,float box,float img,vec2 f){vec2 s=box>img?vec2(1.,img/box):vec2(box/img,1.);return u*s+(1.-s)*f;}
void main(){
  float ar=R.x/R.y,x=v.x*ar;
  float base=mix(.5,-.3,p);
  float swell=.011*sin(x*3.1+t*.55)+.007*sin(x*6.7-t*.8)+.0035*sin(x*15.+t*1.3)+.0016*sin(x*31.-t*1.9);
  vec2 d=vec2(x-m.x*ar,v.y-m.y);float r=length(d);
  float ring=sin(r*46.-t*5.)*exp(-r*7.)*force;
  float line=base+swell+ring*.006;
  float dep=v.y-line;
  vec2 ua=vec2(v.x,(v.y+.5-base)/.62);
  vec3 air=texture2D(A,cover(clamp(ua,0.,1.),ar/.62,sa,fa)).rgb;
  vec2 wob=vec2(sin(v.y*21.+t*.8)+.5*sin(v.y*47.-t*1.1),sin(x*17.+t*.7))*.0017*(1.+2.*exp(-max(dep,0.)*9.));
  wob+=normalize(d+.0001)*ring*.011;
  vec2 ub=(v-.5)*(.9-.05*p)+.5+vec2(0.,.05*p-.012)+wob;
  vec3 sea=texture2D(B,cover(clamp(ub,0.,1.),ar,sb,fb)).rgb;
  float k=(x-ar*.62)/(.75+max(dep,0.)*.9);
  float shaft=noise(k*9.+t*.13)*noise(k*21.-t*.19);
  float below=max(dep,0.);
  sea+=vec3(.42,.78,.8)*shaft*shaft*1.05*exp(-below*2.5)*smoothstep(0.,.05,dep);
  sea=mix(sea,vec3(.10,.50,.56),.42*exp(-below*8.));
  float glint=exp(-below*85.)*(.5+.5*noise(x*26.+t*1.6));
  sea+=vec3(.6,.86,.86)*glint*.6;
  air*=1.-.3*smoothstep(-.035,0.,dep);
  float px=1.4/R.y;
  gl_FragColor=vec4(mix(air,sea,smoothstep(-px,px,dep)),1.);
}`;

function build(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/**
 * Brings the waterline banner to life. The photos underneath are ordinary images with a still waterline,
 * so the banner is complete without WebGL, without JavaScript and for people who limit motion.
 */
export function WaterSurface() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const stage = canvas?.parentElement;
    const section = stage?.parentElement;
    if (!canvas || !stage || !section || calm()) return;
    let progress = 0, visible = true, frame = 0, stopped = false;
    let draw: ((time: number) => void) | undefined;
    const pointer = { x: 0.6, y: 0.5, force: 0 };

    const onScroll = () => {
      const room = section.offsetHeight - stage.offsetHeight;
      progress = room > 0 ? Math.min(1, Math.max(0, (stage.getBoundingClientRect().top - section.getBoundingClientRect().top) / room)) : 0;
      section.style.setProperty("--p", progress.toFixed(4));
    };
    const onPointer = (e: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      pointer.x = (e.clientX - box.left) / box.width;
      pointer.y = (e.clientY - box.top) / box.height;
      pointer.force = Math.min(1, pointer.force + 0.08);
    };
    const loop = (time: number) => {
      frame = 0;
      draw?.(time / 1000);
      pointer.force *= 0.975;
      if (visible && !document.hidden && draw) frame = requestAnimationFrame(loop);
    };
    const wake = () => { if (!frame && visible && !document.hidden && draw && !stopped) frame = requestAnimationFrame(loop); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
    observer.observe(section);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    stage.addEventListener("pointermove", onPointer);
    document.addEventListener("visibilitychange", wake);

    const photos = [...stage.querySelectorAll<HTMLImageElement>("[data-water] img")];
    const gl = photos.length === 2 && !stage.querySelector("video") ? canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }) : null;
    const start = async () => {
      if (!gl) return;
      await Promise.all(photos.map((img) => img.decode()));
      const program = build(gl);
      if (stopped || !program) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(program, "a");
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      const at = (name: string) => gl.getUniformLocation(program, name);
      photos.forEach((img, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        // Throws for photos from another origin; the still version then stays in place.
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        gl.uniform1i(at(i ? "B" : "A"), i);
        gl.uniform1f(at(i ? "sb" : "sa"), img.naturalWidth / img.naturalHeight);
        const [fx, fy] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
        gl.uniform2f(at(i ? "fb" : "fa"), fx, fy);
      });
      const u = { R: at("R"), t: at("t"), p: at("p"), m: at("m"), force: at("force") };
      draw = (time) => {
        const ratio = Math.min(devicePixelRatio, 1.5);
        const w = Math.round(stage.clientWidth * ratio), h = Math.round(stage.clientHeight * ratio);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(u.R, w, h);
        gl.uniform1f(u.t, time % 3600);
        gl.uniform1f(u.p, progress);
        gl.uniform2f(u.m, pointer.x, pointer.y);
        gl.uniform1f(u.force, pointer.force);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      draw(performance.now() / 1000);
      canvas.dataset.ready = "";
      wake();
    };
    start().catch(() => { draw = undefined; });
    const lost = () => { draw = undefined; delete canvas.dataset.ready; };
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      stage.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="water-canvas" />;
}

/** Fine particles drifting behind the text, thicker the deeper the page goes. */
export function MarineSnow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || calm()) return;
    let frame = 0, visible = false, last = scrollY, drift = 0;
    const bits = Array.from({ length: 70 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() * 0.75, s: Math.random() * 6.28, i }));
    const size = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    const loop = (time: number) => {
      frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
      const { width: w, height: h } = canvas;
      drift += (scrollY - last) * 0.35; last = scrollY;
      drift *= 0.9;
      context.clearRect(0, 0, w, h);
      context.fillStyle = "#dff6f4";
      const depth = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
      const count = 22 + depth * (w < 700 ? 18 : 48);
      for (const b of bits) {
        if (b.i > count) break;
        b.y = (b.y + 0.00022 * b.z - (drift * b.z) / h / 9 + 1) % 1;
        context.globalAlpha = 0.1 + 0.34 * b.z * b.z;
        context.beginPath();
        context.arc((b.x + Math.sin(time / 4200 + b.s) * 0.012) * w, b.y * h, 0.5 + b.z * 1.25, 0, 6.28);
        context.fill();
      }
    };
    const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
    size();
    observer.observe(canvas);
    addEventListener("resize", size);
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); removeEventListener("resize", size); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return <canvas ref={ref} aria-hidden className="snow" />;
}

/** Shows how far down the page the visitor is, as a dive computer would. Decorative. */
export function DepthGauge({ max }: { max: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const update = () => {
      const p = Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)));
      ref.current?.style.setProperty("--d", p.toFixed(4));
      if (value.current) value.current.textContent = (p * max).toFixed(p * max < 10 ? 1 : 0);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => { removeEventListener("scroll", update); removeEventListener("resize", update); };
  }, [max]);
  return <div ref={ref} aria-hidden className="gauge"><div className="gauge-mark"><span ref={value}>0.0</span><small>m</small></div></div>;
}

/** Header that leaves while reading down and comes back on the way up. */
export function FloatHeader({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"top" | "away" | "shown">("top");
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    let last = scrollY;
    const update = () => {
      const y = scrollY;
      if (Math.abs(y - last) < 6 && y > 90) return;
      setState(y <= 90 ? "top" : y < last || ref.current?.contains(document.activeElement) ? "shown" : "away");
      last = y;
    };
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);
  return <header ref={ref} className="float-header" data-state={state} onFocus={() => setState((s) => (s === "away" ? "shown" : s))}>{children}</header>;
}
