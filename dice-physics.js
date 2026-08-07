/**
 * DicePhysics — cannon-es physics for Jhandi Burja
 * Deterministic results: dice tumble realistically, then SNAP to the
 * predetermined faceOrder results so 3D always matches the 2D payout.
 *
 * Requires vendor/cannon-es.global.js to have exposed window.CANNON.
 * Disables itself on weak devices (hardwareConcurrency <= 4).
 */

class DicePhysics {
    constructor(scene, diceMeshes, cupGroup, options) {
        options = options || {};
        this.scene = scene;
        this.diceMeshes = diceMeshes || [];
        this.cupGroup = cupGroup || null;

        this.world = null;
        this.bodies = [];
        this.cupBody = null;
        this.boardBody = null;
        this.boardGroup = options.boardGroup || null;
        this.tableWalls = [];

        this.enabled = false;
        this.active = false;
        this.rafId = null;
        this.clock = null;

        this.onRattle = null;           // fn(intensity 0..1) — collision-driven sound
        this.rattleMinImpact = 1.2;

        // Tuning knobs — more power = more violent tumble (pass via options)
        this.shakePower = (typeof options.shakePower === 'number') ? options.shakePower : 1.0;
        this.spillPower = (typeof options.spillPower === 'number') ? options.spillPower : 1.0;

        this.DICE_SIZE = 1.5;
        this.SPACING = 1.95;
        this.END_Y = this.DICE_SIZE / 2 + 0.1;

        this.GRID = [
            { x: -this.SPACING, z: -this.SPACING * 0.3 },
            { x: 0,             z: -this.SPACING * 0.3 },
            { x: this.SPACING,  z: -this.SPACING * 0.3 },
            { x: -this.SPACING, z: this.SPACING * 0.5 },
            { x: 0,             z: this.SPACING * 0.5 },
            { x: this.SPACING,  z: this.SPACING * 0.5 }
        ];

        // Three.js BoxGeometry materials: 0=+X 1=-X 2=+Y 3=-Y 4=+Z 5=-Z
        // Result 1-6 → rotation that puts the symbol face on top
        this.FACE_ROTATION = {
            1: [0, 0, Math.PI / 2],
            2: [0, 0, -Math.PI / 2],
            3: [0, 0, 0],
            4: [0, 0, Math.PI],
            5: [-Math.PI / 2, 0, 0],
            6: [Math.PI / 2, 0, 0]
        };

        this.weakDevice = false;
        if (typeof navigator !== 'undefined') {
            this.weakDevice = (navigator.hardwareConcurrency || 8) <= 4;
        }
        if (options.allowPhysics === false) {
            this.weakDevice = true;
        }
    }

    init() {
        if (!window.CANNON || this.enabled || this.weakDevice) return false;

        var C = window.CANNON;
        var world = new C.World({ gravity: new C.Vec3(0, -30, 0) });
        world.broadphase = new C.SAPBroadphase(world);
        world.allowSleep = true;
        world.solver.iterations = 10;

        var dieMat = new C.Material('die');
        var tableMat = new C.Material('table');
        var cupMat = new C.Material('cup');

        world.addContactMaterial(new C.ContactMaterial(dieMat, tableMat, {
            friction: 0.5,
            restitution: 0.26
        }));
        world.addContactMaterial(new C.ContactMaterial(dieMat, cupMat, {
            friction: 0.2,
            restitution: 0.15
        }));
        world.addContactMaterial(new C.ContactMaterial(dieMat, dieMat, {
            friction: 0.3,
            restitution: 0.18
        }));

        // Table: static infinite plane at y=0
        var tableBody = new C.Body({ mass: 0, material: tableMat });
        tableBody.addShape(new C.Plane());
        tableBody.quaternion.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2);
        world.addBody(tableBody);

        // Board: thin flat plywood plate the dice land on. Kept static and
        // posed directly each tick, so the whole assembly (board + cup) can
        // shake and tilt together in every direction.
        var boardBody = new C.Body({ mass: 0, material: tableMat });
        boardBody.addShape(new C.Box(new C.Vec3(4.3, 0.05, 4.3)));
        boardBody.position.set(0, -0.05, 0);
        world.addBody(boardBody);
        this.boardBody = boardBody;

