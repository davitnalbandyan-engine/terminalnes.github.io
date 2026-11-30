import * as THREE from 'three';

function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function createOctagonShape(radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  return shape;
}

function registerExplodable(obj, explodeDelta) {
  obj.userData.explodeBase = obj.position.clone();
  obj.userData.explodeDelta = new THREE.Vector3(...explodeDelta);
  return obj;
}

function createSharedMaterials(textures, isSoftwareGl) {
  const materials = {
    carbon: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.carbonMap,
      bumpMap: textures.carbonBumpMap,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.16,
    }),
    titanium: new THREE.MeshPhysicalMaterial({
      color: 0x9aa9be,
      bumpMap: textures.brushedBumpMap,
      bumpScale: 0.008,
      metalness: 0.9,
      roughness: 0.24,
      anisotropy: isSoftwareGl ? 0 : 0.7,
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x2a364b,
      bumpMap: textures.brushedBumpMap,
      bumpScale: 0.006,
      metalness: 0.84,
      roughness: 0.3,
    }),
    darkMatte: new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.22,
      roughness: 0.78,
    }),
    cobaltAnodized: new THREE.MeshPhysicalMaterial({
      color: 0x1a5cff,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xd98245,
      metalness: 0.94,
      roughness: 0.22,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xe6b94c,
      metalness: 0.96,
      roughness: 0.2,
    }),
    pcb: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pcbMap,
      bumpMap: textures.pcbBumpMap,
      bumpScale: 0.014,
      roughness: 0.56,
      metalness: 0.2,
    }),
    npuLid: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.npuLidMap,
      bumpMap: textures.brushedBumpMap,
      bumpScale: 0.004,
      metalness: 0.86,
      roughness: 0.24,
    }),
    opticalGlass: new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      metalness: 0.05,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.62,
      thickness: 0.6,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.52 : 1.0,
    }),
    thermalLens: new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
    }),
    emissiveCobalt: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d6cff,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.1,
    }),
    xrayShell: new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x0f3bbf,
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.2,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
    xrayEdge: new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.72,
    }),
  };

  return materials;
}

function attachXrayHelpers(root, xrayEdgeMat) {
  const meshRecords = [];
  const edgeLines = [];

  root.traverse((node) => {
    if (node.isMesh && !node.isInstancedMesh) {
      meshRecords.push({ mesh: node, originalMaterial: node.material });
      const edgesGeo = new THREE.EdgesGeometry(node.geometry, 24);
      const line = new THREE.LineSegments(edgesGeo, xrayEdgeMat);
      line.visible = false;
      line.raycast = () => {};
      node.add(line);
      edgeLines.push(line);
    } else if (node.isInstancedMesh) {
      meshRecords.push({ mesh: node, originalMaterial: node.material });
    }
  });

  return { meshRecords, edgeLines };
}

function enableShadows(root, enabled) {
  root.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = enabled;
      node.receiveShadow = enabled;
    }
  });
}

