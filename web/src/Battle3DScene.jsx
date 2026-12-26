
import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export default function Battle3DScene() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090d18");

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 9, 15);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(5, 10, 5);
    scene.add(light);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.35, 64),
      new THREE.MeshStandardMaterial({
        color: "#18243a",
        metalness: 0.5,
        roughness: 0.4
      })
    );
    floor.position.y = -0.2;
    scene.add(floor);

    const grid = new THREE.GridHelper(14, 28, "#426b9b", "#263750");
    grid.position.y = 0.01;
    scene.add(grid);

    function createUnit(x, z, color) {
      const group = new THREE.Group();

      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.55, 1.1, 4, 12),
        new THREE.MeshStandardMaterial({
          color,
          metalness: 0.35,
          roughness: 0.35
        })
      );
      body.position.y = 1;
      group.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 24, 24),
        new THREE.MeshStandardMaterial({ color: "#e5eaf2" })
      );
      head.position.y = 2;
      group.add(head);

      group.position.set(x, 0, z);
      scene.add(group);
      return group;
    }

    const units = [
      createUnit(-3, -2, "#36a9ff"),
      createUnit(0, -2, "#36a9ff"),
      createUnit(3, -2, "#36a9ff"),
      createUnit(-3, 2, "#ff5268"),
      createUnit(0, 2, "#ff5268"),
      createUnit(3, 2, "#ff5268")
    ];

    let animationId;

    function animate() {
      animationId = requestAnimationFrame(animate);
      units.forEach((unit, index) => {
        unit.position.y = Math.sin(Date.now() * 0.002 + index) * 0.06;
      });
      renderer.render(scene, camera);
    }
    animate();

    const resize = () => {
      if (!container.clientWidth || !container.clientHeight) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        width: "100%",
        height: "480px",
        borderRadius: "16px",
        overflow: "hidden",
        background: "#090d18"
      }}
    />
  );
}
