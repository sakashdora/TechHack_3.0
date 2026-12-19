import * as THREE from 'three';
import {
  FinishId,
  KONARK_DIMENSIONS,
  MATERIAL_FINISHES,
  getMinorSpokeBeadRadii,
  getSpokeDescriptors,
} from './geometryMath';
import { KonarkTextureSet } from './textures';

export interface KonarkWheelRig {
  rootGroup: THREE.Group;
  wheelAssembly: THREE.Group;
  applyFinish: (finishId: FinishId) => void;
  dispose: () => void;
}

/**
 * Helper to create concentric rings of instanced carved stone beads in the XY plane.
 */
function createBeadRingInstancedMesh(
  beadGeo: THREE.BufferGeometry,
  material: THREE.Material,
  rings: Array<{ radius: number; count: number; z: number; scale?: number; phaseOffset?: number }>,
): THREE.InstancedMesh {
  const total = rings.reduce((acc, r) => acc + r.count, 0);
  const inst = new THREE.InstancedMesh(beadGeo, material, total);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const ring of rings) {
    const s = ring.scale ?? 1;
    const phase = ring.phaseOffset ?? 0;
    for (let i = 0; i < ring.count; i++) {
      const a = phase + (i / ring.count) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * ring.radius, Math.sin(a) * ring.radius, ring.z);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(s, s, s * 0.72);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

/**
 * 2D profile of one Konark major wide spoke along +Y from hub to inner rim,
 * with the iconic diamond/lozenge medallion housing around r = 1.24.
 */
function createMajorSpokeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.175, 0.54);
  s.lineTo(-0.165, 0.80);
  s.quadraticCurveTo(-0.24, 0.96, -0.345, 1.24);
  s.quadraticCurveTo(-0.23, 1.50, -0.155, 1.66);
  s.lineTo(-0.142, 2.26);
  s.quadraticCurveTo(-0.165, 2.46, -0.245, 2.57);
  s.lineTo(0.245, 2.57);
  s.quadraticCurveTo(0.165, 2.46, 0.142, 2.26);
  s.lineTo(0.155, 1.66);
  s.quadraticCurveTo(0.23, 1.50, 0.345, 1.24);
  s.quadraticCurveTo(0.24, 0.96, 0.165, 0.80);
  s.lineTo(0.175, 0.54);
  s.closePath();
  return s;
}

/**
 * Raised diamond lotus-petal relief frame sitting proud on both faces of each major spoke.
 */
function createSpokeDiamondBezelShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.595);
  shape.quadraticCurveTo(-0.215, 1.445, -0.318, 1.24);
  shape.quadraticCurveTo(-0.215, 1.035, 0, 0.885);
  shape.quadraticCurveTo(0.215, 1.035, 0.318, 1.24);
  shape.quadraticCurveTo(0.215, 1.445, 0, 1.595);
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, KONARK_DIMENSIONS.medallionCenterRadius, 0.19, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return shape;
}

/**
 * Single minor beaded spoke (LatheGeometry along +Y) with authentic Konark bead-and-reel turning:
 * 12 rounded lotus beads separated by crisp narrow raised collar fillets, anchored by a
 * molded lotus socket at the hub and a 3-tier sculpted lotus-calyx capital at the inner rim.
 */
function createMinorSpokeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const startY = 0.56;
  const endY = 2.56;

  // Molded lotus socket collar emerging from the hub
  pts.push(new THREE.Vector2(0.01, startY));
  pts.push(new THREE.Vector2(0.098, startY + 0.018));
  pts.push(new THREE.Vector2(0.114, startY + 0.055));
  pts.push(new THREE.Vector2(0.086, startY + 0.095));
  pts.push(new THREE.Vector2(0.098, startY + 0.12));
  pts.push(new THREE.Vector2(0.058, startY + 0.155));

  const beadRadii = getMinorSpokeBeadRadii();
  const halfStep = (beadRadii[1] - beadRadii[0]) * 0.5;

  for (let i = 0; i < beadRadii.length; i++) {
    const yc = beadRadii[i];
    const t = i / (beadRadii.length - 1);
    const rNeck = 0.043 - t * 0.005;
    const rReel = rNeck + 0.017;
    const rCrown = 0.083 - t * 0.009;

    // Fine raised dividing reel fillet before bead
    if (i > 0) {
      pts.push(new THREE.Vector2(rNeck, yc - halfStep * 0.96));
      pts.push(new THREE.Vector2(rReel, yc - halfStep * 0.87));
      pts.push(new THREE.Vector2(rNeck, yc - halfStep * 0.78));
    } else {
      pts.push(new THREE.Vector2(rNeck, yc - halfStep * 0.86));
    }

    // Plump turned lotus bead
    pts.push(new THREE.Vector2(rCrown * 0.82, yc - halfStep * 0.44));
    pts.push(new THREE.Vector2(rCrown, yc - halfStep * 0.12));
    pts.push(new THREE.Vector2(rCrown, yc + halfStep * 0.12));
    pts.push(new THREE.Vector2(rCrown * 0.82, yc + halfStep * 0.44));
    pts.push(new THREE.Vector2(rNeck, yc + halfStep * 0.78));
  }

  // 3-tier sculpted lotus-calyx capital anchoring into inner rim
  pts.push(new THREE.Vector2(0.072, endY - 0.135));
  pts.push(new THREE.Vector2(0.094, endY - 0.105));
  pts.push(new THREE.Vector2(0.076, endY - 0.08));
  pts.push(new THREE.Vector2(0.112, endY - 0.045));
  pts.push(new THREE.Vector2(0.118, endY - 0.015));
  pts.push(new THREE.Vector2(0.01, endY));

  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Symmetrical profiled monolithic outer felly (rim body) across z = 0 with stepped tread grooves.
 */
