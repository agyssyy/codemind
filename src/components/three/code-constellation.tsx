"use client";

import { useEffect, useRef, useState } from "react";
import OrbitalFallback from "./orbital-fallback";

// Interactive 3D "code constellation": a translucent core, orbiting nodes
// connected by lines and a ring, on a faint floor grid. Drag to orbit, move
// the pointer for a gentle parallax. Renders transparently over the page.
export default function CodeConstellation({
  className = "",
  variant = "hero",
}: {
  className?: string;
  variant?: "hero" | "login";
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  // Start with the CSS orbital so the hero is never empty; upgrade to WebGL
  // when the context is healthy, fall back if the context is lost.
  const [mode, setMode] = useState<"orbital" | "webgl">("orbital");
  const [showOrbital, setShowOrbital] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      // Give the page's first paint room before loading Three.js.
      await new Promise((r) => setTimeout(r, 120));
      if (disposed) return;

      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch (e) {
        console.warn("[constellation] three import failed", e);
        setShowOrbital(true);
        return;
      }
      if (disposed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch (e) {
        console.warn("[constellation] renderer creation failed", e);
        setShowOrbital(true);
        return;
      }
      const smallScreen = window.matchMedia("(max-width: 768px)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, smallScreen ? 1.5 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.style.pointerEvents = "none";
      renderer.domElement.style.opacity = "0";
      renderer.domElement.style.transition = "opacity 600ms ease";
      renderer.domElement.setAttribute("aria-hidden", "true");
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
      camera.position.set(0, 0.4, variant === "login" ? 10.5 : 9.6);

      // --- Lights ---
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcfe2ff, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(4, 6, 5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x8fc4ff, 0.8);
      rim.position.set(-5, -2, -4);
      scene.add(rim);

      const ACCENT = new THREE.Color("#2f7cf6");
      const MINT = new THREE.Color("#9fe0b4");

      // --- Group that the user orbits ---
      const root = new THREE.Group();
      scene.add(root);

      const disposables: { dispose(): void }[] = [];
      const track = <T extends { dispose(): void }>(x: T): T => {
        disposables.push(x);
        return x;
      };

      // Core: glass-like icosahedron + glowing edges
      // Small procedural environment for clean reflections (no network fetch).
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0xdfeeff);
        const top = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        top.position.set(0, 6, 0);
        top.rotation.x = Math.PI / 2;
        envScene.add(top);
        const side = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x8fbfff }));
        side.position.set(-6, 0, -2);
        side.rotation.y = Math.PI / 2;
        envScene.add(side);
        const envRT = pmrem.fromScene(envScene, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.7;
        track(envRT);
        pmrem.dispose();
      } catch {
        // reflections are a nicety; never fatal
      }

      const coreGeo = track(new THREE.IcosahedronGeometry(1.05, 0));
      const coreMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xbfd9ff,
          roughness: 0.22,
          metalness: 0.35,
          transparent: true,
          opacity: 0.62,
          flatShading: true,
          clearcoat: 1,
          clearcoatRoughness: 0.15,
          envMapIntensity: 1.2,
        }),
      );
      const core = new THREE.Mesh(coreGeo, coreMat);
      root.add(core);

      const edgesGeo = track(new THREE.EdgesGeometry(coreGeo));
      const edgesMat = track(new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.75 }));
      const coreEdges = new THREE.LineSegments(edgesGeo, edgesMat);
      coreEdges.scale.setScalar(1.004);
      root.add(coreEdges);

      const innerGeo = track(new THREE.IcosahedronGeometry(0.55, 0));
      const innerMat = track(
        new THREE.MeshBasicMaterial({ color: 0x6ea8ff, wireframe: true, transparent: true, opacity: 0.35 }),
      );
      const inner = new THREE.Mesh(innerGeo, innerMat);
      root.add(inner);

      // Orbit ring
      const ringGeo = track(new THREE.TorusGeometry(2.55, 0.012, 6, 96));
      const ringMat = track(new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.35 }));
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.y = 0.35;
      root.add(ring);

      const ring2Geo = track(new THREE.TorusGeometry(3.15, 0.008, 6, 96));
      const ring2Mat = track(new THREE.MeshBasicMaterial({ color: 0x8fdcae, transparent: true, opacity: 0.3 }));
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.rotation.x = Math.PI * 0.62;
      ring2.rotation.y = -0.5;
      root.add(ring2);

      // Nodes (instanced spheres) in a loose spherical shell
      const NODES = smallScreen ? 34 : 54;
      const nodeGeo = track(new THREE.SphereGeometry(0.048, 10, 10));
      const nodeMat = track(
        new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.15, emissive: 0x1c4f9e, emissiveIntensity: 0.25 }),
      );
      const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, NODES);
      const dummy = new THREE.Object3D();
      const positions: import("three").Vector3[] = [];
      let seed = variant === "login" ? 7 : 11;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < NODES; i++) {
        const y = 1 - (i / (NODES - 1)) * 2;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = i * 2.399963 + rand() * 0.5;
        const r = 2.05 + rand() * 0.95;
        const x = Math.cos(theta) * radius * r;
        const z = Math.sin(theta) * radius * r;
        const yy = y * r * 0.82;
        dummy.position.set(x, yy, z);
        const s = 0.7 + rand() * 1.1;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        nodes.setMatrixAt(i, dummy.matrix);
        nodes.setColorAt(i, rand() > 0.72 ? MINT : ACCENT);
        positions.push(new THREE.Vector3(x, yy, z));
      }
      nodes.instanceMatrix.needsUpdate = true;
      if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
      root.add(nodes);

      // Connection lines between nearby nodes
      const linePos: number[] = [];
      const maxEdges = 72;
      let edges = 0;
      outer: for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          if (positions[i].distanceTo(positions[j]) < 0.95) {
            linePos.push(positions[i].x, positions[i].y, positions[i].z, positions[j].x, positions[j].y, positions[j].z);
            if (++edges >= maxEdges) break outer;
          }
        }
      }
      const lineGeo = track(new THREE.BufferGeometry());
      lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
      const lineMat = track(new THREE.LineBasicMaterial({ color: 0x5b9cf5, transparent: true, opacity: 0.22 }));
      const lines = new THREE.LineSegments(lineGeo, lineMat);
      root.add(lines);

      // Faint floor grid
      const grid = new THREE.GridHelper(16, 32, 0x9cc4f2, 0xd6e7fb);
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      for (const m of gridMats) {
        m.transparent = true;
        m.opacity = variant === "login" ? 0.28 : 0.5;
        m.depthWrite = false;
        track(m);
      }
      track(grid.geometry);
      grid.position.y = -2.35;
      scene.add(grid);

      // --- Interaction state ---
      const state = {
        rotX: 0,
        rotY: 0,
        velX: 0,
        velY: 0.12,
        targetX: 0,
        targetY: 0,
        pointerX: 0,
        pointerY: 0,
        dragging: false,
        lastX: 0,
        lastY: 0,
        visible: true,
      };

      const el = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        state.dragging = true;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        state.velX = 0;
        state.velY = 0;
        el.setPointerCapture?.(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        const rect = host.getBoundingClientRect();
        state.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        state.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        if (!state.dragging) return;
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        state.targetY += dx * 0.006;
        state.targetX += dy * 0.004;
        state.velY = dx * 0.35;
        state.velX = dy * 0.25;
      };
      const onPointerUp = (e: PointerEvent) => {
        state.dragging = false;
        el.releasePointerCapture?.(e.pointerId);
      };
      const onPointerLeave = () => {
        state.pointerX = 0;
        state.pointerY = 0;
      };
      el.addEventListener("pointerdown", onPointerDown);
      el.addEventListener("pointermove", onPointerMove);
      el.addEventListener("pointerup", onPointerUp);
      el.addEventListener("pointercancel", onPointerUp);
      el.addEventListener("pointerleave", onPointerLeave);

      // --- WebGL context loss/restore (mobile GPUs drop contexts under pressure) ---
      let contextDead = false;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextDead = true;
        renderer.setAnimationLoop(null);
        renderer.domElement.style.pointerEvents = "none";
        setShowOrbital(true);
      };
      const onContextRestored = () => {
        if (disposed) return;
        contextDead = false;
        resize();
        renderer.setAnimationLoop(loop);
      };
      el.addEventListener("webglcontextlost", onContextLost, false);
      el.addEventListener("webglcontextrestored", onContextRestored, false);

      // --- Sizing ---
      const resize = () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      resize();

      // Pause when offscreen or the tab is hidden.
      const io = new IntersectionObserver(
        (entries) => {
          state.visible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.02 },
      );
      io.observe(host);
      // --- Render loop ---
      const clock = new THREE.Clock();
      let frame = 0;
      let revealed = false;
      const loop = () => {
        const dt = Math.min(clock.getDelta(), 0.05);
        frame++;
        if (document.hidden || !state.visible || contextDead) return;

        if (!reduced) {
          // Idle auto-rotation, slowed while dragging, plus inertia afterwards.
          if (!state.dragging) {
            state.targetY += (0.12 * dt) / 1;
            state.targetX += state.velX * dt;
            state.targetY += state.velY * dt;
            state.velX *= Math.exp(-dt * 2.2);
            state.velY *= Math.exp(-dt * 2.2);
          }
        }
        // Parallax: the group leans a few degrees toward the pointer.
        const tiltX = state.pointerY * 0.12;
        const tiltY = state.pointerX * 0.16;
        state.rotX += (state.targetX + tiltX - state.rotX) * (1 - Math.exp(-dt * 5));
        state.rotY += (state.targetY + tiltY - state.rotY) * (1 - Math.exp(-dt * 5));

        root.rotation.x = state.rotX;
        root.rotation.y = state.rotY;
        inner.rotation.y = -frame * 0.004;
        inner.rotation.x = frame * 0.003;
        ring.rotation.z = frame * 0.002;
        ring2.rotation.z = -frame * 0.0015;
        grid.rotation.y = state.rotY * 0.35;

        renderer.render(scene, camera);
        if (!revealed && frame > 2) {
          revealed = true;
          // First real frames are on screen: swap the orbital for WebGL.
          setMode("webgl");
          renderer.domElement.style.opacity = "1";
          renderer.domElement.style.pointerEvents = "auto";
          setShowOrbital(false);
        }
      };
      renderer.setAnimationLoop(loop);

      // Gentle landing animation so the first frame is never static.
      root.scale.setScalar(0.001);
      const start = performance.now();
      const intro = () => {
        const t = Math.min(1, (performance.now() - start) / 900);
        const ease = 1 - Math.pow(1 - t, 3);
        root.scale.setScalar(0.82 + 0.18 * ease);
        if (t < 1 && !document.hidden) requestAnimationFrame(intro);
      };
      requestAnimationFrame(intro);

      cleanup = () => {
        renderer.setAnimationLoop(null);
        io.disconnect();
        ro.disconnect();
        el.removeEventListener("pointerdown", onPointerDown);
        el.removeEventListener("pointermove", onPointerMove);
        el.removeEventListener("pointerup", onPointerUp);
        el.removeEventListener("pointercancel", onPointerUp);
        el.removeEventListener("pointerleave", onPointerLeave);
        el.removeEventListener("webglcontextlost", onContextLost);
        el.removeEventListener("webglcontextrestored", onContextRestored);
        for (const d of disposables) d.dispose();
        nodes.dispose();
        renderer.dispose();
        // Release the GPU context right away so route changes never pile up
        // contexts (browsers cap them per page).
        try {
          renderer.forceContextLoss();
        } catch {}
        el.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [variant]);

  return (
    <div className={`relative ${className}`}>
      {showOrbital && (
        <div className="absolute inset-0 transition-opacity duration-500" style={{ opacity: mode === "webgl" ? 0 : 1 }}>
          <OrbitalFallback className="h-full w-full" />
        </div>
      )}
      <div ref={hostRef} className="pointer-events-none absolute inset-0" />
    </div>
  );
}
