/**
 * DicePhysics — High-Fidelity Rigid-Body Physics Engine for Jhandi Burja
 * Powered by Cannon-es. Simulates authentic physical tumbling of 6 dice inside
 * a hollow 3D cup, natural momentum transfer, realistic collision audio,
 * and genuine face detection directly from settled physics quaternions.
 */

class DicePhysics {
    constructor(scene, diceMeshes, cupGroup, options) {
        options = options || {};
        this.scene = scene;
        this.diceMeshes = diceMeshes || [];
        this.cupGroup = cupGroup || null;
        this.boardGroup = options.boardGroup || null;

        this.world = null;
        this.bodies = [];
        this.cupBody = null;
        this.boardBody = null;
        this.tableWalls = [];

        this.enabled = false;
        this.active = false;
        this.rafId = null;
        this.clock = null;

        this.onRattle = null;
        this.rattleMinImpact = 0.9;

        this.shakePower = (typeof options.shakePower === 'number') ? options.shakePower : 1.35;

        this.DICE_SIZE = 1.25;
        this.HALF_DICE = this.DICE_SIZE / 2;
        this.END_Y = this.HALF_DICE;

        // Cup dimensions (matching visual DiceCup)
        this.outerBottomRadius = 3.0;
        this.innerBottomRadius = 2.65;
        this.outerTopRadius = 2.4;
        this.innerTopRadius = 2.05;
        this.cupHeight = 4.8;
    }

    init() {
        if (!window.CANNON || this.enabled) return false;

        var C = window.CANNON;
        var world = new C.World({ gravity: new C.Vec3(0, -28, 0) });
        world.broadphase = new C.SAPBroadphase(world);
        world.allowSleep = true;
        world.solver.iterations = 14;
        world.solver.tolerance = 0.001;

        var dieMat = new C.Material('die');
        var tableMat = new C.Material('table');
        var cupMat = new C.Material('cup');

        // Contact materials
        world.addContactMaterial(new C.ContactMaterial(dieMat, tableMat, {
            friction: 0.45,
            restitution: 0.24,
            contactEquationStiffness: 1e7,
            contactEquationRelaxation: 3
        }));
        world.addContactMaterial(new C.ContactMaterial(dieMat, cupMat, {
            friction: 0.22,
            restitution: 0.30,
            contactEquationStiffness: 1e7,
            contactEquationRelaxation: 3
        }));
        world.addContactMaterial(new C.ContactMaterial(dieMat, dieMat, {
            friction: 0.32,
            restitution: 0.28,
            contactEquationStiffness: 1e7,
            contactEquationRelaxation: 3
        }));

        // Table floor: static infinite plane at y = 0
        var tableBody = new C.Body({ mass: 0, material: tableMat });
        tableBody.addShape(new C.Plane());
        tableBody.quaternion.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2);
        world.addBody(tableBody);

        // Wooden gaming board: 10.0 x 10.0 x 0.12, flush with y = 0
        var boardBody = new C.Body({ mass: 0, material: tableMat });
        boardBody.addShape(new C.Box(new C.Vec3(5.0, 0.06, 5.0)));
        boardBody.position.set(0, -0.06, 0);
        world.addBody(boardBody);
        this.boardBody = boardBody;

        // Table safety edge walls to keep dice on table
        var wallDefs = [
            { w: 13.5, d: 0.2, h: 1.0, x: 0, z: 5.2 },
            { w: 13.5, d: 0.2, h: 1.0, x: 0, z: -5.2 },
            { w: 0.2, d: 10.6, h: 1.0, x: 6.6, z: 0 },
            { w: 0.2, d: 10.6, h: 1.0, x: -6.6, z: 0 }
        ];
        for (var w = 0; w < wallDefs.length; w++) {
            var def = wallDefs[w];
            var wall = new C.Body({ mass: 0 });
            wall.addShape(new C.Box(new C.Vec3(def.w / 2, def.h / 2, def.d / 2)));
            wall.position.set(def.x, def.h / 2, def.z);
            world.addBody(wall);
            this.tableWalls.push(wall);
        }