function createOuterRimBodyGeometry(): THREE.LatheGeometry {
  const rIn = KONARK_DIMENSIONS.innerRimRadius;
  const rOut = KONARK_DIMENSIONS.outerRadius;
  const hD = KONARK_DIMENSIONS.rimDepth / 2; // 0.26

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rIn, -hD + 0.03),
    new THREE.Vector2(rIn + 0.03, -hD),
    new THREE.Vector2(rOut - 0.04, -hD),
    new THREE.Vector2(rOut, -hD + 0.04),
    // Outer tread sculpted stepped channels (symmetrical around z = 0)
    new THREE.Vector2(rOut, -0.155),
    new THREE.Vector2(rOut - 0.034, -0.125),
    new THREE.Vector2(rOut - 0.034, -0.078),
    new THREE.Vector2(rOut + 0.014, -0.052),
    new THREE.Vector2(rOut + 0.014, 0.052),
    new THREE.Vector2(rOut - 0.034, 0.078),
    new THREE.Vector2(rOut - 0.034, 0.125),
    new THREE.Vector2(rOut, 0.155),
    new THREE.Vector2(rOut, hD - 0.04),
    new THREE.Vector2(rOut - 0.04, hD),
    new THREE.Vector2(rIn + 0.03, hD),
    new THREE.Vector2(rIn, hD - 0.03),
    // Inner rim stepped seat for spokes
    new THREE.Vector2(rIn, 0.135),
    new THREE.Vector2(rIn + 0.022, 0.105),
    new THREE.Vector2(rIn + 0.022, -0.105),
    new THREE.Vector2(rIn, -0.135),
    new THREE.Vector2(rIn, -hD + 0.03),
  ];

  const geo = new THREE.LatheGeometry(profile, 72);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Perfectly symmetrical broad lotus hub collar (Padma-Nabhi) spanning z = -0.35 to +0.35.
 */
function createSymmetricalHubCollarGeometry(): THREE.LatheGeometry {
  const rHub = KONARK_DIMENSIONS.hubRadius;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.35),
    new THREE.Vector2(0.32, -0.35),
    new THREE.Vector2(rHub - 0.045, -0.34),
    new THREE.Vector2(rHub - 0.008, -0.285),
    new THREE.Vector2(rHub - 0.032, -0.24),
    new THREE.Vector2(rHub + 0.016, -0.18),
    new THREE.Vector2(rHub + 0.004, -0.05),
    new THREE.Vector2(rHub + 0.028, 0.0),
    new THREE.Vector2(rHub + 0.004, 0.05),
    new THREE.Vector2(rHub + 0.016, 0.18),
    new THREE.Vector2(rHub - 0.032, 0.24),
    new THREE.Vector2(rHub - 0.008, 0.285),
    new THREE.Vector2(rHub - 0.045, 0.34),
    new THREE.Vector2(0.32, 0.35),
    new THREE.Vector2(0.01, 0.35),
  ];
  const geo = new THREE.LatheGeometry(pts, 64);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Protruding Konark axle boss / Nabhi (built along +Z from 0.31 to 0.66; mirrored identically onto -Z).
 */
function createAxleBossGeometry(): THREE.LatheGeometry {
  const rAx = KONARK_DIMENSIONS.axleRadius;
  const zTip = KONARK_DIMENSIONS.axleProtrusionZ;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.31),
    new THREE.Vector2(rAx + 0.068, 0.31),
    new THREE.Vector2(rAx + 0.052, 0.365),
    new THREE.Vector2(rAx + 0.01, 0.405),
    new THREE.Vector2(rAx - 0.016, 0.435),
    new THREE.Vector2(rAx - 0.024, 0.505),
    new THREE.Vector2(rAx + 0.018, 0.56),
    new THREE.Vector2(rAx + 0.026, 0.602),
    new THREE.Vector2(rAx - 0.012, 0.646),
    new THREE.Vector2(rAx * 0.56, zTip),
    new THREE.Vector2(0.005, zTip + 0.014),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Constructs the complete, museum-finished 3D Konark Sun Temple Wheel with 100% identical front (+Z)
 * and back (-Z) architectural relief sculpture, tangent-space normal mapping, and micro-carved 3D stone detail.
 */