// ============================================================================
// 1. MECHATRONICS: Stabilized 3-Axis EO/IR Gimbal & Optical Payload
// ============================================================================
function buildMechatronicsAssembly(materials) {
  const root = new THREE.Group();
  root.name = 'mechatronics';
  const explodables = [];

  // Part 1: Octagonal Carbon Mounting Base Plate
  const baseGroup = new THREE.Group();
  const baseGeo = new THREE.ExtrudeGeometry(createOctagonShape(1.18), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const basePlate = new THREE.Mesh(baseGeo, materials.carbon);
  basePlate.position.y = 0.03;
  baseGroup.add(basePlate);

  // Instanced M4 Hex Socket Bolts around base flange
  const boltGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.06, 6);
  const bolts = new THREE.InstancedMesh(boltGeo, materials.titanium, 8);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    dummy.position.set(Math.cos(a) * 0.94, 0.2, Math.sin(a) * 0.94);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    bolts.setMatrixAt(i, dummy.matrix);
  }
  bolts.instanceMatrix.needsUpdate = true;
  bolts.computeBoundingSphere();
  baseGroup.add(bolts);

  // Vibration Isolator Dampers (4 corners)
  const damperGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.14, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const damper = new THREE.Mesh(damperGeo, materials.darkMatte);
    damper.position.set(Math.cos(a) * 0.72, 0.27, Math.sin(a) * 0.72);
    baseGroup.add(damper);
  }
  baseGroup.position.set(0, 0, 0);
  registerExplodable(baseGroup, [0, -0.15, 0]);
  explodables.push(baseGroup);
  root.add(baseGroup);

  // Part 2: Yaw Brushless Direct-Drive Motor Drum (LatheGeometry + Copper Stator)
  const yawMotorGroup = new THREE.Group();
  const motorProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.62, 0.06),
    new THREE.Vector2(0.62, 0.34),
    new THREE.Vector2(0.54, 0.38),
    new THREE.Vector2(0.42, 0.38),
    new THREE.Vector2(0.42, 0.48),
    new THREE.Vector2(0.0, 0.48),
  ];
  const motorHousing = new THREE.Mesh(
    new THREE.LatheGeometry(motorProfile, 32),
    materials.gunmetal
  );
  yawMotorGroup.add(motorHousing);

  // Visible Copper Stator Ring inside ventilated collar
  const statorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.075, 14, 32),
    materials.copper
  );
  statorRing.rotation.x = Math.PI / 2;
  statorRing.position.y = 0.21;
  yawMotorGroup.add(statorRing);

  // Anodized Cobalt Accent Collar
  const yawCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.59, 0.028, 12, 36),
    materials.cobaltAnodized
  );
  yawCollar.rotation.x = Math.PI / 2;
  yawCollar.position.y = 0.35;
  yawMotorGroup.add(yawCollar);

  yawMotorGroup.position.set(0, 0.32, 0);
  registerExplodable(yawMotorGroup, [0, 0.28, 0]);
  explodables.push(yawMotorGroup);
  root.add(yawMotorGroup);

  // Part 3: Articulated Yaw Pivot Group (holds Yoke, Roll Motor, Optical Turret)
  const yawRig = new THREE.Group();
  yawRig.position.set(0, 0.8, 0);
  root.add(yawRig);

  // CNC-Machined L-Yoke Arm (ExtrudeGeometry with bevels)
  const yokeGroup = new THREE.Group();
  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-0.32, 0);
  yokeShape.lineTo(0.95, 0);
  yokeShape.quadraticCurveTo(1.12, 0, 1.12, 0.18);
  yokeShape.lineTo(1.12, 1.05);
  yokeShape.quadraticCurveTo(1.12, 1.2, 0.96, 1.2);
  yokeShape.lineTo(0.82, 1.2);
  yokeShape.quadraticCurveTo(0.76, 1.2, 0.76, 1.05);
  yokeShape.lineTo(0.76, 0.32);
  yokeShape.lineTo(-0.32, 0.32);
  yokeShape.quadraticCurveTo(-0.44, 0.32, -0.44, 0.16);
  yokeShape.quadraticCurveTo(-0.44, 0, -0.32, 0);

  const yokeGeo = new THREE.ExtrudeGeometry(yokeShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  yokeGeo.translate(0, 0, -0.13);
  const yokeArm = new THREE.Mesh(yokeGeo, materials.titanium);
  yokeGroup.add(yokeArm);

  // Secondary counterweight arm on left side
  const leftYoke = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.28, 1.06, 0.08), {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
    materials.titanium
  );
  leftYoke.position.set(-0.92, 0.64, -0.11);
  yokeGroup.add(leftYoke);

  const bridgeBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.22, 0.26),
    materials.gunmetal
  );
  bridgeBar.position.set(0.02, 0.14, 0);
  yokeGroup.add(bridgeBar);

  // Braided Servo Cable Harness (TubeGeometry)
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.22, 0.14),
    new THREE.Vector3(0.86, 0.32, 0.24),
    new THREE.Vector3(1.06, 0.74, 0.2),
    new THREE.Vector3(0.92, 1.04, 0.08),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 28, 0.035, 10, false),
    materials.darkMatte
  );
  yokeGroup.add(cable);

  registerExplodable(yokeGroup, [0, 0.52, 0]);
  explodables.push(yokeGroup);
  yawRig.add(yokeGroup);

  // Part 4: Pitch Servo Drums (Left & Right)
  const pitchRightGroup = new THREE.Group();
  const drumGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.28, 24);
  drumGeo.rotateZ(Math.PI / 2);
  const rightDrum = new THREE.Mesh(drumGeo, materials.gunmetal);
  pitchRightGroup.add(rightDrum);
  const rightAccent = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.024, 12, 28),
    materials.cobaltAnodized
  );
  rightAccent.rotation.y = Math.PI / 2;
  rightAccent.position.x = 0.13;
  pitchRightGroup.add(rightAccent);
  pitchRightGroup.position.set(1.04, 1.04, 0);
  registerExplodable(pitchRightGroup, [0.85, 0.58, 0]);
  explodables.push(pitchRightGroup);
  yawRig.add(pitchRightGroup);

  const pitchLeftGroup = new THREE.Group();
  const leftDrum = new THREE.Mesh(drumGeo, materials.gunmetal);
  pitchLeftGroup.add(leftDrum);
  const leftAccent = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.024, 12, 28),
    materials.cobaltAnodized
  );
  leftAccent.rotation.y = Math.PI / 2;
  leftAccent.position.x = -0.13;
  pitchLeftGroup.add(leftAccent);
  pitchLeftGroup.position.set(-0.98, 1.04, 0);
  registerExplodable(pitchLeftGroup, [-0.85, 0.58, 0]);
  explodables.push(pitchLeftGroup);
  yawRig.add(pitchLeftGroup);

  // Part 5: Dual-Optic Sensor Turret Pod (Pitch-articulated)
  const turretPivot = new THREE.Group();
  turretPivot.position.set(0.03, 1.04, 0);
  yawRig.add(turretPivot);

  const podBodyGroup = new THREE.Group();
  const podShape = createRoundedRectShape(1.38, 0.88, 0.2);
  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 0.92,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  podGeo.center();
  const podShell = new THREE.Mesh(podGeo, materials.carbon);
  podBodyGroup.add(podShell);

  // Rear Aluminum Thermal Heatsink Block on Turret Back
  const rearFinGeo = new THREE.BoxGeometry(0.04, 0.62, 0.14);
  const rearFins = new THREE.InstancedMesh(rearFinGeo, materials.titanium, 10);
  for (let i = 0; i < 10; i++) {
    dummy.position.set(-0.45 + i * 0.1, 0, -0.54);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rearFins.setMatrixAt(i, dummy.matrix);
  }
  rearFins.instanceMatrix.needsUpdate = true;
  rearFins.computeBoundingSphere();
  podBodyGroup.add(rearFins);

  // Static Status Optic Bar (clean cobalt waveguide)
  const opticStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.04, 0.04),
    materials.emissiveCobalt
  );
  opticStrip.position.set(0, 0.36, 0.51);
  podBodyGroup.add(opticStrip);

  registerExplodable(podBodyGroup, [0, 0.72, -0.15]);
  explodables.push(podBodyGroup);
  turretPivot.add(podBodyGroup);

  // Part 6: Primary Telephoto Optical Lens Barrel & Glass Element
  const lensGroup = new THREE.Group();
  const barrelProfile = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, 0.24),
    new THREE.Vector2(0.33, 0.28),
    new THREE.Vector2(0.33, 0.42),
    new THREE.Vector2(0.29, 0.46),
    new THREE.Vector2(0.26, 0.42),
    new THREE.Vector2(0.26, 0.1),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 32);
  barrelGeo.rotateX(Math.PI / 2);
  const lensBarrel = new THREE.Mesh(barrelGeo, materials.gunmetal);
  lensGroup.add(lensBarrel);

  const focusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.022, 12, 32),
    materials.cobaltAnodized
  );
  focusRing.position.z = 0.22;
  lensGroup.add(focusRing);

  const lensGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
    materials.opticalGlass
  );
  lensGlass.rotation.x = Math.PI / 2;
  lensGlass.position.z = 0.24;
  lensGroup.add(lensGlass);

  // Inner aperture iris
  const apertureBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 24),
    materials.darkMatte
  );
  apertureBack.position.z = 0.2;
  lensGroup.add(apertureBack);

  lensGroup.position.set(-0.24, -0.02, 0.46);
  registerExplodable(lensGroup, [-0.15, 0.72, 0.85]);
  explodables.push(lensGroup);
  turretPivot.add(lensGroup);

  // Part 7: Secondary Thermal / LiDAR Aperture Barrel
  const thermalGroup = new THREE.Group();
  const thermalHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.22, 0.3, 24),
    materials.titanium
  );
  thermalHousing.rotation.x = Math.PI / 2;
  thermalHousing.position.z = 0.15;
  thermalGroup.add(thermalHousing);

  const thermalElement = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 24),
    materials.thermalLens
  );
  thermalElement.position.z = 0.305;
  thermalGroup.add(thermalElement);

  thermalGroup.position.set(0.38, -0.02, 0.46);
  registerExplodable(thermalGroup, [0.3, 0.72, 0.75]);
  explodables.push(thermalGroup);
  turretPivot.add(thermalGroup);

  return {
    root,
    explodables,
    animate(elapsed, _dt, explodeFactor, isSpinning) {
      if (isSpinning) {
        yawRig.rotation.y = Math.sin(elapsed * 0.65) * 0.34;
        turretPivot.rotation.x = Math.sin(elapsed * 0.95 + 0.6) * 0.16 - 0.05;
      } else {
        yawRig.rotation.y = THREE.MathUtils.lerp(yawRig.rotation.y, 0.14, 0.08);
        turretPivot.rotation.x = THREE.MathUtils.lerp(
          turretPivot.rotation.x,
          -0.06,
          0.08
        );
      }
      // Subtle counter-rotation of copper stator visible when exploded
      statorRing.rotation.z = elapsed * (isSpinning ? 1.1 : 0) * (0.4 + explodeFactor);
    },
  };
}

