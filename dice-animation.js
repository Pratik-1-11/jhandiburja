/**
 * DiceAnimationEngine — Coordinates cup shake, physical tumble, settle, and reveal
 */

class DiceAnimationEngine {
    constructor() {
        this.animating = false;
        this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.physics = null;
    }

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
     * @param {Array} fallbackResults - [1-6, ...]
     * @param {DiceCup} cup - the cup object
     * @param {Function} onReveal - callback when dice become visible to camera
     */
    async animateFullRoll(meshes, faceOrder, fallbackResults, cup, onReveal) {
        if (this.animating) return fallbackResults;
        this.animating = true;

        const reduced = this.prefersReducedMotion;

        // Physical path: genuine rigid body physics simulation
        if (this.physics && this.physics.enabled) {
            try {
                // Phase 1: Cup covers the dice on the board
                cup.coverDice();
                this.physics.cupBody.position.set(0, 0, 0);
                this.physics.cupBody.quaternion.set(0, 0, 0, 1);
                await this.sleep(150);

                // Phase 2: Agitate cup — dice tumble chaotically inside with off-center torques
                await this.physics.shake(reduced ? 600 : 1200);

                // Phase 3: Shaking ends — dice continue moving inside until truly settled
                await this.physics.waitForSettle();

                // Phase 4: Read settled face results directly from physics body quaternions
                var settled = this.physics.getSettledResults();
                var results = (settled && settled.length === 6) ? settled : fallbackResults;

                // Phase 5: Smooth reveal lift — cup rises, revealing settled dice
                await this.physics.liftCup(reduced ? 350 : 750, onReveal);

                this.animating = false;
                return results;
            } catch (err) {
                console.warn('Physics simulation error, falling back to scripted roll:', err);
                if (this.physics) this.physics.stop();
            }
        }

        // Fallback scripted path (only used if Cannon fails to load)
        const diceSize = 1.25;
        const radius = 0.95;
        const endY = diceSize / 2;

        cup.coverDice();
        await this.sleep(150);

        // Shake cup with dice concealed inside
        const shakeDuration = reduced ? 500 : 1100;
        await new Promise(resolve => {
            cup.shake(shakeDuration, 1.2, resolve);
        });

        // Orient dice while concealed under cup with randomized yaw
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i];
            const angle = (i / 6) * Math.PI * 2 + 0.3;
            mesh.position.set(Math.cos(angle) * radius, endY, Math.sin(angle) * radius);
            const baseRot = this.getDeterministicRotation(fallbackResults[i]);
            mesh.quaternion.setFromEuler(baseRot);
            mesh.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
        }

        await this.sleep(80);

        // Lift cup smoothly
        await new Promise(resolve => {
            cup.liftCup(reduced ? 350 : 750, onReveal, resolve);
        });

        this.animating = false;
        return fallbackResults;
    }

    getDeterministicRotation(result) {
        // BoxGeometry materials: 0=+X(Jhandi), 1=-X(Burja), 2=+Y(Itta), 3=-Y(Paan), 4=+Z(Chidi), 5=-Z(Hukum)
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