export function buildKonarkWheel(textures: KonarkTextureSet): KonarkWheelRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const baseSpec = MATERIAL_FINISHES.restored;

  // --- Calibrated Khondalite Sandstone PBR Materials with Tangent-Space Normal & Roughness Maps ---
  const primaryStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.baseHex),
      map: textures.stoneColor,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.stoneRoughness,
      roughness: 0.94,
      metalness: baseSpec.metalness,
    }),
  );

  const accentCarvedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.highlightHex),
      map: textures.stoneColor,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughnessMap: textures.stoneRoughness,
      roughness: 0.78,
      metalness: baseSpec.accentMetalness,
    }),
  );

  const rimFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.baseHex),
      map: textures.rimFaceColor,
      normalMap: textures.rimFaceNormal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: textures.rimFaceRoughness,
      roughness: 0.96,
      metalness: baseSpec.metalness,
    }),
  );

  const rimBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.baseHex),
      map: textures.stoneColor,
      normalMap: textures.rimTreadNormal,
      normalScale: new THREE.Vector2(1.32, 1.32),
      roughnessMap: textures.stoneRoughness,
      roughness: 0.94,
      metalness: baseSpec.metalness,
    }),
  );

  const spokeShaftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.baseHex),
      map: textures.spokeCarvingColor,
      normalMap: textures.spokeCarvingNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.76,
      metalness: baseSpec.metalness,
    }),
  );

  const hubFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.baseHex),
      map: textures.hubColor,
      normalMap: textures.hubNormal,
      normalScale: new THREE.Vector2(1.42, 1.42),
      roughness: 0.76,
      metalness: baseSpec.metalness,
    }),
  );

  const axleFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseSpec.highlightHex),
      map: textures.axleRosetteColor,
      normalMap: textures.axleRosetteNormal,
      normalScale: new THREE.Vector2(1.48, 1.48),
      roughness: 0.62,
      metalness: baseSpec.accentMetalness,
    }),
  );

  const medallionMaterials = textures.medallionMaps.map((m) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(baseSpec.highlightHex),
        map: m.color,
        normalMap: m.normal,
        normalScale: new THREE.Vector2(1.55, 1.55),
        roughness: 0.68,
        metalness: baseSpec.accentMetalness,
      }),
    ),
  );

  const rootGroup = new THREE.Group();
  rootGroup.name = 'KonarkSceneRoot';

  const wheelAssembly = new THREE.Group();
  wheelAssembly.name = 'KonarkWheelAssembly';
  rootGroup.add(wheelAssembly);

  const rimGroup = new THREE.Group();
  const minorSpokesGroup = new THREE.Group();
  const majorSpokesGroup = new THREE.Group();
  const hubGroup = new THREE.Group();
  const axleGroup = new THREE.Group();

  wheelAssembly.add(
    rimGroup,
    minorSpokesGroup,
    majorSpokesGroup,
    hubGroup,
    axleGroup,
  );

  const dummy = new THREE.Object3D();

  // =========================================================================
  // LAYER 1: OUTER RIM & TREAD ASSEMBLY (100% SYMMETRICAL FRONT & BACK)
  // =========================================================================
  const rimBodyGeo = trackGeo(createOuterRimBodyGeometry());
  const rimBodyMesh = new THREE.Mesh(rimBodyGeo, rimBodyMat);
  rimBodyMesh.castShadow = true;
  rimBodyMesh.receiveShadow = true;
  rimGroup.add(rimBodyMesh);

  const hRimD = KONARK_DIMENSIONS.rimDepth / 2;

  const rimFaceGeo = trackGeo(
    new THREE.RingGeometry(
      KONARK_DIMENSIONS.innerRimRadius - 0.01,
      KONARK_DIMENSIONS.outerRadius - 0.01,
      72,
      1,
    ),
  );
  for (const zSign of [1, -1]) {
    const rimFace = new THREE.Mesh(rimFaceGeo, rimFaceMat);
    rimFace.position.z = zSign * (hRimD + 0.006);
    if (zSign === -1) rimFace.rotation.y = Math.PI;
    rimFace.receiveShadow = true;
    rimGroup.add(rimFace);
  }

  // 36 Sculpted 3D Rim Scroll Medallion Frames on BOTH front and back
  const rimScrollRingGeo = trackGeo(new THREE.TorusGeometry(0.132, 0.021, 7, 18));
  const rimScrollCount = KONARK_DIMENSIONS.rimScrollMedallionCount;
  const rimScrollInst = new THREE.InstancedMesh(rimScrollRingGeo, accentCarvedMat, rimScrollCount * 2);
  rimScrollInst.castShadow = true;
  rimScrollInst.receiveShadow = true;

  // 36 Raised 3D Central Lotus Bosses inside each Rim Scroll Medallion (front & back = 72)
  const rimBossGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 6));
  const rimBossInst = new THREE.InstancedMesh(rimBossGeo, accentCarvedMat, rimScrollCount * 2);
  rimBossInst.castShadow = true;
  rimBossInst.receiveShadow = true;

  // 72 Carved 3D Spandrel Floral Studs nestled between adjacent scroll circles on each face (144 total)
  const spandrelStudGeo = trackGeo(new THREE.OctahedronGeometry(0.025, 1));
  const spandrelStudInst = new THREE.InstancedMesh(spandrelStudGeo, primaryStoneMat, rimScrollCount * 4);
  spandrelStudInst.receiveShadow = true;

  const rRimMid = (KONARK_DIMENSIONS.rimTrackOuterRadius + KONARK_DIMENSIONS.rimTrackInnerRadius) * 0.5;
  let scrollIdx = 0;
  let spandrelIdx = 0;
  for (let i = 0; i < rimScrollCount; i++) {
    const a = (i / rimScrollCount) * Math.PI * 2;
    const x = Math.cos(a) * rRimMid;
    const y = Math.sin(a) * rRimMid;
    const aMid = ((i + 0.5) / rimScrollCount) * Math.PI * 2;

    for (const zSign of [1, -1]) {
      dummy.position.set(x, y, zSign * (hRimD + 0.017));
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(1, 1, 0.72);
      dummy.updateMatrix();
      rimScrollInst.setMatrixAt(scrollIdx, dummy.matrix);

      dummy.position.set(x, y, zSign * (hRimD + 0.015));
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(1, 1, 0.45);
      dummy.updateMatrix();
      rimBossInst.setMatrixAt(scrollIdx, dummy.matrix);
      scrollIdx++;

      // Outer & inner spandrel floral studs filling gaps between scroll medallions
      for (const rOff of [-0.095, 0.095]) {
        const rSp = rRimMid + rOff;
        dummy.position.set(Math.cos(aMid) * rSp, Math.sin(aMid) * rSp, zSign * (hRimD + 0.013));
        dummy.rotation.set(0, 0, aMid);
        dummy.scale.set(1.15, 0.85, 0.48);
        dummy.updateMatrix();
        spandrelStudInst.setMatrixAt(spandrelIdx++, dummy.matrix);
      }
    }
  }
  rimScrollInst.instanceMatrix.needsUpdate = true;
  rimScrollInst.computeBoundingSphere();
  rimBossInst.instanceMatrix.needsUpdate = true;
  rimBossInst.computeBoundingSphere();
  spandrelStudInst.instanceMatrix.needsUpdate = true;
  spandrelStudInst.computeBoundingSphere();
  rimGroup.add(rimScrollInst, rimBossInst, spandrelStudInst);

  // IDENTICAL 144 outer + 128 inner carved 3D pearl beads on BOTH front and back
  const beadGeo = trackGeo(new THREE.SphereGeometry(0.035, 6, 5));
  const rimBeadsInst = createBeadRingInstancedMesh(beadGeo, accentCarvedMat, [
    {
      radius: KONARK_DIMENSIONS.outerRadius - 0.075,
      count: KONARK_DIMENSIONS.outerBeadCount,
      z: hRimD + 0.019,
      scale: 0.92,
    },
    {
      radius: KONARK_DIMENSIONS.innerRimRadius + 0.068,
      count: KONARK_DIMENSIONS.innerBeadCount,
      z: hRimD + 0.019,
      scale: 0.88,
    },
    {
      radius: KONARK_DIMENSIONS.outerRadius - 0.075,
      count: KONARK_DIMENSIONS.outerBeadCount,
      z: -(hRimD + 0.019),
      scale: 0.92,
    },
    {
      radius: KONARK_DIMENSIONS.innerRimRadius + 0.068,
      count: KONARK_DIMENSIONS.innerBeadCount,
      z: -(hRimD + 0.019),
      scale: 0.88,
    },
  ]);
  rimGroup.add(rimBeadsInst);

  // Double-stepped carved stone border fillets framing the bead borders on BOTH faces
  const outerFilletGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.outerRadius - 0.024, 0.022, 10, 72));
  const outerInnerFilletGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.outerRadius - 0.122, 0.013, 8, 72));
  const innerFilletGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.innerRimRadius + 0.02, 0.024, 10, 72));
  const innerOuterFilletGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.innerRimRadius + 0.114, 0.013, 8, 72));
  for (const zSign of [1, -1]) {
    const zOuter = zSign * (hRimD + 0.008);
    const zInner = zSign * (hRimD + 0.011);

    const outF = new THREE.Mesh(outerFilletGeo, primaryStoneMat);
    outF.position.z = zOuter;
    rimGroup.add(outF);

    const outStepF = new THREE.Mesh(outerInnerFilletGeo, accentCarvedMat);
    outStepF.position.z = zInner;
    rimGroup.add(outStepF);

    const inF = new THREE.Mesh(innerFilletGeo, primaryStoneMat);
    inF.position.z = zOuter;
    rimGroup.add(inF);

    const inStepF = new THREE.Mesh(innerOuterFilletGeo, accentCarvedMat);
    inStepF.position.z = zInner;
    rimGroup.add(inStepF);
  }

  // 72 Sculpted 3D Carved Lotus-Petal Bosses wrapping the Outer Cylindrical Tread (z = 0)
  const treadPetalGeo = trackGeo(new THREE.SphereGeometry(0.068, 7, 6));
  const treadPetalCount = 72;
  const treadPetalsInst = new THREE.InstancedMesh(treadPetalGeo, accentCarvedMat, treadPetalCount);
  treadPetalsInst.castShadow = true;
  treadPetalsInst.receiveShadow = true;
  for (let i = 0; i < treadPetalCount; i++) {
    const a = (i / treadPetalCount) * Math.PI * 2;
    const r = KONARK_DIMENSIONS.outerRadius + 0.008;
    dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    dummy.rotation.set(0, 0, a);
    // Elongated across tread width (Z), proud radially (X), sculpted petal width tangentially (Y)
    dummy.scale.set(0.34, 1.05, 1.55);
    dummy.updateMatrix();
    treadPetalsInst.setMatrixAt(i, dummy.matrix);
  }
  treadPetalsInst.instanceMatrix.needsUpdate = true;
  treadPetalsInst.computeBoundingSphere();
  rimGroup.add(treadPetalsInst);

  // Twin stepped circumferential outer tread trim rings flanking the central lotus-petal band
  const treadTrimGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.outerRadius + 0.002, 0.015, 8, 72));
  for (const zSign of [1, -1]) {
    const trim = new THREE.Mesh(treadTrimGeo, accentCarvedMat);
    trim.position.z = zSign * 0.148;
    rimGroup.add(trim);
  }

  // 16 Carved 3D Inner-Rim Lotus Corbel Brackets seating every spoke into the inner felly wall
  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.25, 0.34));
  const corbelInst = new THREE.InstancedMesh(corbelGeo, primaryStoneMat, 16);
  corbelInst.castShadow = true;
  corbelInst.receiveShadow = true;
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 2 - (i * 22.5 * Math.PI) / 180;
    const isMajor = i % 2 === 0;
    const r = KONARK_DIMENSIONS.innerRimRadius + 0.008;
    dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    dummy.rotation.set(0, 0, a);
    dummy.scale.set(1.0, isMajor ? 1.55 : 0.72, isMajor ? 1.0 : 0.68);
    dummy.updateMatrix();
    corbelInst.setMatrixAt(i, dummy.matrix);
  }
  corbelInst.instanceMatrix.needsUpdate = true;
  corbelInst.computeBoundingSphere();
  rimGroup.add(corbelInst);

  // =========================================================================
  // LAYER 3: 8 MAJOR CARVED SPOKES (100% SYMMETRICAL FRONT & BACK)
  // =========================================================================
  const { major, minor } = getSpokeDescriptors();

  // Extrude depth 0.24 centered exactly on z = 0 (with bevel 0.03 -> spans -0.15 to +0.15)
  const majorSpokeGeo = trackGeo(
    new THREE.ExtrudeGeometry(createMajorSpokeShape(), {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 16,
    }),
  );
  majorSpokeGeo.translate(0, 0, -0.12);
  majorSpokeGeo.computeVertexNormals();

  // Raised diamond medallion housing (extruded depth 0.04 centered on its own Z so it mirrors cleanly)
  const diamondBezelGeo = trackGeo(
    new THREE.ExtrudeGeometry(createSpokeDiamondBezelShape(), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.013,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 14,
    }),
  );
  diamondBezelGeo.translate(0, 0, -0.02);
  diamondBezelGeo.computeVertexNormals();

  const medallionRingGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.medallionRadius, 0.03, 10, 28));
  const medallionInnerRingGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.medallionRadius - 0.034, 0.013, 8, 24));
  const medallionDiscGeo = trackGeo(new THREE.CircleGeometry(KONARK_DIMENSIONS.medallionRadius - 0.016, 32));
  const spineGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.82, 0.042));
  const edgeRailGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.027, 0.86, 8));
  const neckCollarGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.072, 0.048));
  const capitalMainGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.072, 0.056));
  const capitalCorniceGeo = trackGeo(new THREE.BoxGeometry(0.43, 0.046, 0.068));
  const voluteGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.052, 10));
  voluteGeo.rotateX(Math.PI / 2);

  // 16 miniature carved beads encircling each major spoke medallion on BOTH front and back (8 × 16 × 2 = 256)
  const medBeadGeo = trackGeo(new THREE.SphereGeometry(0.019, 6, 5));
  const medBeadInst = new THREE.InstancedMesh(medBeadGeo, accentCarvedMat, 8 * 16 * 2);
  medBeadInst.castShadow = true;
  let medBeadCursor = 0;

  // 4 sculpted 3D corner lotus-bud finials crowning each diamond bezel (8 × 4 × 2 = 64)
  const finialGeo = trackGeo(new THREE.OctahedronGeometry(0.042, 1));
  const finialInst = new THREE.InstancedMesh(finialGeo, accentCarvedMat, 8 * 4 * 2);
  finialInst.castShadow = true;
  let finialCursor = 0;

  // 7 raised 3D beveled lotus-diamond bosses studding each major spoke outer spine (8 × 7 × 2 = 112)
  const spineDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  const spineDiamondInst = new THREE.InstancedMesh(spineDiamondGeo, accentCarvedMat, 8 * 7 * 2);
  spineDiamondInst.castShadow = true;
  let spineDiamondCursor = 0;

  // 12 micro-carved border beads flanking each major spoke shaft per face (8 × 12 × 2 = 192)
  const spokeEdgeBeadInst = new THREE.InstancedMesh(medBeadGeo, accentCarvedMat, 8 * 12 * 2);
  spokeEdgeBeadInst.receiveShadow = true;
  let spokeEdgeBeadCursor = 0;

  for (const spoke of major) {
    const spokePivot = new THREE.Group();
    const rotZ = spoke.angleRad - Math.PI / 2;
    spokePivot.rotation.z = rotZ;

    // Symmetrical core major spoke slab
    const bodyMesh = new THREE.Mesh(majorSpokeGeo, spokeShaftMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    spokePivot.add(bodyMesh);

    // Mirror ALL high-relief spoke details identically onto both front (+Z) and back (-Z)
    for (const zSign of [1, -1]) {
      // Sculpted hub-neck lotus collar molding where spoke emerges from hub
      const neckCollar = new THREE.Mesh(neckCollarGeo, accentCarvedMat);
      neckCollar.position.set(0, 0.72, zSign * 0.158);
      neckCollar.castShadow = true;
      spokePivot.add(neckCollar);

      // Raised sculpted diamond housing
      const diamond = new THREE.Mesh(diamondBezelGeo, primaryStoneMat);
      diamond.position.z = zSign * 0.16;
      diamond.castShadow = true;
      diamond.receiveShadow = true;
      spokePivot.add(diamond);

      // Raised outer + nested inner circular medallion frame rings
      const medRing = new THREE.Mesh(medallionRingGeo, accentCarvedMat);
      medRing.position.set(0, KONARK_DIMENSIONS.medallionCenterRadius, zSign * 0.195);
      medRing.castShadow = true;
      medRing.receiveShadow = true;
      spokePivot.add(medRing);

      const medInnerRing = new THREE.Mesh(medallionInnerRingGeo, primaryStoneMat);
      medInnerRing.position.set(0, KONARK_DIMENSIONS.medallionCenterRadius, zSign * 0.194);
      spokePivot.add(medInnerRing);

      // Unique sculpted bas-relief circular medallion (oriented cleanly upright on both faces)
      const medDisc = new THREE.Mesh(medallionDiscGeo, medallionMaterials[spoke.index]);
      medDisc.position.set(0, KONARK_DIMENSIONS.medallionCenterRadius, zSign * 0.185);
      if (zSign === 1) {
        medDisc.rotation.z = -rotZ;
      } else {
        medDisc.rotation.y = Math.PI;
        medDisc.rotation.z = rotZ;
      }
      medDisc.receiveShadow = true;
      spokePivot.add(medDisc);

      // Raised carved central spine along outer shaft
      const spine = new THREE.Mesh(spineGeo, primaryStoneMat);
      spine.position.set(0, 2.02, zSign * 0.16);
      spine.castShadow = true;
      spokePivot.add(spine);

      // Twin raised edge moldings flanking the outer shaft
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(edgeRailGeo, primaryStoneMat);
        rail.position.set(side * 0.125, 2.03, zSign * 0.158);
        rail.rotation.z = side * 0.022;
        rail.castShadow = true;
        spokePivot.add(rail);
      }

      // Multi-stepped foliate lotus capital with twin scrolled volutes where major spoke meets inner rim
      const capMain = new THREE.Mesh(capitalMainGeo, accentCarvedMat);
      capMain.position.set(0, 2.445, zSign * 0.164);
      capMain.castShadow = true;
      spokePivot.add(capMain);

      const capCornice = new THREE.Mesh(capitalCorniceGeo, primaryStoneMat);
      capCornice.position.set(0, 2.502, zSign * 0.168);
      capCornice.castShadow = true;
      spokePivot.add(capCornice);

      for (const side of [-1, 1]) {
        const volute = new THREE.Mesh(voluteGeo, accentCarvedMat);
        volute.position.set(side * 0.192, 2.455, zSign * 0.166);
        volute.castShadow = true;
        spokePivot.add(volute);
      }
    }

    majorSpokesGroup.add(spokePivot);

    // Helper converting local spoke coordinates (lx, ly) into world wheel XY coordinates
    const cosR = Math.cos(rotZ);
    const sinR = Math.sin(rotZ);
    const toWorldXY = (lx: number, ly: number): [number, number] => [
      lx * cosR - ly * sinR,
      lx * sinR + ly * cosR,
    ];

    // 16 miniature 3D beads around this spoke's medallion on BOTH front and back
    const [mCx, mCy] = toWorldXY(0, KONARK_DIMENSIONS.medallionCenterRadius);
    const ringR = KONARK_DIMENSIONS.medallionRadius + 0.048;
    for (const zSign of [1, -1]) {
      for (let b = 0; b < 16; b++) {
        const ba = (b / 16) * Math.PI * 2;
        dummy.position.set(mCx + Math.cos(ba) * ringR, mCy + Math.sin(ba) * ringR, zSign * 0.201);
        dummy.rotation.set(0, 0, ba);
        dummy.scale.set(1, 1, 0.7);
        dummy.updateMatrix();
        medBeadInst.setMatrixAt(medBeadCursor++, dummy.matrix);
      }

      // 4 sculpted 3D corner lotus-bud finials crowning the diamond bezel tips
      const cornerCoords: Array<[number, number, number, number]> = [
        [0, 1.595, 0.75, 1.38],
        [0, 0.885, 0.75, 1.38],
        [-0.312, KONARK_DIMENSIONS.medallionCenterRadius, 1.22, 0.78],
        [0.312, KONARK_DIMENSIONS.medallionCenterRadius, 1.22, 0.78],
      ];
      for (const [lx, ly, sx, sy] of cornerCoords) {
        const [wx, wy] = toWorldXY(lx, ly);
        dummy.position.set(wx, wy, zSign * 0.184);
        dummy.rotation.set(0, 0, rotZ);
        dummy.scale.set(sx, sy, 0.56);
        dummy.updateMatrix();
        finialInst.setMatrixAt(finialCursor++, dummy.matrix);
      }

      // 7 raised 3D beveled lotus-diamond bosses along the outer spoke spine
      for (let d = 0; d < 7; d++) {
        const ly = 1.69 + d * 0.11;
        const [wx, wy] = toWorldXY(0, ly);
        dummy.position.set(wx, wy, zSign * 0.182);
        dummy.rotation.set(0, 0, rotZ);
        dummy.scale.set(0.88, 1.28, 0.48);
        dummy.updateMatrix();
        spineDiamondInst.setMatrixAt(spineDiamondCursor++, dummy.matrix);
      }

      // 6 micro-beads per side along the spoke shaft border rails
      for (let eb = 0; eb < 6; eb++) {
        const ly = 1.72 + eb * 0.125;
        for (const side of [-1, 1]) {
          const [wx, wy] = toWorldXY(side * 0.082, ly);
          dummy.position.set(wx, wy, zSign * 0.165);
          dummy.rotation.set(0, 0, rotZ);
          dummy.scale.set(0.76, 0.76, 0.55);
          dummy.updateMatrix();
          spokeEdgeBeadInst.setMatrixAt(spokeEdgeBeadCursor++, dummy.matrix);
        }
      }
    }
  }
  medBeadInst.instanceMatrix.needsUpdate = true;
  medBeadInst.computeBoundingSphere();
  finialInst.instanceMatrix.needsUpdate = true;
  finialInst.computeBoundingSphere();
  spineDiamondInst.instanceMatrix.needsUpdate = true;
  spineDiamondInst.computeBoundingSphere();
  spokeEdgeBeadInst.instanceMatrix.needsUpdate = true;
  spokeEdgeBeadInst.computeBoundingSphere();
  majorSpokesGroup.add(medBeadInst, finialInst, spineDiamondInst, spokeEdgeBeadInst);

  // =========================================================================
  // LAYER 4: 8 MINOR BEADED SPOKES (SOLID FULL-ROUND 3D BALUSTERS AT Z = 0)
  // =========================================================================
  const minorSpokeGeo = trackGeo(createMinorSpokeGeometry());
  for (const spoke of minor) {
    const mMesh = new THREE.Mesh(minorSpokeGeo, accentCarvedMat);
    mMesh.rotation.z = spoke.angleRad - Math.PI / 2;
    mMesh.position.z = 0;
    mMesh.castShadow = true;
    mMesh.receiveShadow = true;
    minorSpokesGroup.add(mMesh);
  }

  // =========================================================================
  // LAYER 5: CENTRAL DOUBLE-LOTUS HUB COLLAR (100% SYMMETRICAL FRONT & BACK)
  // =========================================================================
  const hubCollarGeo = trackGeo(createSymmetricalHubCollarGeometry());
  const hubCollarMesh = new THREE.Mesh(hubCollarGeo, primaryStoneMat);
  hubCollarMesh.castShadow = true;
  hubCollarMesh.receiveShadow = true;
  hubGroup.add(hubCollarMesh);

  const hubFaceGeo = trackGeo(new THREE.CircleGeometry(KONARK_DIMENSIONS.hubRadius - 0.035, 64));
  for (const zSign of [1, -1]) {
    const hubFace = new THREE.Mesh(hubFaceGeo, hubFaceMat);
    hubFace.position.z = zSign * 0.354;
    if (zSign === -1) hubFace.rotation.y = Math.PI;
    hubFace.receiveShadow = true;
    hubGroup.add(hubFace);
  }

  // Double-tiered True 3D Sculpted Radial Lotus Petals on BOTH front and back (24 outer + 24 inner = 96 total)
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -0.042);
  petalShape.quadraticCurveTo(0.11, -0.052, 0.21, 0);
  petalShape.quadraticCurveTo(0.11, 0.052, 0, 0.042);
  petalShape.closePath();

  const petalGeo = trackGeo(
    new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  petalGeo.translate(0, 0, -0.01);

  const petalCount = KONARK_DIMENSIONS.hubLotusPetalCount;
  const hubPetalsInst = new THREE.InstancedMesh(petalGeo, accentCarvedMat, petalCount * 4);
  hubPetalsInst.castShadow = true;
  hubPetalsInst.receiveShadow = true;
  let petalIdx = 0;
  for (const zSign of [1, -1]) {
    // Outer ring of 24 lotus petals
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, zSign * 0.362);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hubPetalsInst.setMatrixAt(petalIdx++, dummy.matrix);
    }
    // Inner offset ring of 24 overlapping lotus petals (authentic Padma double-lotus carving)
    for (let i = 0; i < petalCount; i++) {
      const a = ((i + 0.5) / petalCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.305, Math.sin(a) * 0.305, zSign * 0.374);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(0.7, 0.72, 0.88);
      dummy.updateMatrix();
      hubPetalsInst.setMatrixAt(petalIdx++, dummy.matrix);
    }
  }
  hubPetalsInst.instanceMatrix.needsUpdate = true;
  hubPetalsInst.computeBoundingSphere();
  hubGroup.add(hubPetalsInst);

  // 36 Outer Hub Perimeter Pearl Beads + 24 Inner Axle-Base Collar Beads on BOTH front and back
  const hubBeads = createBeadRingInstancedMesh(beadGeo, accentCarvedMat, [
    { radius: KONARK_DIMENSIONS.hubRadius - 0.055, count: 36, z: 0.356, scale: 0.72 },
    { radius: KONARK_DIMENSIONS.hubRadius - 0.055, count: 36, z: -0.356, scale: 0.72 },
    { radius: 0.355, count: 24, z: 0.375, scale: 0.56 },
    { radius: 0.355, count: 24, z: -0.375, scale: 0.56 },
  ]);
  hubGroup.add(hubBeads);

  // =========================================================================
  // LAYER 6: TWIN PROTRUDING CENTRAL AXLE BOSSES (IDENTICAL FRONT & BACK)
  // =========================================================================
  const axleGeo = trackGeo(createAxleBossGeometry());
  const fluteGeo = trackGeo(new THREE.CapsuleGeometry(0.024, 0.145, 4, 8));
  const axleWaistRingGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.axleRadius + 0.008, 0.015, 8, 36));
  const axleRosetteGeo = trackGeo(new THREE.CircleGeometry(KONARK_DIMENSIONS.axleRadius - 0.028, 48));
  const axleRimRingGeo = trackGeo(new THREE.TorusGeometry(KONARK_DIMENSIONS.axleRadius - 0.012, 0.022, 10, 36));
  const axleCenterBudGeo = trackGeo(new THREE.SphereGeometry(0.054, 16, 12));

  // Build identical front (+Z) and back (-Z) axle cap assemblies
  for (const zSign of [1, -1]) {
    const capSide = new THREE.Group();
    if (zSign === -1) {
      capSide.rotation.y = Math.PI;
    }

    const axleMesh = new THREE.Mesh(axleGeo, primaryStoneMat);
    axleMesh.castShadow = true;
    axleMesh.receiveShadow = true;
    capSide.add(axleMesh);

    const waistRing = new THREE.Mesh(axleWaistRingGeo, accentCarvedMat);
    waistRing.position.z = 0.392;
    capSide.add(waistRing);

    const fluteInst = new THREE.InstancedMesh(fluteGeo, accentCarvedMat, 16);
    fluteInst.castShadow = true;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      dummy.position.set(
        Math.cos(a) * (KONARK_DIMENSIONS.axleRadius - 0.004),
        Math.sin(a) * (KONARK_DIMENSIONS.axleRadius - 0.004),
        0.475,
      );
      dummy.rotation.set(Math.PI / 2, 0, a);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fluteInst.setMatrixAt(i, dummy.matrix);
    }
    fluteInst.instanceMatrix.needsUpdate = true;
    fluteInst.computeBoundingSphere();
    capSide.add(fluteInst);

    const axleRosetteMesh = new THREE.Mesh(axleRosetteGeo, axleFaceMat);
    axleRosetteMesh.position.z = KONARK_DIMENSIONS.axleProtrusionZ + 0.008;
    axleRosetteMesh.receiveShadow = true;
    capSide.add(axleRosetteMesh);

    const axleRimRing = new THREE.Mesh(axleRimRingGeo, accentCarvedMat);
    axleRimRing.position.z = KONARK_DIMENSIONS.axleProtrusionZ - 0.01;
    axleRimRing.castShadow = true;
    capSide.add(axleRimRing);

    // 24-bead carved pearl halo around the axle rosette crown
    const axlePearlHalo = createBeadRingInstancedMesh(beadGeo, accentCarvedMat, [
      {
        radius: KONARK_DIMENSIONS.axleRadius - 0.04,
        count: 24,
        z: KONARK_DIMENSIONS.axleProtrusionZ + 0.012,
        scale: 0.42,
      },
    ]);
    capSide.add(axlePearlHalo);

    // 8 sculpted miniature 3D inner rosette petals radiating around the domed central seedpod bud
    const innerRosetteInst = new THREE.InstancedMesh(petalGeo, accentCarvedMat, 8);
    innerRosetteInst.castShadow = true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dummy.position.set(
        Math.cos(a) * 0.048,
        Math.sin(a) * 0.048,
        KONARK_DIMENSIONS.axleProtrusionZ + 0.014,
      );
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(0.42, 0.56, 0.55);
      dummy.updateMatrix();
      innerRosetteInst.setMatrixAt(i, dummy.matrix);
    }
    innerRosetteInst.instanceMatrix.needsUpdate = true;
    innerRosetteInst.computeBoundingSphere();
    capSide.add(innerRosetteInst);

    const axleCenterBud = new THREE.Mesh(axleCenterBudGeo, accentCarvedMat);
    axleCenterBud.position.z = KONARK_DIMENSIONS.axleProtrusionZ + 0.015;
    axleCenterBud.scale.set(1, 1, 0.54);
    axleCenterBud.castShadow = true;
    capSide.add(axleCenterBud);

    axleGroup.add(capSide);
  }

  const applyFinish = (finishId: FinishId) => {
    const spec = MATERIAL_FINISHES[finishId];
    const base = new THREE.Color(spec.baseHex);
    const hi = new THREE.Color(spec.highlightHex);

    for (const m of [primaryStoneMat, rimFaceMat, rimBodyMat, spokeShaftMat, hubFaceMat]) {
      m.color.copy(base);
      m.metalness = spec.metalness;
    }
    primaryStoneMat.roughness = Math.min(1, spec.roughness + 0.14);
    rimFaceMat.roughness = Math.min(1, spec.roughness + 0.16);
    rimBodyMat.roughness = Math.min(1, spec.roughness + 0.14);
    spokeShaftMat.roughness = spec.roughness - 0.04;
    hubFaceMat.roughness = spec.roughness - 0.04;

    accentCarvedMat.color.copy(hi);
    accentCarvedMat.roughness = Math.min(1, spec.accentRoughness + 0.22);
    accentCarvedMat.metalness = spec.accentMetalness;

    axleFaceMat.color.copy(hi);
    axleFaceMat.roughness = spec.accentRoughness + 0.08;
    axleFaceMat.metalness = spec.accentMetalness;

    for (const mm of medallionMaterials) {
      mm.color.copy(hi);
      mm.roughness = spec.accentRoughness + 0.14;
      mm.metalness = spec.accentMetalness;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    rootGroup,
    wheelAssembly,
    applyFinish,
    dispose,
  };
}