        // Invisible table-edge walls keep dice on the felt
        var wallDefs = [
            { w: 13.3, d: 0.15, h: 0.25, x: 0, z: 5.15 },
            { w: 13.3, d: 0.15, h: 0.25, x: 0, z: -5.15 },
            { w: 0.15, d: 10,   h: 0.25, x: 6.575, z: 0 },
            { w: 0.15, d: 10,   h: 0.25, x: -6.575, z: 0 }
        ];
        for (var w = 0; w < wallDefs.length; w++) {
            var def = wallDefs[w];
            var wall = new C.Body({ mass: 0 });
            wall.addShape(new C.Box(new C.Vec3(def.w / 2, def.h / 2, def.d / 2)));
            wall.position.set(def.x, def.h / 2, def.z);
            world.addBody(wall);
            this.tableWalls.push(wall);
        }

        // Cup: truncated cone (radiusBottom 5.0, radiusTop 3.2, height 4.2)
        // CANNON.Cylinder axis = Y, center at half height.
        var cupShape = new C.Cylinder(3.2, 5.0, 4.2, 16);
        var cupBody = new C.Body({ mass: 0, material: cupMat });
        cupBody.addShape(cupShape);
        cupBody.position.set(0, 2.1, 0);
        world.addBody(cupBody);
        this.cupBody = cupBody;

        // Temporary top lid so dice rattle inside during shake (removed on spill)
        var lidShape = new C.Cylinder(2.9, 2.9, 0.1, 12);
        this.lidBody = new C.Body({ mass: 0 });
        this.lidBody.addShape(lidShape);
        this.lidBody.position.set(0, 4.4, 0);
        this.lidBody.collisionResponse = false;
        world.addBody(this.lidBody);
        this.lidBody.collisionResponse = true;
        this.lidVisible = true;

        // Six dice bodies (mass 1, box 1.5)
        var half = this.DICE_SIZE / 2;
        for (var i = 0; i < 6; i++) {
            var shape = new C.Box(new C.Vec3(half, half, half));
            var body = new C.Body({
                mass: 1,
                material: dieMat,
                shape: shape,
                allowSleep: true,
                sleepSpeedLimit: 0.3,
                sleepTimeLimit: 0.4
            });
            body.addEventListener('collide', this._onCollide.bind(this));
            world.addBody(body);
            this.bodies.push(body);
        }

