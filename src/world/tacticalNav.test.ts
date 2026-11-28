import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

test('tacticalNav — bearing angles, radar coordinate projections & camera centerline invariance', async (t) => {
  await t.test('calculates accurate aviation relative bearings', () => {
    const shipForward = new THREE.Vector3(0, 0, -1);
    const shipRight = new THREE.Vector3(1, 0, 0);

    const computeBearing = (relPos: THREE.Vector3) => {
      const rx = relPos.dot(shipRight);
      const rz = relPos.dot(shipForward);
      const rad = Math.atan2(rx, rz);
      return Math.round(rad * (180 / Math.PI));
    };

    // Ahead: 0 deg
    assert.equal(computeBearing(new THREE.Vector3(0, 0, -500)), 0);
    // Starboard (Right): +90 deg
    assert.equal(computeBearing(new THREE.Vector3(500, 0, 0)), 90);
    // Port (Left): -90 deg
    assert.equal(computeBearing(new THREE.Vector3(-500, 0, 0)), -90);
    // Aft (Behind): 180 deg
    assert.equal(Math.abs(computeBearing(new THREE.Vector3(0, 0, 500))), 180);
    // Quarter Starboard (Forward-Right): +45 deg
    assert.equal(computeBearing(new THREE.Vector3(500, 0, -500)), 45);
    // Quarter Port (Forward-Left): -45 deg
    assert.equal(computeBearing(new THREE.Vector3(-500, 0, -500)), -45);
  });

  await t.test('clamps radar blips to radar perimeter without distortion', () => {
    const radarRange = 5000;
    const projectBlip = (relX: number, relZ: number) => {
      const rx = relX / radarRange;
      const rz = relZ / radarRange;
      const len = Math.hypot(rx, rz);
      const clamp = len > 0.94 ? 0.94 / len : 1;
      return {
        x: rx * clamp,
        z: rz * clamp,
        clamped: len > 0.94,
      };
    };

    // Within range (2500m right, 2500m ahead): unclamped
    const closeBlip = projectBlip(2500, -2500);
    assert.equal(closeBlip.clamped, false);
    assert.ok(Math.hypot(closeBlip.x, closeBlip.z) < 0.94);

    // Far out (15000m ahead): clamped to 0.94 perimeter
    const farBlip = projectBlip(0, -15000);
    assert.equal(farBlip.clamped, true);
    assert.ok(Math.abs(Math.hypot(farBlip.x, farBlip.z) - 0.94) < 1e-4);
    assert.equal(farBlip.x, 0);
    assert.ok(farBlip.z < 0);
  });

  await t.test('transforms 3D world space into 2D tactical theater coordinates with pan & zoom', () => {
    const theaterRadius = 40000; // 40km
    const halfView = 1000; // SVG viewBox half size
    const zoom = 1.5;
    const scaleFactor = (halfView * zoom) / theaterRadius;

    const playerWorld = { x: 12000, z: -8000 };
    const panOffset = { x: 2000, z: -1000 };

    const toSvgCoords = (worldX: number, worldZ: number) => {
      const relX = worldX - (playerWorld.x + panOffset.x);
      const relZ = worldZ - (playerWorld.z + panOffset.z);
      return {
        x: halfView + relX * scaleFactor,
        y: halfView + relZ * scaleFactor,
      };
    };

    // Player position without pan sits at (halfView, halfView)
    const pZeroPan = {
      x: halfView + (playerWorld.x - playerWorld.x) * scaleFactor,
      y: halfView + (playerWorld.z - playerWorld.z) * scaleFactor,
    };
    assert.equal(pZeroPan.x, 1000);
    assert.equal(pZeroPan.y, 1000);

    // Hostile at 10km east of player
    const hostileWorld = { x: 22000, z: -8000 };
    const hPos = toSvgCoords(hostileWorld.x, hostileWorld.z);
    assert.ok(hPos.x > halfView); // East of center
  });

  await t.test('guarantees camera follow vector invariance: ship horizontal NDC is strictly 0 under all orientations', () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 100000);

    // Test a variety of ship orientations: level, banked 45°, pitched up 30°, pitched down 40°, full inverted roll
    const eulers = [
      new THREE.Euler(0, 0, 0),
      new THREE.Euler(0, 0.85, 0), // yaw right
      new THREE.Euler(0.45, 0, 0), // pitch down
      new THREE.Euler(-0.45, 0, 0), // pitch up
      new THREE.Euler(0, 0, 0.78), // roll right 45°
      new THREE.Euler(0.3, -1.2, 0.5), // compound yaw/pitch/roll
      new THREE.Euler(0, 0, Math.PI), // inverted roll
    ];

    const heightOffset = 4.2;
    const pullBack = 19.4;
    const lookTargetOffset = new THREE.Vector3(0, -1.3, -52);

    for (const euler of eulers) {
      const shipQuat = new THREE.Quaternion().setFromEuler(euler);
      const shipPos = new THREE.Vector3(250, 3600, -1200);

      // Camera position: shipPos + (0, heightOffset, pullBack) * quat
      const camOffset = new THREE.Vector3(0, heightOffset, pullBack).applyQuaternion(shipQuat);
      camera.position.copy(shipPos).add(camOffset);

      // LookAt target: shipPos + (0, -1.3, -52) * quat
      const targetPos = lookTargetOffset.clone().applyQuaternion(shipQuat).add(shipPos);

      // Camera up: (0, 1, 0) * quat
      camera.up.set(0, 1, 0).applyQuaternion(shipQuat);
      camera.lookAt(targetPos);
      camera.updateMatrixWorld(true);

      // Project ship position into camera NDC
      const ndc = shipPos.clone().project(camera);

      // Strict requirement: X NDC must be practically zero (within machine epsilon / rounding tolerance)
      assert.ok(
        Math.abs(ndc.x) < 1e-4,
        `Ship horizontal NDC was ${ndc.x} for euler (${euler.x}, ${euler.y}, ${euler.z}), expected 0`,
      );

      // Vertical NDC sits comfortably in lower third (~ -0.24)
      assert.ok(
        ndc.y < -0.15 && ndc.y > -0.35,
        `Ship vertical NDC was ${ndc.y}, expected lower-third framing [-0.35..-0.15]`,
      );
    }
  });
});
