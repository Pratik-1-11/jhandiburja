/**
 * 3D Dice Cup / Bucket for Jhandi Burja
 * Covers dice, shakes, then lifts to reveal — like the real game
 */

class DiceCup {
    constructor(scene) {
        this.scene = scene;
        this.cupMesh = null;
        this.shadowMesh = null;
        this.cupGroup = null;
        this.covering = false;
    }

    build() {
        this.cupGroup = new THREE.Group();

        // Truncated cone (bowl/cup shape) — wider at bottom, narrower at top
        // Built as lathe from profile curve
        const points = [];
        const segments = 32;
        const bottomRadius = 5.0;
        const topRadius = 3.2;
        const height = 4.2;

        // Cup wall (outside)
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const r = bottomRadius + (topRadius - bottomRadius) * t;
            points.push(new THREE.Vector2(r, t * height));
        }

        // Cup lip at top
        points.push(new THREE.Vector2(topRadius + 0.15, height));
        points.push(new THREE.Vector2(topRadius + 0.15, height + 0.2));
        points.push(new THREE.Vector2(topRadius - 0.1, height + 0.2));

        // Inside wall (going back down) for hollow look
        const innerTopRadius = topRadius - 0.25;
        const innerBottomRadius = bottomRadius - 0.3;
        points.push(new THREE.Vector2(innerTopRadius, height));

        for (let i = segments; i >= 0; i--) {
            const t = i / segments;
            const r = innerBottomRadius + (innerTopRadius - innerBottomRadius) * t;
            points.push(new THREE.Vector2(r, t * height + 0.25));
        }

        const cupGeometry = new THREE.LatheGeometry(points, 48);
        const cupMaterial = new THREE.MeshStandardMaterial({
            color: 0x8B4513,      // Dark brown / wooden bowl
            roughness: 0.35,
            metalness: 0.1,
            side: THREE.DoubleSide,
            transparent: false
        });

        this.cupMesh = new THREE.Mesh(cupGeometry, cupMaterial);
        this.cupMesh.castShadow = true;
        this.cupMesh.receiveShadow = true;

        // Bottom cap — seals the cup bottom so dice can't be seen from below
        const bottomCapGeometry = new THREE.CircleGeometry(bottomRadius - 0.05, 48);
        const bottomCapMesh = new THREE.Mesh(bottomCapGeometry, cupMaterial);
        bottomCapMesh.rotation.x = Math.PI / 2;
        bottomCapMesh.position.y = 0.1;
        this.cupMesh.add(bottomCapMesh);

        // Top cap — seals the cup so dice are completely hidden from camera view
        const capGeometry = new THREE.CircleGeometry(topRadius - 0.05, 48);
        const capMaterial = new THREE.MeshStandardMaterial({
            color: 0x8B4513,
            roughness: 0.35,
            metalness: 0.1,
            side: THREE.DoubleSide
        });
        const capMesh = new THREE.Mesh(capGeometry, capMaterial);
        capMesh.rotation.x = -Math.PI / 2;
        capMesh.position.y = height + 0.15;
        this.cupMesh.add(capMesh);

        // Decorative rim ring
        const rimGeometry = new THREE.TorusGeometry(topRadius + 0.07, 0.12, 12, 48);
        const rimMaterial = new THREE.MeshStandardMaterial({
            color: 0xD4A76A,
            roughness: 0.25,
            metalness: 0.4
        });
        const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial);
        rimMesh.position.y = height + 0.1;
        rimMesh.rotation.x = Math.PI / 2;
        this.cupMesh.add(rimMesh);

        // Shadow disc on ground
        const shadowGeometry = new THREE.CircleGeometry(5.5, 48);
        const shadowMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.35,
            depthWrite: false
        });
        this.shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
        this.shadowMesh.rotation.x = -Math.PI / 2;
        this.shadowMesh.position.y = 0.02;

        this.cupGroup.add(this.cupMesh);
        this.cupGroup.add(this.shadowMesh);

        // Position cup centered over dice area (y=0 means cup sits on ground, centered over dice)
        this.cupGroup.position.set(0, 0, 0);

        this.scene.add(this.cupGroup);
    }

    /** Cup sits down covering the dice */
    coverDice() {
        this.covering = true;
        this.cupGroup.position.set(0, 0, 0);
        this.cupMesh.visible = true;
        this.shadowMesh.visible = true;
    }

    /** Lift cup up (with optional callback) */
    liftCup(duration = 800, onComplete) {
        const startY = 0;
        const endY = 8;
        const startTime = performance.now();

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);

            this.cupGroup.position.y = startY + (endY - startY) * eased;
            this.shadowMesh.material.opacity = 0.35 * (1 - eased);

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.cupMesh.visible = false;
                this.shadowMesh.visible = false;
                this.cupGroup.position.y = 0;
                if (onComplete) onComplete();
            }
        };
        animate();
    }

    /** Shake animation (called repeatedly while dice are tumbling hidden) */
    shake(duration, intensity, onComplete) {
        const startTime = performance.now();
        const startY = 0;
        const shakeOffset = 0.15;
        const vibrateX = 0.2;

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Shake intensity ramps up then down
            const envelope = Math.sin(progress * Math.PI);

            const yJitter = Math.sin(elapsed * 0.03) * shakeOffset * envelope * intensity;
            const xJitter = Math.cos(elapsed * 0.025) * vibrateX * envelope * intensity;
            const rotJitter = Math.sin(elapsed * 0.04) * 0.03 * envelope * intensity;

            this.cupGroup.position.y = startY + yJitter;
            this.cupGroup.position.x = xJitter;
            this.cupMesh.rotation.z = rotJitter;

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                // Reset
                this.cupGroup.position.y = startY;
                this.cupGroup.position.x = 0;
                this.cupMesh.rotation.z = 0;
                if (onComplete) onComplete();
            }
        };
        animate();
    }

    hide() {
        this.cupMesh.visible = false;
        this.shadowMesh.visible = false;
    }
}