        this.world = world;
        this.clock = new THREE.Clock();
        this.enabled = true;
        return true;
    }

    _onCollide(e) {
        if (!this.onRattle) return;
        var impact = 0;
        try {
            impact = e.contact.getImpactVelocityAlongNormal();
        } catch (err) {
            return;
        }
        if (impact >= this.rattleMinImpact) {
            this.onRattle(Math.min(1, impact / 6));
        }
    }

    /** Reset dice into the cup at the grid, neutral cup pose */
    reset() {
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            body.position.set(this.GRID[i].x, this.END_Y, this.GRID[i].z);
            body.quaternion.set(0, 0, 0, 1);
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.force.setZero();
            body.torque.setZero();
            body.wakeUp();
            var mesh = this.diceMeshes[i].mesh;
            mesh.position.copy(body.position);
            mesh.quaternion.copy(body.quaternion);
            mesh.visible = false;
        }
        this.cupBody.position.set(0, 2.1, 0);
        this.cupBody.quaternion.set(0, 0, 0, 1);
        if (this.boardBody) {
            this.boardBody.position.set(0, -0.05, 0);
            this.boardBody.quaternion.set(0, 0, 0, 1);
        }
        this.lidBody.position.set(0, 4.4, 0);
        this.lidVisible = true;
        // Spill() removes the physics lid; put it back before the next shake
        if (this.world && this.world.bodies.indexOf(this.lidBody) === -1) {
            this.world.addBody(this.lidBody);
        }
        this._syncCup();
    }

    /** Cup moves with the shaker: human-like random wobble + thud bursts.
     *  Dice are knocked around with linear AND angular kicks so they visibly
     *  tumble inside, then a quick slam-down sells the end of the shake. */
    async shake(durationMs) {
        if (!this.enabled) return;
        this.active = true;
        var start = performance.now();
        var lastShuffle = 0;
        var thumpNext = start + 150 + Math.random() * 200;
        var wob = { x: 0, y: 0, rz: 0, rx: 0, ry: 0, tx: 0, ty: 0, trz: 0, trx: 0, try: 0, next: 0 };
        var i, body, v, offset;

        return new Promise((resolve) => {
            var tick = () => {
                var elapsed = performance.now() - start;
                var progress = Math.min(elapsed / durationMs, 1);
                var envelope = Math.sin(progress * Math.PI);

                // Random-walk wobble: retarget the cup pose every 90-160ms
                if (elapsed >= wob.next) {
                    wob.next = elapsed + 90 + Math.random() * 70;
                    var s = envelope * 2;
                    wob.tx = (Math.random() * 0.34 - 0.17) * s;
                    wob.ty = (Math.random() * 0.22 - 0.11) * s;
                    wob.trz = (Math.random() * 0.1 - 0.05) * s;
                    wob.trx = (Math.random() * 0.06 - 0.03) * s;
                    wob.try = (Math.random() * 0.08 - 0.04) * s;
                }
                wob.x += (wob.tx - wob.x) * 0.35;
                wob.y += (wob.ty - wob.y) * 0.35;
                wob.rz += (wob.trz - wob.rz) * 0.35;
                wob.rx += (wob.trx - wob.rx) * 0.35;
                wob.ry += (wob.try - wob.ry) * 0.35;

                // End-of-shake slam-down: press the cup into the table, then recover
                var dip = 0;
                if (progress > 0.8) {
                    dip = -0.12 * Math.sin((progress - 0.8) / 0.2 * Math.PI);
                }
                this.cupBody.position.x = wob.x;
                this.cupBody.position.y = 2.1 + wob.y + dip;
                this.cupBody.quaternion.setFromEuler(wob.rx, wob.ry, wob.rz);

                // The board shakes and tilts WITH the cup so every axis tumbles.
                // Position keeps a small lateral sway; the orientation follows
                // the cup's wobble so both angles (tilt + roll) move together.
                if (this.boardBody) {
                    this.boardBody.position.set(wob.x / 2, -0.05, wob.x / 2);
                    this.boardBody.quaternion.setFromEuler(wob.rx, wob.ry, wob.rz);
                }

                if (elapsed >= thumpNext) {
                    // Hard thud: dice genuinely tumble (big linear + angular kicks)
                    thumpNext = elapsed + 150 + Math.random() * 180;
                    for (i = 0; i < 6; i++) {
                        body = this.bodies[i];
                        if (body.sleepState === 2) body.wakeUp();
                        var p = this.shakePower;
                        var mag = (3.5 + Math.random() * 3.5) * envelope * p;
                        v = new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 6,
                            Math.random() * 3 + 0.9,
                            (Math.random() - 0.5) * 6
                        );
                        v.scale(mag, v);
                        offset = new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 0.9,
                            (Math.random() - 0.5) * 0.5,
                            (Math.random() - 0.5) * 0.9
                        );
                        body.applyImpulse(v, body.position.vadd(offset, new window.CANNON.Vec3()));
                        body.angularVelocity.vadd(new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 13 * p,
                            (Math.random() - 0.5) * 13 * p,
                            (Math.random() - 0.5) * 13 * p
                        ), body.angularVelocity);
                    }
                } else if (elapsed - lastShuffle > 55) {
                    // Gentle shuffle between thuds keeps the rattle continuous
                    lastShuffle = elapsed;
                    for (i = 0; i < 6; i++) {
                        body = this.bodies[i];
                        if (body.sleepState === 2) body.wakeUp();
                        var mag2 = (0.5 + Math.random() * 0.7) * envelope;
                        v = new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 3,
                            Math.random() * 1.0 + 0.2,
                            (Math.random() - 0.5) * 3
                        );
                        v.scale(mag2, v);
                        offset = new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 0.6,
                            (Math.random() - 0.5) * 0.4,
                            (Math.random() - 0.5) * 0.6
                        );
                        body.applyImpulse(v, body.position.vadd(offset, new window.CANNON.Vec3()));
                        body.angularVelocity.vadd(new window.CANNON.Vec3(
                            (Math.random() - 0.5) * 4,
                            (Math.random() - 0.5) * 4,
                            (Math.random() - 0.5) * 4
                        ), body.angularVelocity);
                    }
                }

                // Clamp dice inside the cup
                for (i = 0; i < 6; i++) {
                    body = this.bodies[i];
                    if (body.position.y > 3.6) {
                        body.position.y = 3.6;
                        body.velocity.y = Math.min(body.velocity.y, 0);
                    }
                }

                this._step();
                this._syncVisuals();

                if (progress < 1) {
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    this._stopShake();
                    resolve();
                }
            };
            tick();
        });
    }

    _stopShake() {
        // Quiet the dice and return the cup to neutral
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.force.setZero();
            body.torque.setZero();
        }
        this.cupBody.position.set(0, 2.1, 0);
        this.cupBody.quaternion.set(0, 0, 0, 1);
        if (this.boardBody) {
            this.boardBody.position.set(0, -0.05, 0);
            this.boardBody.quaternion.set(0, 0, 0, 1);
        }
        this._syncCup();
    }

    /** Authentic set-down reveal: board stays flat, the cup lifts straight up,
     *  and the dice hop once so they visibly tumble and settle on the board.
     *  Dice are clustered at the cup floor with random start orientations. */
    async spill() {
        if (!this.enabled) return;
        var i, body;

        // Open the visual cap before tipping
        if (this.cupGroup && this.cupGroup.userData.topCapMesh) {
            this.cupGroup.userData.topCapMesh.visible = false;
        }
        this.lidVisible = false;
        // Remove the physics lid so dice can escape cleanly (re-added on reset)
        if (this.lidBody && this.world) {
            this.world.removeBody(this.lidBody);
        }

        // Cluster dice into a tight ring at the cup floor → coherent launch
        for (i = 0; i < 6; i++) {
            body = this.bodies[i];
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.force.setZero();
            body.torque.setZero();
            var ang = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
            var rad = 0.8 + Math.random() * 0.9;
            body.position.set(Math.cos(ang) * rad, this.END_Y + Math.random() * 0.2, Math.sin(ang) * rad);
            // Random start orientation — NOT the identity quaternion. Every dice
            // starting +Y-up (Itta) meant a weak tumble landed them all Itta.
            // Random orientation guarantees varied faces even on low-power shakes.
            body.quaternion.setFromEuler(
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2
            );
            body.wakeUp();
        }

        // Board stays level under the reveal
        if (this.boardBody) {
            this.boardBody.position.set(0, -0.05, 0);
            this.boardBody.quaternion.set(0, 0, 0, 1);
        }

        // Authentic "set it down, lift the bucket" reveal: the board is flat,
        // the cup rises STRAIGHT up (no tip), and each die gets one small hop
        // as the cup lifts so they visibly tumble and settle on the board.
        // Cameras: desktop (0,12,7) fov50, portrait mobile (0,14,8) fov55 —
        // lifting to ~14 clears both, then the whole cup hides itself.
        var start = performance.now();
        var duration = 650;
        var hopped = false;

        return new Promise((resolve) => {
            var tick = () => {
                var t = Math.min((performance.now() - start) / duration, 1);
                var eased = 1 - Math.pow(1 - t, 3);

                // Pop the dice up ~30% in, right as the cup rim starts clearing
                if (!hopped && eased >= 0.3) {
                    hopped = true;
                    for (i = 0; i < 6; i++) {
                        body = this.bodies[i];
                        body.wakeUp();
                        var p = this.spillPower;
                        body.velocity.set(
                            (Math.random() - 0.5) * 3 * p,
                            (2.5 + Math.random() * 1.5) * p,
                            (Math.random() - 0.5) * 3 * p
                        );
                        body.angularVelocity.set(
                            (Math.random() - 0.5) * 8 * p,
                            (Math.random() - 0.5) * 8 * p,
                            (Math.random() - 0.5) * 8 * p
                        );
                    }
                }

                // Straight lift: 2.2 → ~3.3 while clearing, then up out of frame
                var y;
                if (eased < 0.25) {
                    y = 2.2 + (eased / 0.25) * 1.1;
                } else {
                    var riseT = (eased - 0.25) / 0.75;
                    y = 3.3 + riseT * 10.7;
                }
                this.cupBody.position.set(0, y, 0);
                this.cupBody.quaternion.set(0, 0, 0, 1);

                this._step();
                this._syncVisuals();

                if (t < 1) {
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    // Fully out of frame: hide the whole cup until next cover
                    if (this.cupGroup) this.cupGroup.visible = false;
                    resolve();
                }
            };
            tick();
        });
    }

    /** Wait until all dice have come to rest (with a safety cap) */
    waitForSettle() {
        if (!this.enabled) return Promise.resolve();
        var self = this;
        var start = performance.now();

        return new Promise((resolve) => {
            var poll = () => {
                var now = performance.now();
                var allAsleep = true;
                for (var i = 0; i < 6; i++) {
                    var body = self.bodies[i];
                    var stillMoving = body.velocity.lengthSquared() > 0.02 ||
                        body.angularVelocity.lengthSquared() > 0.02;
                    if (stillMoving || body.sleepState !== 2) {
                        allAsleep = false;
                        break;
                    }
                }
                self._step();
                self._syncVisuals();
                if (allAsleep || now - start > 7000) {
                    resolve();
                } else {
                    setTimeout(poll, 70);
                }
            };
            setTimeout(poll, 200);
        });
    }

    /**
     * Read the ACTUAL settled face of every die straight from the physics
     * body quaternion. This is the source of truth — what the user sees IS
     * the result. Returns [1-6] (symbol index + 1).
     *
     * BoxGeometry group -> material index -> symbol (identity mapping):
     *   +X=1(Jhandi), -X=2(Burja), +Y=3(Itta), -Y=4(Paan), +Z=5(Chidi), -Z=6(Hukum)
     * We transform each local face normal by the body quaternion and pick
     * the face whose normal is closest to world-up (0,1,0).
     */
    getSettledResults() {
        if (!this.enabled) return null;
        var up = new THREE.Vector3(0, 1, 0);
        var normals = [
            new THREE.Vector3(1, 0, 0),
            new THREE.Vector3(-1, 0, 0),
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, -1, 0),
            new THREE.Vector3(0, 0, 1),
            new THREE.Vector3(0, 0, -1)
        ];
        var results = [];
        for (var i = 0; i < 6; i++) {
            var mesh = this.diceMeshes[i].mesh;
            var quat = mesh.quaternion;
            var bestFace = 0;
            var bestDot = -Infinity;
            for (var f = 0; f < 6; f++) {
                var n = normals[f].clone().applyQuaternion(quat);
                var dot = n.dot(up);
                if (dot > bestDot) {
                    bestDot = dot;
                    bestFace = f;
                }
            }
            results.push(bestFace + 1);
        }
        return results;
    }

    /** Snap every die to its exact grid position + rotation result (quick 140ms tween) */
    snapToResults(results) {
        if (!this.enabled) return Promise.resolve();
        var self = this;
        var start = performance.now();
        var duration = 140;

        // Stop dice bodies moving; keep them attached to their tweens
        for (var i = 0; i < 6; i++) {
            var body = self.bodies[i];
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.wakeUp();
        }

        var snapFrom = [];
        for (var j = 0; j < 6; j++) {
            var mesh = self.diceMeshes[j].mesh;
            snapFrom.push({
                pos: mesh.position.clone(),
                quat: mesh.quaternion.clone()
            });
        }

        return new Promise((resolve) => {
            var tick = () => {
                var t = Math.min((performance.now() - start) / duration, 1);
                var eased = 1 - Math.pow(1 - t, 3);

                for (var i = 0; i < 6; i++) {
                    var mesh = self.diceMeshes[i].mesh;
                    var target = self.GRID[i];
                    var rot = self.FACE_ROTATION[results[i]] || [0, 0, 0];

                    mesh.position.lerpVectors(snapFrom[i].pos, new THREE.Vector3(target.x, self.END_Y, target.z), eased);
                    var targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
                    mesh.quaternion.slerpQuaternions(snapFrom[i].quat, targetQuat, eased);

                    var body = self.bodies[i];
                    body.position.copy(mesh.position);
                    body.quaternion.copy(mesh.quaternion);
                }

                if (t < 1) {
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    resolve();
                }
            };
            tick();
        });
    }

    /** Stop the simulation loop */
    stop() {
        this.active = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.world) {
            for (var i = 0; i < 6; i++) {
                var body = this.bodies[i];
                body.velocity.setZero();
                body.angularVelocity.setZero();
            }
        }
    }

    // ------------------------------------------------------------------

    _step() {
        var dt = Math.min(this.clock.getDelta(), 0.05);
        this.world.step(1 / 60, dt, 8);
    }

    _syncVisuals() {
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            var mesh = this.diceMeshes[i].mesh;
            if (mesh.visible) {
                mesh.position.copy(body.position);
                mesh.quaternion.copy(body.quaternion);
            }
        }
        this._syncCup();
        this._syncBoard();
    }

    _syncCup() {
        if (!this.cupGroup || !this.cupBody) return;
        // Cup mesh base sits at y=0; cylinder center at y=2.1
        this.cupGroup.position.set(
            this.cupBody.position.x,
            this.cupBody.position.y - 2.1,
            this.cupBody.position.z
        );
        this.cupGroup.quaternion.copy(this.cupBody.quaternion);
    }

    _syncBoard() {
        if (!this.boardGroup || !this.boardBody) return;
        this.boardGroup.position.copy(this.boardBody.position);
        this.boardGroup.quaternion.copy(this.boardBody.quaternion);
    }
}

DicePhysics.available = function () {
    return typeof window !== 'undefined' && !!window.CANNON;
};

window.DicePhysics = DicePhysics;