// ============================================================================
// 2. EMBEDDED SYSTEMS: Multi-Layer Edge NPU Compute Module & Carrier Board
// ============================================================================
function buildEmbeddedAssembly(materials) {
  const root = new THREE.Group();
  root.name = 'embedded';
  const explodables = [];
  const dummy = new THREE.Object3D();

  // Part 1: Aluminum Standoff Chassis Base Frame
  const chassisGroup = new THREE.Group();
  const chassisGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(3.25, 2.35, 0.18),
    {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    }
  );
  chassisGeo.rotateX(-Math.PI / 2);
  const chassisPlate = new THREE.Mesh(chassisGeo, materials.gunmetal);
  chassisPlate.position.y = 0.02;
  chassisGroup.add(chassisPlate);

  // 4 Machined Brass/Gold Standoff Pillars
  const standoffGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.24, 6);
  [
    [-1.4, -0.95],
    [1.4, -0.95],
    [-1.4, 0.95],
    [1.4, 0.95],
  ].forEach(([sx, sz]) => {
    const pillar = new THREE.Mesh(standoffGeo, materials.gold);
    pillar.position.set(sx, 0.22, sz);
    chassisGroup.add(pillar);
  });
  registerExplodable(chassisGroup, [0, -0.2, 0]);
  explodables.push(chassisGroup);
  root.add(chassisGroup);

  // Part 2: 8-Layer HDI Carrier PCB with Textured Copper Traces & SMD Array
  const pcbGroup = new THREE.Group();
  const pcbGeo = new THREE.BoxGeometry(3.12, 0.09, 2.22);
  const pcbMesh = new THREE.Mesh(pcbGeo, materials.pcb);
  pcbGroup.add(pcbMesh);

  // Gold PCIe / Edge Finger Connector Strip along front edge
  const pinGeo = new THREE.BoxGeometry(0.045, 0.02, 0.22);
  const edgePins = new THREE.InstancedMesh(pinGeo, materials.gold, 26);
  for (let i = 0; i < 26; i++) {
    dummy.position.set(-0.98 + i * 0.078, 0.052, 0.98);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    edgePins.setMatrixAt(i, dummy.matrix);
  }
  edgePins.instanceMatrix.needsUpdate = true;
  edgePins.computeBoundingSphere();
  pcbGroup.add(edgePins);

  // Instanced SMD Inductors & MLCC Capacitors
  const smdGeo = new THREE.BoxGeometry(0.11, 0.07, 0.08);
  const smds = new THREE.InstancedMesh(smdGeo, materials.darkMatte, 24);
  for (let i = 0; i < 24; i++) {
    const row = Math.floor(i / 8);
    const col = i % 8;
    const x = -1.28 + col * 0.14;
    const z = -0.78 + row * 0.22;
    dummy.position.set(x, 0.08, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    smds.setMatrixAt(i, dummy.matrix);
  }
  smds.instanceMatrix.needsUpdate = true;
  smds.computeBoundingSphere();
  pcbGroup.add(smds);

  // Shielded I/O Ports (USB-C, Gigabit Ethernet, Dual MIPI CSI, SMA RF Coax)
  const ethPort = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.44),
    materials.titanium
  );
  ethPort.position.set(-1.32, 0.2, 0.52);
  pcbGroup.add(ethPort);

  const usbPort = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.3),
    materials.titanium
  );
  usbPort.position.set(-1.38, 0.11, 0.04);
  pcbGroup.add(usbPort);

  // SMA Coax RF Connector (LatheGeometry)
  const smaProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.08, 0.14),
    new THREE.Vector2(0.08, 0.34),
    new THREE.Vector2(0.025, 0.34),
    new THREE.Vector2(0.025, 0.24),
  ];
  const smaGeo = new THREE.LatheGeometry(smaProfile, 20);
  smaGeo.rotateZ(-Math.PI / 2);
  const smaConn = new THREE.Mesh(smaGeo, materials.gold);
  smaConn.position.set(1.5, 0.18, -0.62);
  pcbGroup.add(smaConn);

  // Optical Edge Light-Pipe Waveguide
  const lightPipe = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.035, 0.055),
    materials.emissiveCobalt
  );
  lightPipe.position.set(1.02, 0.07, 0.94);
  pcbGroup.add(lightPipe);

  pcbGroup.position.set(0, 0.35, 0);
  registerExplodable(pcbGroup, [0, 0.12, 0]);
  explodables.push(pcbGroup);
  root.add(pcbGroup);

  // Part 3: NPU Compute Package (BGA Interposer + Laser-Etched IHS Lid + LPDDR5 RAM)
  const socGroup = new THREE.Group();
  const bgaSubstrate = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.07, 1.16),
    materials.darkMatte
  );
  socGroup.add(bgaSubstrate);

  const ihsLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.09, 0.96),
    materials.npuLid
  );
  ihsLid.position.y = 0.08;
  socGroup.add(ihsLid);

  // Twin LPDDR5 Memory Packages beside NPU
  const ramGeo = new THREE.BoxGeometry(0.32, 0.06, 0.56);
  const ram1 = new THREE.Mesh(ramGeo, materials.darkMatte);
  ram1.position.set(0.84, 0.02, -0.26);
  socGroup.add(ram1);
  const ram2 = new THREE.Mesh(ramGeo, materials.darkMatte);
  ram2.position.set(0.84, 0.02, 0.34);
  socGroup.add(ram2);

  // EMI RF Shield Can
  const rfCan = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.13, 0.62),
    materials.titanium
  );
  rfCan.position.set(-0.98, 0.05, -0.52);
  socGroup.add(rfCan);

  socGroup.position.set(0.08, 0.43, 0);
  registerExplodable(socGroup, [0, 0.58, 0]);
  explodables.push(socGroup);
  root.add(socGroup);

  // Part 4: Copper Vapor-Chamber Cold Plate & Dual Heatpipe Loops
  const copperGroup = new THREE.Group();
  const coldPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.07, 1.06),
    materials.copper
  );
  copperGroup.add(coldPlate);

  const pipeCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.04, 0.25),
    new THREE.Vector3(0.15, 0.04, 0.25),
    new THREE.Vector3(0.68, 0.22, 0.25),
    new THREE.Vector3(1.18, 0.26, 0.25),
  ]);
  const pipeCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.04, -0.25),
    new THREE.Vector3(0.15, 0.04, -0.25),
    new THREE.Vector3(0.68, 0.22, -0.25),
    new THREE.Vector3(1.18, 0.26, -0.25),
  ]);
  copperGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(pipeCurve1, 24, 0.045, 10, false), materials.copper)
  );
  copperGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(pipeCurve2, 24, 0.045, 10, false), materials.copper)
  );
  copperGroup.position.set(0.08, 0.59, 0);
  registerExplodable(copperGroup, [0, 1.02, 0]);
  explodables.push(copperGroup);
  root.add(copperGroup);

  // Part 5: CNC-Skived Finned Aluminum Heatsink Shroud (InstancedMesh 14 fins)
  const heatsinkGroup = new THREE.Group();
  const hsBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.08, 1.56),
    materials.gunmetal
  );
  heatsinkGroup.add(hsBase);

  const finGeo = new THREE.BoxGeometry(0.045, 0.42, 1.48);
  const finCount = 15;
  const fins = new THREE.InstancedMesh(finGeo, materials.titanium, finCount);
  for (let i = 0; i < finCount; i++) {
    dummy.position.set(-0.98 + i * 0.14, 0.24, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    fins.setMatrixAt(i, dummy.matrix);
  }
  fins.instanceMatrix.needsUpdate = true;
  fins.computeBoundingSphere();
  heatsinkGroup.add(fins);

  // Anodized Cobalt Top Retention Rail
  const railFront = new THREE.Mesh(
    new THREE.BoxGeometry(2.18, 0.06, 0.09),
    materials.cobaltAnodized
  );
  railFront.position.set(0, 0.44, 0.74);
  heatsinkGroup.add(railFront);
  const railBack = railFront.clone();
  railBack.position.z = -0.74;
  heatsinkGroup.add(railBack);

  heatsinkGroup.position.set(0.24, 0.72, 0);
  registerExplodable(heatsinkGroup, [0, 1.52, 0]);
  explodables.push(heatsinkGroup);
  root.add(heatsinkGroup);

  return {
    root,
    explodables,
    animate(elapsed, _dt, _explodeFactor, isSpinning) {
      if (isSpinning) {
        materials.emissiveCobalt.emissiveIntensity =
          1.15 + Math.sin(elapsed * 2.2) * 0.35;
      } else {
        materials.emissiveCobalt.emissiveIntensity = 1.25;
      }
    },
  };
}