        // Hollow compound collision cup: 16 wall segment boxes + 1 roof cap
        var cupBody = new C.Body({ mass: 0, material: cupMat });
        var numSegments = 16;
        var wallThickness = this.outerBottomRadius - this.innerBottomRadius; // ~0.35
        var rMid = (this.innerBottomRadius + this.outerBottomRadius) * 0.5; // ~2.82
        var segWidth = 2 * rMid * Math.tan(Math.PI / numSegments) + 0.15; // with overlap

        for (var s = 0; s < numSegments; s++) {
            var angle = (s / numSegments) * Math.PI * 2;
            var boxShape = new C.Box(new C.Vec3(wallThickness / 2, this.cupHeight / 2, segWidth / 2));
            var posX = Math.cos(angle) * rMid;
            var posZ = Math.sin(angle) * rMid;
            var posY = this.cupHeight / 2;

            var quat = new C.Quaternion();
            quat.setFromAxisAngle(new C.Vec3(0, 1, 0), -angle);

            cupBody.addShape(boxShape, new C.Vec3(posX, posY, posZ), quat);
        }

        // Top roof cap: seals top of the inverted cup
        var roofShape = new C.Box(new C.Vec3(this.outerTopRadius, 0.15, this.outerTopRadius));
        cupBody.addShape(roofShape, new C.Vec3(0, this.cupHeight + 0.15, 0));

        cupBody.position.set(0, 0, 0);
        world.addBody(cupBody);
        this.cupBody = cupBody;

        // Six dynamic dice rigid bodies
        var half = this.HALF_DICE;
        for (var i = 0; i < 6; i++) {
            var shape = new C.Box(new C.Vec3(half, half, half));
            var body = new C.Body({
                mass: 1.0,
                material: dieMat,
                shape: shape,
                linearDamping: 0.12,
                angularDamping: 0.16,
                allowSleep: true,
                sleepSpeedLimit: 0.15,
                sleepTimeLimit: 0.25
            });

            // Start inside cup with randomized 3D orientations
            var ang = (i / 6) * Math.PI * 2 + 0.3;
            var rad = 0.95;
            body.position.set(Math.cos(ang) * rad, half + 0.05, Math.sin(ang) * rad);
            body.quaternion.setFromEuler(
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2
            );

            body.addEventListener('collide', this._onCollide.bind(this));
            world.addBody(body);
            this.bodies.push(body);
        }

