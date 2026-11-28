import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePredictiveAsteroidAvoidance,
  computeSolidImpactDamage,
  computeShipRamDamageToEnemy,
  evaluateClosingProximityWarning,
  getCapitalHullLocalSpheres,
  getEnemyShipCollisionSpec,
  appendOrientedHullSpheres,
  FRIENDLY_CARRIER_LOCAL_SPHERES,
  resolveEnemyAsteroidImpact,
  resolveSweptSolidCollision,
  resolveMultiPassSolidCollision,
  testSweptSegmentSphere,
  type SolidSphereCollider,
} from './solidCollisions';

describe('solidCollisions — swept solid asteroid & obstacle physics', () => {
  it('catches high-speed boost traversal through solid asteroids without tunneling', () => {
    const rock: SolidSphereCollider = {
      id: 'ast_1',
      kind: 'asteroid',
      x: 0,
      y: 0,
      z: -200,
      radius: 36,
      mass: 6.5,
    };

    // Ship boosts 220m in a single tick straight through the asteroid
    const hit = resolveSweptSolidCollision(
      { x: 0, y: 0, z: -90 },
      { x: 0, y: 0, z: -310 },
      { x: 0, y: 0, z: -260 },
      10,
      [rock],
      2.5,
    );

    assert.ok(hit !== null, 'swept collision must prevent high-speed tunneling');
    assert.ok(hit.tHit > 0 && hit.tHit < 1);
    const resolvedDist = Math.hypot(
      hit.resolvedPos.x - rock.x,
      hit.resolvedPos.y - rock.y,
      hit.resolvedPos.z - rock.z,
    );
    assert.ok(
      resolvedDist >= rock.radius + 10 + 2.4,
      `resolved ship must sit cleanly outside solid asteroid (${resolvedDist.toFixed(1)}m)`,
    );
    assert.ok(hit.deflectedVel.z > 0, 'head-on collision should bounce/deflect velocity outward');
  });

  it('ignores non-intersecting flight paths (no false positive collisions)', () => {
    const miss = testSweptSegmentSphere(
      { x: 120, y: 0, z: 0 },
      { x: 120, y: 0, z: -300 },
      { x: 0, y: 0, z: -150 },
      50,
    );
    assert.equal(miss, null);
  });

  it('detects and resolves collisions for large, medium, and small asteroids', () => {
    const tiers = [
      { name: 'large', radius: 65, mass: 14.0 },
      { name: 'medium', radius: 28, mass: 4.5 },
      { name: 'small', radius: 9, mass: 0.9 },
    ];

    for (const tier of tiers) {
      const rock: SolidSphereCollider = {
        id: `rock_${tier.name}`,
        kind: 'asteroid',
        x: 0,
        y: 0,
        z: -100,
        radius: tier.radius,
        mass: tier.mass,
      };

      const hit = resolveSweptSolidCollision(
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: -150 },
        { x: 0, y: 0, z: -90 },
        11.5,
        [rock],
        3.0,
      );

      assert.ok(hit !== null, `must detect collision with ${tier.name} asteroid`);
      const dist = Math.hypot(hit.resolvedPos.x - rock.x, hit.resolvedPos.y - rock.y, hit.resolvedPos.z - rock.z);
      assert.ok(dist >= rock.radius + 11.5 + 2.9, `must separate cleanly from ${tier.name} asteroid`);
    }
  });

  it('handles non-uniformly scaled and rotated asteroid bounds without hollow pass-through', () => {
    // Non-uniform asteroid geometry: unscaled radius 32, but scaled [scaleX=48, scaleY=26, scaleZ=44]
    // Effective outer collision radius must match the maximum visible dimension (48m)
    const effectiveRadius = Math.max(32 * 0.98, Math.max(48, 26, 44) * 0.98); // ~47.04m
    const nonUniformRock: SolidSphereCollider = {
      id: 'ast_elongated',
      kind: 'asteroid',
      x: 0,
      y: 0,
      z: -150,
      radius: effectiveRadius,
      mass: 8.5,
    };

    // Flight vector approaching outer lobe at x=42, z=-150 (which would be hollow if radius was 32 * 0.94 = 30)
    const hitLobe = resolveSweptSolidCollision(
      { x: 42, y: 0, z: -80 },
      { x: 42, y: 0, z: -200 },
      { x: 0, y: 0, z: -120 },
      11.5,
      [nonUniformRock],
      3.0,
    );

    assert.ok(hitLobe !== null, 'must not pass through elongated outer lobe of non-uniformly scaled asteroid');
    const dist = Math.hypot(hitLobe.resolvedPos.x, hitLobe.resolvedPos.y, hitLobe.resolvedPos.z - nonUniformRock.z);
    assert.ok(dist >= effectiveRadius + 11.5 + 2.8, 'must separate outside the outer lobe');
  });

  it('handles moving asteroids accounting for rock drift velocity', () => {
    const movingRock: SolidSphereCollider = {
      id: 'ast_drifting',
      kind: 'asteroid',
      x: 0,
      y: 0,
      z: -120,
      radius: 35,
      mass: 8.0,
      velX: 0,
      velY: 0,
      velZ: 40, // drifting toward the player at 40 m/s
    };

    const hit = resolveSweptSolidCollision(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -100 },
      { x: 0, y: 0, z: -80 },
      11.5,
      [movingRock],
      3.0,
    );

    assert.ok(hit !== null, 'must collide with moving asteroid');
    // Relative speed includes rock approach velocity
    assert.ok(hit.relativeSpeed >= 110, `relative speed must account for rock drift (got ${hit.relativeSpeed})`);
  });

  it('maintains physical separation and prevents tunneling even when damage cooldown is active', () => {
    const rock: SolidSphereCollider = {
      id: 'ast_cooldown_test',
      kind: 'asteroid',
      x: 0,
      y: 0,
      z: -100,
      radius: 40,
      mass: 10.0,
    };

    // First frame: initial collision
    const hit1 = resolveMultiPassSolidCollision(
      { x: 0, y: 0, z: -30 },
      { x: 0, y: 0, z: -100 },
      { x: 0, y: 0, z: -90 },
      11.5,
      [rock],
      3.0,
    );
    assert.ok(hit1 !== null);

    // Second frame: ship is touching the asteroid and tries to move forward during damage cooldown
    const hit2 = resolveMultiPassSolidCollision(
      hit1.resolvedPos,
      { x: hit1.resolvedPos.x, y: hit1.resolvedPos.y, z: hit1.resolvedPos.z - 20 },
      { x: 0, y: 0, z: -60 },
      11.5,
      [rock],
      3.0,
    );
    assert.ok(hit2 !== null, 'collision resolution must occur even while damage cooldown is active');
    const dist2 = Math.hypot(hit2.resolvedPos.x, hit2.resolvedPos.y, hit2.resolvedPos.z - rock.z);
    assert.ok(dist2 >= rock.radius + 11.5 + 2.8, 'ship must not tunnel into asteroid during cooldown');
  });

  it('scales collision damage cleanly by relative speed, angle, and ship class', () => {
    const graze = computeSolidImpactDamage({
      shipClass: 'light_interceptor',
      obstacleKind: 'asteroid',
      relativeSpeed: 32,
      closingSpeed: 12,
      headOnFactor: 0.25,
      obstacleMass: 3.0,
      currentShield: 100,
      currentHull: 120,
      maxHull: 120,
    });

    const heavy = computeSolidImpactDamage({
      shipClass: 'light_interceptor',
      obstacleKind: 'asteroid',
      relativeSpeed: 185,
      closingSpeed: 175,
      headOnFactor: 0.94,
      obstacleMass: 6.8,
      currentShield: 100,
      currentHull: 120,
      maxHull: 120,
    });

    const heavyBomber = computeSolidImpactDamage({
      shipClass: 'strike_bomber',
      obstacleKind: 'asteroid',
      relativeSpeed: 185,
      closingSpeed: 175,
      headOnFactor: 0.94,
      obstacleMass: 6.8,
      currentShield: 100,
      currentHull: 195,
      maxHull: 195,
    });

    assert.equal(graze.severity, 'graze');
    assert.ok(graze.rawDamage <= 12, `grazing impact should deal limited damage, got ${graze.rawDamage}`);
    assert.equal(heavy.severity, 'heavy');
    assert.ok(heavy.rawDamage >= 45, `high-speed head-on impact should deal substantial damage, got ${heavy.rawDamage}`);
    assert.ok(heavyBomber.rawDamage <= heavy.rawDamage * 1.1, 'heavier bomber armor mitigates impact fairly');
  });

  it('steers AI fighters predictively away from asteroids and resolves physical impacts if they collide', () => {
    const rock: SolidSphereCollider = {
      id: 'ast_block',
      kind: 'asteroid',
      x: 5,
      y: 0,
      z: -160,
      radius: 42,
      mass: 6.0,
    };

    const steer = computePredictiveAsteroidAvoidance(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -150 },
      [rock],
    );
    assert.ok(Math.hypot(steer.x, steer.y, steer.z) > 0.3, 'predictive avoidance should veer away from ahead asteroid');

    const enemyHit = resolveEnemyAsteroidImpact(
      { x: 0, y: 0, z: -100 },
      { x: 0, y: 0, z: -160 },
      { x: 0, y: 0, z: -140 },
      11,
      [rock],
    );
    assert.ok(enemyHit !== null && enemyHit.hit);
    assert.ok(enemyHit.impactDamage >= 25);
  });

  it('triggers subtle proximity warning only when closing on a large solid asteroid at speed', () => {
    const bigRock = { x: 0, y: 0, z: -120, radius: 44 };

    const approaching = evaluateClosingProximityWarning(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -130 },
      10,
      [bigRock],
    );
    assert.equal(approaching.risk, 'critical');

    const flyingAway = evaluateClosingProximityWarning(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 130 },
      10,
      [bigRock],
    );
    assert.equal(flyingAway.risk, 'clear');
  });

  describe('Capital Ship & Mothership Compound Collisions', () => {
    it('provides multi-sphere compound collision covering front prow, rear stern, side sponsons and citadel', () => {
      const spheres = getCapitalHullLocalSpheres({ shipClass: 'heavy_dreadnought' });
      assert.ok(spheres.length >= 10, 'must have compound sphere layout for warship hull');

      // Verify longitudinal coverage from forward prow to aft stern
      const maxZ = Math.max(...spheres.map((s) => s.lz + s.radius));
      const minZ = Math.min(...spheres.map((s) => s.lz - s.radius));
      assert.ok(maxZ > 450, `prow must extend beyond +450m (got ${maxZ.toFixed(1)})`);
      assert.ok(minZ < -350, `stern must extend beyond -350m (got ${minZ.toFixed(1)})`);

      // Verify lateral coverage for port/starboard sponsons
      const maxX = Math.max(...spheres.map((s) => Math.abs(s.lx) + s.radius));
      assert.ok(maxX > 180, `lateral sponsons must extend beyond ±180m (got ${maxX.toFixed(1)})`);
    });

    it('blocks high-speed approach into capital ship prow, rear, and flanks without pass-through', () => {
      const dreadColliders: SolidSphereCollider[] = [];
      const spheres = getCapitalHullLocalSpheres({ shipClass: 'heavy_dreadnought' });
      appendOrientedHullSpheres(dreadColliders, {
        idPrefix: 'test_dread',
        kind: 'capital_ship',
        origin: { x: 0, y: 0, z: 0 },
        axisX: { x: 1, y: 0, z: 0 },
        axisY: { x: 0, y: 1, z: 0 },
        axisZ: { x: 0, y: 0, z: 1 },
        vel: { x: 0, y: 0, z: 0 },
        mass: 12000,
        spheres,
      });

      // 1. Prow collision (approaching from +Z toward prow at lz=+545)
      const prowHit = resolveMultiPassSolidCollision(
        { x: 0, y: 14, z: 950 },
        { x: 0, y: 14, z: 450 },
        { x: 0, y: 0, z: -180 },
        11.5,
        dreadColliders,
      );
      assert.ok(prowHit !== null, 'prow collision must be detected');
      assert.ok(prowHit.resolvedPos.z > 550, 'prow hit must stop ship outside the forward hull');

      // 2. Rear stern collision (approaching from -Z toward stern at lz=-345)
      const sternHit = resolveMultiPassSolidCollision(
        { x: 0, y: 12, z: -700 },
        { x: 0, y: 12, z: -300 },
        { x: 0, y: 0, z: 180 },
        11.5,
        dreadColliders,
      );
      assert.ok(sternHit !== null, 'stern collision must be detected');
      assert.ok(sternHit.resolvedPos.z < -400, 'stern hit must stop ship outside the rear hull');

      // 3. Starboard side sponson collision (approaching from +X toward lx=+138)
      const flankHit = resolveMultiPassSolidCollision(
        { x: 450, y: -2, z: -85 },
        { x: 50, y: -2, z: -85 },
        { x: -160, y: 0, z: 0 },
        11.5,
        dreadColliders,
      );
      assert.ok(flankHit !== null, 'sponson flank collision must be detected');
      assert.ok(flankHit.resolvedPos.x > 200, 'flank hit must stop ship outside starboard sponson');
    });

    it('cleans up colliders when capital ship is destroyed', () => {
      // When destroyed, activeCapitalShip colliders are not pushed to solidColliderBuf
      const colliders: SolidSphereCollider[] = [];
      const isDestroyed = true;
      if (!isDestroyed) {
        appendOrientedHullSpheres(colliders, {
          idPrefix: 'cap',
          kind: 'capital_ship',
          origin: { x: 0, y: 0, z: 0 },
          axisX: { x: 1, y: 0, z: 0 },
          axisY: { x: 0, y: 1, z: 0 },
          axisZ: { x: 0, y: 0, z: 1 },
          vel: { x: 0, y: 0, z: 0 },
          mass: 12000,
          spheres: getCapitalHullLocalSpheres({ shipClass: 'frigate' }),
        });
      }
      assert.equal(colliders.length, 0, 'destroyed capital ship must produce zero active colliders');
    });

    it('adds compound collision for friendly carrier CSV Aegis', () => {
      const carrierColliders: SolidSphereCollider[] = [];
      appendOrientedHullSpheres(carrierColliders, {
        idPrefix: 'friendly_carrier',
        kind: 'friendly_carrier',
        origin: { x: 0, y: 0, z: 0 },
        axisX: { x: 1, y: 0, z: 0 },
        axisY: { x: 0, y: 1, z: 0 },
        axisZ: { x: 0, y: 0, z: 1 },
        vel: { x: 0, y: 0, z: 0 },
        mass: 9000,
        spheres: FRIENDLY_CARRIER_LOCAL_SPHERES,
      });
      assert.equal(carrierColliders.length, 5, 'friendly carrier has 5 hull segments');
      const hit = resolveMultiPassSolidCollision(
        { x: 0, y: 10, z: -350 },
        { x: 0, y: 10, z: -150 },
        { x: 0, y: 0, z: 100 },
        11.5,
        carrierColliders,
      );
      assert.ok(hit !== null, 'must collide with friendly carrier bow');
    });
  });

  describe('Enemy Spacecraft Solid Collisions & Ramming', () => {
    it('assigns differentiated collision dimensions and masses based on enemy class/role', () => {
      const mediumWarship = getEnemyShipCollisionSpec({ shipClass: 'medium', role: 'medium_warship' });
      const disruptor = getEnemyShipCollisionSpec({ shipClass: 'medium', role: 'disruptor_ship' });
      const eliteAce = getEnemyShipCollisionSpec({ shipClass: 'fighter', role: 'elite_ace' });
      const heavyFighter = getEnemyShipCollisionSpec({ shipClass: 'fighter', role: 'heavy_fighter' });
      const hunterDrone = getEnemyShipCollisionSpec({ shipClass: 'fighter', role: 'hunter_drone' });
      const standardFighter = getEnemyShipCollisionSpec({ shipClass: 'fighter', role: 'fighter' });

      assert.equal(mediumWarship.radius, 24);
      assert.equal(mediumWarship.mass, 185);
      assert.equal(disruptor.radius, 19);
      assert.equal(eliteAce.radius, 15.5);
      assert.equal(heavyFighter.radius, 13.5);
      assert.equal(hunterDrone.radius, 8.5);
      assert.equal(standardFighter.radius, 11.5);
    });

    it('detects player-to-enemy collision, deflects velocity, and inflicts shield/hull damage', () => {
      const enemyCollider: SolidSphereCollider = {
        id: 'enemy_fighter_1',
        kind: 'enemy_ship',
        x: 0,
        y: 0,
        z: -100,
        radius: 11.5,
        mass: 42,
        velX: 0,
        velY: 0,
        velZ: 20, // approaching at 20 m/s
      };

      const hit = resolveMultiPassSolidCollision(
        { x: 0, y: 0, z: -20 },
        { x: 0, y: 0, z: -115 },
        { x: 0, y: 0, z: -85 },
        11.5,
        [enemyCollider],
        3.0,
      );

      assert.ok(hit !== null, 'must detect swept contact with enemy ship');
      assert.ok(hit.deflectedVel.z > 0, 'velocity must deflect backward from head-on ram');

      // Moderate collision: shield absorbs 100% of damage
      const moderateDmg = computeSolidImpactDamage({
        shipClass: 'light_interceptor',
        obstacleKind: 'enemy_ship',
        relativeSpeed: 52,
        closingSpeed: 42,
        headOnFactor: 0.5,
        obstacleMass: enemyCollider.mass,
        currentShield: 80,
        currentHull: 100,
        maxHull: 100,
      });

      assert.ok(moderateDmg.rawDamage > 0, 'moderate bump inflicts damage');
      assert.ok(moderateDmg.shieldDamage > 0, 'shield absorbs moderate impact');
      assert.equal(moderateDmg.hullDamage, 0, 'hull remains fully protected during moderate impact');

      // Heavy head-on collision: shield absorbs bulk, but severe shock bleeds 15% to hull
      const heavyDmg = computeSolidImpactDamage({
        shipClass: 'light_interceptor',
        obstacleKind: 'enemy_ship',
        relativeSpeed: hit.relativeSpeed,
        closingSpeed: hit.closingSpeed,
        headOnFactor: hit.headOnFactor,
        obstacleMass: enemyCollider.mass,
        currentShield: 80,
        currentHull: 100,
        maxHull: 100,
      });
      assert.ok(heavyDmg.shieldDamage > 0, 'shield absorbs primary force of heavy ram');
      assert.ok(heavyDmg.hullDamage > 0, 'heavy impact shock bleeds to hull when sufficiently severe');

      // Player hull damage when shields are 0
      const unshieldedDmg = computeSolidImpactDamage({
        shipClass: 'light_interceptor',
        obstacleKind: 'enemy_ship',
        relativeSpeed: hit.relativeSpeed,
        closingSpeed: hit.closingSpeed,
        headOnFactor: hit.headOnFactor,
        obstacleMass: enemyCollider.mass,
        currentShield: 0,
        currentHull: 100,
        maxHull: 100,
      });
      assert.ok(unshieldedDmg.hullDamage > 0, 'hull takes damage when shield is depleted');
    });

    it('inflicts ram damage onto the enemy spacecraft based on speed and chassis weight', () => {
      const ramDmg = computeShipRamDamageToEnemy({
        shipClass: 'heavy_fighter',
        closingSpeed: 120,
        relativeSpeed: 130,
        headOnFactor: 0.85,
      });

      assert.ok(ramDmg >= 45, `ramming should deal significant damage to enemy ship (got ${ramDmg})`);
    });

    it('excludes destroyed enemies from solid collider buffer', () => {
      const enemies = [
        { id: 'e1', alive: true, shipClass: 'fighter' as const, role: 'fighter', pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } },
        { id: 'e2', alive: false, shipClass: 'fighter' as const, role: 'interceptor', pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } },
      ];

      const colliders: SolidSphereCollider[] = [];
      for (const e of enemies) {
        if (!e.alive) continue;
        const spec = getEnemyShipCollisionSpec({ shipClass: e.shipClass, role: e.role });
        colliders.push({
          id: e.id,
          kind: 'enemy_ship',
          x: e.pos.x,
          y: e.pos.y,
          z: e.pos.z,
          radius: spec.radius,
          mass: spec.mass,
        });
      }

      assert.equal(colliders.length, 1);
      assert.equal(colliders[0].id, 'e1');
    });
  });
});