// ============================================================================
// 3. RAPID HARDWARE R&D: Modular Autonomous UAV Airframe & Avionics Testbed
// ============================================================================
function buildPrototypingAssembly(materials) {
  const root = new THREE.Group();
  root.name = 'prototyping';
  const explodables = [];
  const propellers = [];

  // Part 1: Carbon Landing Skids (Grounded at y = 0)
  const skidsGroup = new THREE.Group();
  const createSkid = (xSign) => {
    const g = new THREE.Group();
    const runner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 2.05, 14),
      materials.carbon
    );
    runner.rotation.x = Math.PI / 2;
    runner.position.set(xSign * 0.88, 0.05, 0);
    g.add(runner);

    // Curved front/back skid struts
    [-0.54, 0.54].forEach((zOff) => {
      const strutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xSign * 0.88, 0.06, zOff),
        new THREE.Vector3(xSign * 0.74, 0.46, zOff * 0.86),
        new THREE.Vector3(xSign * 0.44, 0.72, zOff * 0.72),
      ]);
      const strut = new THREE.Mesh(
        new THREE.TubeGeometry(strutCurve, 16, 0.038, 10, false),
        materials.carbon
      );
      g.add(strut);
    });
    return g;
  };
  skidsGroup.add(createSkid(-1));
  skidsGroup.add(createSkid(1));
  registerExplodable(skidsGroup, [0, -0.18, 0]);
  explodables.push(skidsGroup);
  root.add(skidsGroup);

  // Part 2: Underslung Quick-Release Modular Sensor Payload Bay
  const payloadGroup = new THREE.Group();
  const bayBody = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.84, 1.08, 0.14), {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
    materials.gunmetal
  );
  bayBody.rotateX(Math.PI / 2);
  bayBody.position.set(0, 0.34, 0);
  payloadGroup.add(bayBody);

  // Forward optical dome window on payload bay
  const bellyLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 22, 16),
    materials.opticalGlass
  );
  bellyLens.position.set(0, 0.18, 0.56);
  payloadGroup.add(bellyLens);

  // Quick-swap anodized cobalt locking latches
  [-0.46, 0.46].forEach((lx) => {
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.12, 0.34),
      materials.cobaltAnodized
    );
    latch.position.set(lx, 0.24, 0);
    payloadGroup.add(latch);
  });
  payloadGroup.position.set(0, 0.28, 0);
  registerExplodable(payloadGroup, [0, -0.35, 0.55]);
  explodables.push(payloadGroup);
  root.add(payloadGroup);

  // Part 3: Core Carbon Central Airframe Deck & 4 Swept Motor Booms
  const frameGroup = new THREE.Group();
  const deckGeo = new THREE.ExtrudeGeometry(createOctagonShape(0.92), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  deckGeo.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, materials.carbon);
  frameGroup.add(deck);

  // Titanium Structural Spine Rails
  [-0.36, 0.36].forEach((rx) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 1.62),
      materials.titanium
    );
    rail.position.set(rx, 0.08, 0);
    frameGroup.add(rail);
  });

  // 4 Swept Carbon Booms + Clamp Collars
  const boomAngles = [
    Math.PI * 0.24,
    Math.PI * 0.76,
    -Math.PI * 0.24,
    -Math.PI * 0.76,
  ];
  boomAngles.forEach((angle) => {
    const boomLen = 1.68;
    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.068, boomLen, 16),
      materials.carbon
    );
    boom.rotation.z = Math.PI / 2;
    boom.rotation.y = -angle;
    boom.position.set(
      Math.cos(angle) * (0.52 + boomLen * 0.38),
      0.08,
      Math.sin(angle) * (0.52 + boomLen * 0.38)
    );
    frameGroup.add(boom);

    const clamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.18, 16),
      materials.titanium
    );
    clamp.rotation.z = Math.PI / 2;
    clamp.rotation.y = -angle;
    clamp.position.set(
      Math.cos(angle) * 0.86,
      0.08,
      Math.sin(angle) * 0.86
    );
    frameGroup.add(clamp);
  });
  frameGroup.position.set(0, 0.74, 0);
  registerExplodable(frameGroup, [0, 0.05, 0]);
  explodables.push(frameGroup);
  root.add(frameGroup);

  // Part 4: Internal Flight Controller & Edge Avionics Stack (visible when exploded or in X-Ray!)
  const avionicsGroup = new THREE.Group();
  const fcPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.06, 0.92),
    materials.pcb
  );
  avionicsGroup.add(fcPcb);

  const fcChip = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.07, 0.38),
    materials.npuLid
  );
  fcChip.position.y = 0.06;
  avionicsGroup.add(fcChip);

  const batteryPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.22, 0.44),
    materials.darkMatte
  );
  batteryPack.position.set(0, 0.18, -0.18);
  avionicsGroup.add(batteryPack);

  const batteryStrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.24, 0.1),
    materials.cobaltAnodized
  );
  batteryStrap.position.set(0, 0.18, -0.18);
  avionicsGroup.add(batteryStrap);

  avionicsGroup.position.set(0, 0.9, 0);
  registerExplodable(avionicsGroup, [0, 0.56, 0]);
  explodables.push(avionicsGroup);
  root.add(avionicsGroup);

  // Part 5: Sculpted Aerodynamic Carbon Top Canopy Shell + GNSS Telemetry Mast
  const canopyGroup = new THREE.Group();
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.56, -0.82);
  canopyShape.quadraticCurveTo(0, -1.04, 0.56, -0.82);
  canopyShape.lineTo(0.68, 0.25);
  canopyShape.quadraticCurveTo(0, 1.05, -0.68, 0.25);
  canopyShape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  canopyGeo.rotateX(Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, materials.carbon);
  canopyMesh.position.y = 0.2;
  canopyGroup.add(canopyMesh);

  // Cobalt Aero Trim Crest
  const crest = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.04, 1.18),
    materials.cobaltAnodized
  );
  crest.position.set(0, 0.29, 0.02);
  canopyGroup.add(crest);

  // GNSS Ceramic Puck Mast
  const mastStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.036, 0.36, 12),
    materials.titanium
  );
  mastStalk.position.set(0, 0.45, -0.34);
  canopyGroup.add(mastStalk);

  const gnssPuck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.19, 0.08, 24),
    materials.gunmetal
  );
  gnssPuck.position.set(0, 0.64, -0.34);
  canopyGroup.add(gnssPuck);

  const gnssRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.015, 10, 24),
    materials.emissiveCobalt
  );
  gnssRing.rotation.x = Math.PI / 2;
  gnssRing.position.set(0, 0.65, -0.34);
  canopyGroup.add(gnssRing);

  canopyGroup.position.set(0, 0.98, 0);
  registerExplodable(canopyGroup, [0, 1.1, 0]);
  explodables.push(canopyGroup);
  root.add(canopyGroup);

  // Part 6: 4 Brushless Outrunner Motors + Sculpted Airfoil Propellers
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.025);
  bladeShape.quadraticCurveTo(0.45, -0.075, 0.88, -0.04);
  bladeShape.quadraticCurveTo(0.96, 0, 0.88, 0.045);
  bladeShape.quadraticCurveTo(0.45, 0.07, 0, 0.025);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  bladeGeo.rotateX(-Math.PI / 2);

  boomAngles.forEach((angle, idx) => {
    const motorPod = new THREE.Group();
    const radius = 1.98;
    const mx = Math.cos(angle) * radius;
    const mz = Math.sin(angle) * radius;

    const motorMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.14, 20),
      materials.titanium
    );
    motorPod.add(motorMount);

    const motorBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.18, 24),
      materials.gunmetal
    );
    motorBell.position.y = 0.16;
    motorPod.add(motorBell);

    const copperCore = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 10, 20),
      materials.copper
    );
    copperCore.rotation.x = Math.PI / 2;
    copperCore.position.y = 0.12;
    motorPod.add(copperCore);

    // Propeller Hub + Dual Airfoil Blades
    const propGroup = new THREE.Group();
    propGroup.position.y = 0.28;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.08, 0.08, 16),
      materials.cobaltAnodized
    );
    propGroup.add(hub);

    const blade1 = new THREE.Mesh(bladeGeo, materials.darkMatte);
    blade1.rotation.x = 0.14;
    propGroup.add(blade1);

    const blade2 = new THREE.Mesh(bladeGeo, materials.darkMatte);
    blade2.rotation.y = Math.PI;
    blade2.rotation.x = -0.14;
    propGroup.add(blade2);

    propGroup.userData.spinDir = idx % 2 === 0 ? 1 : -1;
    propGroup.rotation.y = idx * 0.7;
    motorPod.add(propGroup);
    propellers.push(propGroup);

    motorPod.position.set(mx, 0.86, mz);
    registerExplodable(motorPod, [Math.cos(angle) * 0.72, 0.42, Math.sin(angle) * 0.72]);
    explodables.push(motorPod);
    root.add(motorPod);
  });

  return {
    root,
    explodables,
    animate(elapsed, dt, _explodeFactor, isSpinning) {
      if (isSpinning) {
        propellers.forEach((prop) => {
          prop.rotation.y += prop.userData.spinDir * dt * 11.5;
        });
        root.position.y = Math.sin(elapsed * 1.4) * 0.045;
      } else {
        root.position.y = THREE.MathUtils.lerp(root.position.y, 0, 0.1);
      }
    },
  };
}

export function createShowcaseAssemblies(textures, isSoftwareGl) {
  const materials = createSharedMaterials(textures, isSoftwareGl);

  const built = {
    mechatronics: buildMechatronicsAssembly(materials),
    embedded: buildEmbeddedAssembly(materials),
    prototyping: buildPrototypingAssembly(materials),
  };

  Object.values(built).forEach((assembly) => {
    enableShadows(assembly.root, !isSoftwareGl);
    assembly.xray = attachXrayHelpers(assembly.root, materials.xrayEdge);
  });

  return {
    assemblies: built,
    materials,
    setXrayMode(enabled) {
      Object.values(built).forEach((assembly) => {
        assembly.xray.meshRecords.forEach(({ mesh, originalMaterial }) => {
          mesh.material = enabled ? materials.xrayShell : originalMaterial;
        });
        assembly.xray.edgeLines.forEach((line) => {
          line.visible = enabled;
        });
      });
    },
    dispose() {
      Object.values(built).forEach((assembly) => {
        assembly.root.traverse((node) => {
          if (node.geometry) node.geometry.dispose();
        });
      });
      Object.values(materials).forEach((mat) => mat.dispose());
    },
  };
}