        this.world = world;
        this.clock = new THREE.Clock();
        this.enabled = true;
        this._syncVisuals();
        return true;
    }

    _onCollide(e) {
        var impact = 0;
        try {
            impact = e.contact.getImpactVelocityAlongNormal();
        } catch (err) {
            return;
        }

        if (impact < this.rattleMinImpact) return;

        var normImpact = Math.min(1.0, (impact - this.rattleMinImpact) / 6.0);

        // Physical collision audio routing
        if (window.soundManager) {
            var targetMat = e.body && e.body.material ? e.body.material.name : '';
            if (targetMat === 'die') {
                window.soundManager.playDieDieImpact(normImpact);
            } else if (targetMat === 'cup') {
                window.soundManager.playDieCupImpact(normImpact);
            } else if (targetMat === 'table') {
                window.soundManager.playDieTableImpact(normImpact);
            } else {
                window.soundManager.playDieDieImpact(normImpact * 0.7);
            }
        }

        if (this.onRattle) {
            this.onRattle(normImpact);
        }
    }

    /** Reset dice into cluster inside cup with varied orientations */
    reset() {
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            var ang = (i / 6) * Math.PI * 2 + 0.3;
            var rad = 0.95;
            body.position.set(Math.cos(ang) * rad, this.HALF_DICE + 0.05, Math.sin(ang) * rad);
            // Diverse 3D orientation so dice never start identical
            body.quaternion.setFromEuler(
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2,
                Math.random() * Math.PI * 2
            );
            body.velocity.setZero();
            body.angularVelocity.setZero();
            body.force.setZero();
            body.torque.setZero();
            body.wakeUp();

            var mesh = this.diceMeshes[i].mesh;
            mesh.position.copy(body.position);
            mesh.quaternion.copy(body.quaternion);
            mesh.visible = true;
        }

        this.cupBody.position.set(0, 0, 0);
        this.cupBody.quaternion.set(0, 0, 0, 1);
        if (this.cupGroup) {
            this.cupGroup.position.set(0, 0, 0);
            this.cupGroup.quaternion.set(0, 0, 0, 1);
            this.cupGroup.visible = true;
        }
        this._syncVisuals();
    }

    /**
     * Physical shake: Agitates the cup kinematically in 3D.
     * Momentum transfers directly to dice via hollow wall collisions and off-center torques.
     */
    async shake(durationMs = 1200) {
        if (!this.enabled) return;
        this.active = true;
        var start = performance.now();
        var lastAgitate = 0;
        var C = window.CANNON;

        // Wake all dice and give initial rotational kick
        for (var d = 0; d < 6; d++) {
            this.bodies[d].wakeUp();
            this.bodies[d].angularVelocity.set(
                (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * 20
            );
        }

        return new Promise((resolve) => {
            var tick = () => {
                var elapsed = performance.now() - start;
                var progress = Math.min(elapsed / durationMs, 1);
                var envelope = Math.sin(progress * Math.PI);

                // Kinematic cup shaking motion in 3D
                var freq = 0.024;
                var ampX = 0.55 * envelope * this.shakePower;
                var ampZ = 0.45 * envelope * this.shakePower;
                var liftY = Math.abs(Math.sin(elapsed * 0.022)) * 0.42 * envelope;

                var cupX = Math.cos(elapsed * freq * 1.3) * ampX;
                var cupZ = Math.sin(elapsed * freq * 1.7) * ampZ;
                var cupY = liftY;

                var rotZ = Math.sin(elapsed * freq * 1.5) * 0.10 * envelope;
                var rotX = Math.cos(elapsed * freq * 1.2) * 0.08 * envelope;

                this.cupBody.position.set(cupX, cupY, cupZ);
                this.cupBody.quaternion.setFromEuler(rotX, 0, rotZ);

                // Agitation bursts with off-center contact points for genuine physical torque
                if (elapsed - lastAgitate > 80 && progress < 0.88) {
                    lastAgitate = elapsed;
                    for (var i = 0; i < 6; i++) {
                        var body = this.bodies[i];
                        body.wakeUp();

                        var p = this.shakePower * envelope;
                        // Linear impulse
                        var impulse = new C.Vec3(
                            (Math.random() - 0.5) * 6.0 * p,
                            (Math.random() * 3.5 + 1.2) * p,
                            (Math.random() - 0.5) * 6.0 * p
                        );

                        // CRITICAL: Off-center lever arm produces strong rotational torque (r x F)
                        var offset = new C.Vec3(
                            (Math.random() - 0.5) * this.DICE_SIZE * 0.85,
                            (Math.random() - 0.5) * this.DICE_SIZE * 0.85,
                            (Math.random() - 0.5) * this.DICE_SIZE * 0.85
                        );
                        var contactPoint = body.position.vadd(offset, new C.Vec3());
                        body.applyImpulse(impulse, contactPoint);

                        // Injection of chaotic 3D spin so every die tumbles across multiple faces
                        body.angularVelocity.set(
                            (Math.random() - 0.5) * 35 * p,
                            (Math.random() - 0.5) * 35 * p,
                            (Math.random() - 0.5) * 35 * p
                        );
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
        // Seat cup firmly on board; dice continue tumbling naturally inside!
        this.cupBody.position.set(0, 0, 0);
        this.cupBody.quaternion.set(0, 0, 0, 1);
        if (this.cupGroup) {
            this.cupGroup.position.set(0, 0, 0);
            this.cupGroup.quaternion.set(0, 0, 0, 1);
        }

        if (window.soundManager) {
            window.soundManager.playCupSlam(0.85);
        }
    }

    /**
     * Wait until all 6 dice have naturally settled to rest.
     * Simulation continues stepping naturally frame-by-frame.
     */
    waitForSettle(maxWaitMs = 5000) {
        if (!this.enabled) return Promise.resolve();
        var self = this;
        var start = performance.now();
        var calmFrames = 0;

        return new Promise((resolve) => {
            var check = () => {
                var now = performance.now();
                self._step();
                self._syncVisuals();

                var allCalm = true;
                for (var i = 0; i < 6; i++) {
                    var body = self.bodies[i];
                    var vSq = body.velocity.lengthSquared();
                    var wSq = body.angularVelocity.lengthSquared();
                    if (vSq > 0.005 || wSq > 0.005) {
                        allCalm = false;
                        break;
                    }
                }

                if (allCalm) {
                    calmFrames++;
                } else {
                    calmFrames = 0;
                }

                // Need 8 consecutive calm frames (~130ms) to ensure true rest
                if (calmFrames >= 8 || now - start > maxWaitMs) {
                    resolve();
                } else {
                    self.rafId = requestAnimationFrame(check);
                }
            };
            check();
        });
    }

    /**
     * Lift the cup cleanly up to reveal the settled dice.
     * Dice stay exactly where physics placed them.
     */
    liftCup(duration = 750, onReveal) {
        var start = performance.now();
        var startY = this.cupBody.position.y;
        var endY = 9.5;
        var revealTriggered = false;

        if (window.soundManager) {
            window.soundManager.playCupLift();
        }

        return new Promise((resolve) => {
            var tick = () => {
                var elapsed = performance.now() - start;
                var progress = Math.min(elapsed / duration, 1);
                var eased = 1 - Math.pow(1 - progress, 3);

                var curY = startY + (endY - startY) * eased;
                this.cupBody.position.set(0, curY, 0);

                // Reveal trigger: when bottom rim clears dice height (>= 2.5)
                if (!revealTriggered && curY >= 2.5) {
                    revealTriggered = true;
                    if (onReveal) onReveal();
                }

                this._step();
                this._syncVisuals();

                if (progress < 1) {
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    if (this.cupGroup) this.cupGroup.visible = false;
                    resolve();
                }
            };
            tick();
        });
    }

    /**
     * Source of truth: Read the settled top face of each die directly from
     * its rigid body quaternion.
     * BoxGeometry materials:
     *   +X=1(Jhandi), -X=2(Burja), +Y=3(Itta), -Y=4(Paan), +Z=5(Chidi), -Z=6(Hukum)
     */
    getSettledResults() {
        if (!this.enabled) return null;
        var up = new THREE.Vector3(0, 1, 0);
        var normals = [
            new THREE.Vector3(1, 0, 0),  // +X -> face 0 -> id 1 (Jhandi)
            new THREE.Vector3(-1, 0, 0), // -X -> face 1 -> id 2 (Burja)
            new THREE.Vector3(0, 1, 0),  // +Y -> face 2 -> id 3 (Itta)
            new THREE.Vector3(0, -1, 0), // -Y -> face 3 -> id 4 (Paan)
            new THREE.Vector3(0, 0, 1),  // +Z -> face 4 -> id 5 (Chidi)
            new THREE.Vector3(0, 0, -1)  // -Z -> face 5 -> id 6 (Hukum)
        ];

        var results = [];
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            var quat = new THREE.Quaternion(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);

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

    stop() {
        this.active = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    _step() {
        var dt = Math.min(this.clock.getDelta(), 0.033);
        this.world.step(1 / 60, dt, 6);
    }

    _syncVisuals() {
        for (var i = 0; i < 6; i++) {
            var body = this.bodies[i];
            var mesh = this.diceMeshes[i].mesh;
            mesh.position.copy(body.position);
            mesh.quaternion.copy(body.quaternion);
        }
        if (this.cupGroup && this.cupBody) {
            this.cupGroup.position.copy(this.cupBody.position);
            this.cupGroup.quaternion.copy(this.cupBody.quaternion);
        }
    }
}

DicePhysics.available = function () {
    return typeof window !== 'undefined' && !!window.CANNON;
};

window.DicePhysics = DicePhysics;
