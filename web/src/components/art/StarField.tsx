"use client";

import { useEffect, useRef } from "react";

/**
 * Three.js 星空层：缓慢旋转、闪烁的星点。
 * 只在需要时动态加载 three，用户设置了“减少动态效果”时只画一帧。
 */
export function StarField({ count = 260, className = "" }: { count?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed) return;
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
      camera.position.z = 10;

      const positions = new Float32Array(count * 3);
      const phases = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 26;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
        phases[i] = Math.random() * Math.PI * 2;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute("phase", new THREE.BufferAttribute(phases, 1));

      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uScale: { value: renderer.getPixelRatio() } },
        vertexShader: `
          attribute float phase;
          uniform float uTime;
          uniform float uScale;
          varying float vAlpha;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + phase);
            vAlpha = twinkle;
            gl_PointSize = (1.4 + 2.2 * fract(phase * 3.7)) * uScale * (8.0 / -mv.z);
          }`,
        fragmentShader: `
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float glow = smoothstep(0.5, 0.0, d);
            gl_FragColor = vec4(1.0, 0.96, 0.88, glow * vAlpha);
          }`,
      });
      const points = new THREE.Points(geometry, material);
      scene.add(points);

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let frame = 0;
      const start = performance.now();
      const draw = () => {
        const t = (performance.now() - start) / 1000;
        material.uniforms.uTime.value = t;
        points.rotation.z = t * 0.01;
        points.rotation.y = Math.sin(t * 0.05) * 0.05;
        renderer.render(scene, camera);
        if (!reduce) frame = requestAnimationFrame(draw);
      };
      draw();

      const resize = () => {
        const w = host.clientWidth || 1;
        const h = host.clientHeight || 1;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        if (reduce) renderer.render(scene, camera);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(host);

      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [count]);

  return <div ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`} />;
}
