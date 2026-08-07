/**
 * Enhanced Dice Animation Engine
 * Coordinates cup shake → dice tumble → cup lift → dice settle reveal
 */

class DiceAnimationEngine {
    constructor() {
        this.animating = false;
        this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.physics = null;
    }

    /** Optional cannon-es physics engine to use for the roll */
    attachPhysics(physics) {
        this.physics = physics;
    }

    isAnimating() {
        return this.animating;
    }

    /**
     * Full roll animation with cup coordination
     * @param {Array} meshes - [THREE.Mesh, ...] for 6 dice
     * @param {Array} faceOrder - mapping array
     * @param {Array} results - [1-6, ...]
     * @param {DiceCup} cup - the cup object
     * @param {Function} onReveal - callback when dice are visible
     */
    async animateFullRoll(meshes, faceOrder, results, cup, onReveal) {
        if (this.animating) return;
        this.animating = true;

        const reduced = this.prefersReducedMotion;

        // Physical path: use real cannon-es tumble when available
        if (this.physics && this.physics.enabled) {
            try {
                // Cycle 1: hide dice, cover with cup
                for (let i = 0; i < meshes.length; i++) meshes[i].visible = false;
                this.physics.reset();
                cup.coverDice();
                await this.sleep(150);

                // Cycle 2: shake — cup rattles the dice inside
                await this.physics.shake(reduced ? 600 : 1200);

                // Cycle 3: reveal + spill — cup lifts away, dice tumble onto the felt
                for (let i = 0; i < meshes.length; i++) meshes[i].visible = true;
                if (onReveal) onReveal();
                await this.physics.spill();

                // Cycle 4: wait until dice settle. The faces the dice
                // ACTUALLY landed on are the results — read them back from
                // physics instead of forcing the pre-drawn ones, so what the
                // user sees always matches the payout.
                await this.physics.waitForSettle();
                var settled = this.physics.getSettledResults();
                if (settled) results = settled;
                await this.physics.snapToResults(results);

                this.animating = false;
                return results;
            } catch (err) {
                // Physics failed mid-roll: fall back to the scripted animation
                if (this.physics) this.physics.stop();
            }
        }

        const diceSize = 1.5;
        const spacing = diceSize * 1.3;
        const endY = diceSize / 2 + 0.1;

        const positions = [
            { x: -spacing, z: -spacing * 0.3 },
            { x: 0,        z: -spacing * 0.3 },
            { x: spacing,  z: -spacing * 0.3 },
            { x: -spacing, z: spacing * 0.5 },
            { x: 0,        z: spacing * 0.5 },
            { x: spacing,  z: spacing * 0.5 }
        ];

        // Phase 1: Hide all dice completely while cup is down
        for (let i = 0; i < meshes.length; i++) {
            meshes[i].visible = false;
        }

        // Phase 2: Cup covers the area
        cup.coverDice();
        await this.sleep(150);

        // Phase 3: Shake the cup (dice completely invisible)
        const shakeDuration = reduced ? 600 : 1200;
        await new Promise(resolve => {
            cup.shake(shakeDuration, 1.5, resolve);
        });

        // Phase 4: Set dice to final positions and rotation while still hidden
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i];
            const targetRotation = this.getDeterministicRotation(results[i]);
            mesh.position.set(positions[i].x, endY, positions[i].z);
            mesh.quaternion.setFromEuler(targetRotation);
        }

        await this.sleep(100);

        // Phase 5: Lift cup to reveal dice already in place
        if (onReveal) onReveal();

        await new Promise(resolve => {
            cup.liftCup(reduced ? 200 : 600, resolve);
        });

        // Phase 6: Show dice only AFTER cup has lifted
        for (let i = 0; i < meshes.length; i++) {
            meshes[i].visible = true;
        }

        // Phase 7: Brief settle bounce for polish
        if (!reduced) {
            await this.animateSettleBounce(meshes, results);
        }

        this.animating = false;
    }

    /**
     * While dice are hidden under cup, tumble them randomly for visual effect
     * (they're invisible so this just randomizes their rotation briefly)
     */
    startHiddenTumble(meshes, duration) {
        const startTime = performance.now();
        const tumble = () => {
            const elapsed = performance.now() - startTime;
            if (elapsed >= duration) return;

            for (let i = 0; i < meshes.length; i++) {
                const mesh = meshes[i];
                // Quick random rotation increments while hidden
                mesh.rotation.x += 0.15 * (i + 1);
                mesh.rotation.y += 0.12 * (i + 0.5);
                mesh.rotation.z += 0.1 * (i + 0.3);
            }
            requestAnimationFrame(tumble);
        };
        requestAnimationFrame(tumble);
    }

    /**
     * Short bounce/settle after cup lifts — dice "land" with a subtle bounce
     */
    async animateSettleBounce(meshes, results) {
        const diceSize = 1.5;
        const endY = diceSize / 2 + 0.1;
        const bounceHeight = 0.3;
        const duration = 400;
        const startTime = performance.now();

        return new Promise(resolve => {
            const animate = () => {
                const elapsed = performance.now() - startTime;
                const progress = Math.min(elapsed / duration, 1);

                for (let i = 0; i < meshes.length; i++) {
                    const mesh = meshes[i];
                    // Staggered bounce per die
                    const delay = i * 0.05;
                    const t = Math.max(0, (progress - delay) / (1 - delay));

                    if (t < 0.5) {
                        // Bounce up
                        const bounceT = t / 0.5;
                        mesh.position.y = endY + bounceHeight * Math.sin(bounceT * Math.PI);
                    } else {
                        // Settle back down
                        const settleT = (t - 0.5) / 0.5;
                        const eased = 1 - Math.pow(1 - settleT, 3);
                        mesh.position.y = endY + bounceHeight * (1 - eased) * 0.3;
                    }
                }

                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    for (let i = 0; i < meshes.length; i++) {
                        meshes[i].position.y = endY;
                    }
                    resolve();
                }
            };
            requestAnimationFrame(animate);
        });
    }

    /**
     * Animate dice falling from height and settling to final position
     */
    async animateDiceFall(meshes, results, faceOrder) {
        const reduced = this.prefersReducedMotion;
        const diceSize = 1.5;
        const spacing = diceSize * 1.3;
        const startY = diceSize * 4 + 2;
        const endY = diceSize / 2 + 0.1;

        const positions = [
            { x: -spacing, z: -spacing * 0.3 },
            { x: 0,        z: -spacing * 0.3 },
            { x: spacing,  z: -spacing * 0.3 },
            { x: -spacing, z: spacing * 0.5 },
            { x: 0,        z: spacing * 0.5 },
            { x: spacing,  z: spacing * 0.5 }
        ];

        const duration = reduced ? 400 : 800;
        const startTime = performance.now();

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);

            for (let i = 0; i < meshes.length; i++) {
                const mesh = meshes[i];
                const targetRotation = this.getDeterministicRotation(results[i]);
                const targetQuat = new THREE.Quaternion().setFromEuler(targetRotation);

                // Stagger each die slightly
                const delay = i * 0.08;
                const dieProgress = Math.max(0, (progress - delay) / (1 - delay));

                if (reduced) {
                    mesh.quaternion.slerp(targetQuat, dieProgress);
                    mesh.position.y = endY;
                } else {
                    // Two-phase: fast tumble (0-55%), easeOutQuint settle (55-100%)
                    let t = dieProgress;
                    let positionProgress;

                    if (t < 0.55) {
                        // Fast tumbling phase
                        const tumbleT = t / 0.55;
                        const tumbleQuat = new THREE.Quaternion();

                        // Random intermediate rotation
                        const angle1 = Math.PI * (1 + tumbleT * 3) * (i + 1);
                        const angle2 = Math.PI * (0.5 + tumbleT * 2) * (i + 0.5);
                        const angle3 = Math.PI * (2 + tumbleT * 4) * (i + 0.3);

                        tumbleQuat.setFromEuler(new THREE.Euler(angle1, angle2, angle3));
                        mesh.quaternion.slerp(tumbleQuat, 0.3);

                        // Fall with sine arc
                        positionProgress = Math.sin(tumbleT * Math.PI);
                        mesh.position.y = startY - (startY - endY) * positionProgress;
                    } else {
                        // Settle phase with easeOutQuint
                        const settleT = (t - 0.55) / 0.45;
                        const eased = 1 - Math.pow(1 - settleT, 5);

                        mesh.quaternion.slerp(targetQuat, eased);

                        // Final position approach
                        positionProgress = 1;
                        mesh.position.y = endY;
                    }

                    // Horizontal drift during tumble
                    if (t < 0.55) {
                        const drift = Math.sin(t * Math.PI * 3 + i) * 0.15 * (1 - t / 0.55);
                        mesh.position.x = positions[i].x + drift;
                        mesh.position.z = positions[i].z + drift * 0.5;
                    } else {
                        mesh.position.x = positions[i].x;
                        mesh.position.z = positions[i].z;
                    }
                }
            }

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                // Ensure final state is exact
                for (let i = 0; i < meshes.length; i++) {
                    const mesh = meshes[i];
                    const targetRotation = this.getDeterministicRotation(results[i]);
                    mesh.quaternion.setFromEuler(targetRotation);
                    mesh.position.set(positions[i].x, endY, positions[i].z);
                }
            }
        };

        requestAnimationFrame(animate);
        await this.sleep(duration + 50);
    }

    /**
     * Simple animation without cup (fallback / no-cup mode)
     */
    async animateSimpleRoll(meshes, results, faceOrder) {
        if (this.animating) return;
        this.animating = true;

        const reduced = this.prefersReducedMotion;
        const diceSize = 1.5;
        const spacing = diceSize * 1.3;
        const startY = diceSize / 2 + 0.1;
        const dropHeight = diceSize * 4 + 2;

        const positions = [
            { x: -spacing, z: -spacing * 0.3 },
            { x: 0,        z: -spacing * 0.3 },
            { x: spacing,  z: -spacing * 0.3 },
            { x: -spacing, z: spacing * 0.5 },
            { x: 0,        z: spacing * 0.5 },
            { x: spacing,  z: spacing * 0.5 }
        ];

        // Set initial positions above camera
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i];
            mesh.position.set(positions[i].x, dropHeight, positions[i].z);

            if (!reduced) {
                mesh.quaternion.setFromEuler(new THREE.Euler(
                    Math.random() * Math.PI * 2,
                    Math.random() * Math.PI * 2,
                    Math.random() * Math.PI * 2
                ));
            }
        }

        if (reduced) {
            for (let i = 0; i < meshes.length; i++) {
                const targetRotation = this.getDeterministicRotation(results[i]);
                meshes[i].quaternion.setFromEuler(targetRotation);
                meshes[i].position.y = startY;
            }
            this.animating = false;
            return;
        }

        const duration = 1000;
        const startTime = performance.now();

        await new Promise(resolve => {
            const animate = () => {
                const elapsed = performance.now() - startTime;
                const progress = Math.min(elapsed / duration, 1);

                for (let i = 0; i < meshes.length; i++) {
                    const mesh = meshes[i];
                    const targetRotation = this.getDeterministicRotation(results[i]);
                    const targetQuat = new THREE.Quaternion().setFromEuler(targetRotation);
                    const delay = i * 0.08;
                    const dieProgress = Math.max(0, (progress - delay) / (1 - delay));

                    let t = dieProgress;
                    if (t < 0.55) {
                        const tumbleT = t / 0.55;
                        const angle1 = Math.PI * (1 + tumbleT * 3) * (i + 1);
                        const angle2 = Math.PI * (0.5 + tumbleT * 2) * (i + 0.5);
                        const angle3 = Math.PI * (2 + tumbleT * 4) * (i + 0.3);
                        const tumbleQuat = new THREE.Quaternion().setFromEuler(
                            new THREE.Euler(angle1, angle2, angle3)
                        );
                        mesh.quaternion.slerp(tumbleQuat, 0.3);
                        const posProgress = Math.sin(tumbleT * Math.PI);
                        mesh.position.y = dropHeight - (dropHeight - startY) * posProgress;
                    } else {
                        const settleT = (t - 0.55) / 0.45;
                        const eased = 1 - Math.pow(1 - settleT, 5);
                        mesh.quaternion.slerp(targetQuat, eased);
                        mesh.position.y = startY;
                    }

                    if (t < 0.55) {
                        const drift = Math.sin(t * Math.PI * 3 + i) * 0.15 * (1 - t / 0.55);
                        mesh.position.x = positions[i].x + drift;
                    } else {
                        mesh.position.x = positions[i].x;
                    }
                }

                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    for (let i = 0; i < meshes.length; i++) {
                        const mesh = meshes[i];
                        const targetRotation = this.getDeterministicRotation(results[i]);
                        mesh.quaternion.setFromEuler(targetRotation);
                        mesh.position.set(positions[i].x, startY, positions[i].z);
                    }
                    resolve();
                }
            };
            requestAnimationFrame(animate);
        });

        this.animating = false;
    }

    getDeterministicRotation(result) {
        // Three.js BoxGeometry materials: 0=+X, 1=-X, 2=+Y, 3=-Y, 4=+Z, 5=-Z
        // Jhandi(1)=+X, Burja(2)=-X, Itta(3)=+Y, Paan(4)=-Y, Chidi(5)=+Z, Hukum(6)=-Z
        switch (result) {
            case 1: return new THREE.Euler(0, 0, Math.PI / 2);       // +X face (Jhandi) → top
            case 2: return new THREE.Euler(0, 0, -Math.PI / 2);      // -X face (Burja) → top
            case 3: return new THREE.Euler(0, 0, 0);                  // +Y face (Itta) already top
            case 4: return new THREE.Euler(0, 0, Math.PI);           // -Y face (Paan) → top
            case 5: return new THREE.Euler(-Math.PI / 2, 0, 0);      // +Z face (Chidi) → top
            case 6: return new THREE.Euler(Math.PI / 2, 0, 0);       // -Z face (Hukum) → top
            default: return new THREE.Euler(0, 0, 0);
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
