/**
 * 3D Dice Cup / Bucket (Khorka) for Jhandi Burja
 * Real hollow wooden bucket: covers dice, physically agitates them during shaking,
 * and lifts smoothly to reveal the settled dice on the board.
 */

class DiceCup {
    constructor(scene) {
        this.scene = scene;
        this.cupMesh = null;
        this.topCapMesh = null;
        this.cupGroup = null;
        this.boardGroup = null;
        this.covering = false;

        // Cup geometric specs
        this.outerBottomRadius = 3.0;
        this.innerBottomRadius = 2.65;
        this.outerTopRadius = 2.4;
        this.innerTopRadius = 2.05;
        this.height = 4.8;
    }

    build() {
        this.cupGroup = new THREE.Group();

        const segments = 36;
        const points = [];

        // Outer wall profile from y=0 up to y=height
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const r = this.outerBottomRadius + (this.outerTopRadius - this.outerBottomRadius) * t;
            points.push(new THREE.Vector2(r, t * this.height));
        }

        // Top closed rim curve
        points.push(new THREE.Vector2(this.outerTopRadius - 0.08, this.height + 0.08));
        points.push(new THREE.Vector2(this.innerTopRadius + 0.08, this.height + 0.08));
        points.push(new THREE.Vector2(this.innerTopRadius, this.height));

        // Inner hollow wall profile going back down to y=0
        for (let i = segments; i >= 0; i--) {
            const t = i / segments;
            const r = this.innerBottomRadius + (this.innerTopRadius - this.innerBottomRadius) * t;
            points.push(new THREE.Vector2(r, t * this.height));
        }

        // Bottom rim edge (connecting inner wall to outer wall at y=0)
        points.push(new THREE.Vector2(this.outerBottomRadius, 0));

        const cupGeometry = new THREE.LatheGeometry(points, 48);
        cupGeometry.computeVertexNormals();

        // Authentic rich hardwood material
        const cupMaterial = new THREE.MeshStandardMaterial({
            color: 0x542911,      // Deep warm walnut / teak
            roughness: 0.38,
            metalness: 0.05,
            side: THREE.DoubleSide
        });

        this.cupMesh = new THREE.Mesh(cupGeometry, cupMaterial);
        this.cupMesh.castShadow = true;
        this.cupMesh.receiveShadow = true;

        // Top closed cap (permanently seals the top of the inverted bucket)
        const capGeometry = new THREE.CircleGeometry(this.outerTopRadius, 48);
        const capMaterial = new THREE.MeshStandardMaterial({
            color: 0x46220E,
            roughness: 0.45,
            metalness: 0.04,
            side: THREE.DoubleSide
        });
        const capMesh = new THREE.Mesh(capGeometry, capMaterial);
        capMesh.rotation.x = -Math.PI / 2;
        capMesh.position.y = this.height + 0.04;
        capMesh.castShadow = true;
        capMesh.receiveShadow = true;
        this.cupMesh.add(capMesh);
        this.topCapMesh = capMesh;

        // Brass accent rings for handcrafted traditional aesthetic
        const brassMaterial = new THREE.MeshStandardMaterial({
            color: 0xD4AF37,
            roughness: 0.28,
            metalness: 0.75
        });

        // Bottom rim brass band
        const bottomRimGeo = new THREE.TorusGeometry(this.outerBottomRadius + 0.02, 0.07, 12, 48);
        const bottomRim = new THREE.Mesh(bottomRimGeo, brassMaterial);
        bottomRim.rotation.x = Math.PI / 2;
        bottomRim.position.y = 0.12;
        this.cupMesh.add(bottomRim);

        // Top rim brass band
        const topRimGeo = new THREE.TorusGeometry(this.outerTopRadius + 0.02, 0.06, 12, 48);
        const topRim = new THREE.Mesh(topRimGeo, brassMaterial);
        topRim.rotation.x = Math.PI / 2;
        topRim.position.y = this.height - 0.05;
        this.cupMesh.add(topRim);

        // Center brass decorative band
        const midRimGeo = new THREE.TorusGeometry((this.outerBottomRadius + this.outerTopRadius) * 0.5 + 0.02, 0.05, 12, 48);
        const midRim = new THREE.Mesh(midRimGeo, brassMaterial);
        midRim.rotation.x = Math.PI / 2;
        midRim.position.y = this.height * 0.5;
        this.cupMesh.add(midRim);

        this.cupGroup.add(this.cupMesh);

        // Square wooden gaming board (Plywood / Sal wood)
        this.boardGroup = new THREE.Group();
        const boardSize = 10.0;
        const boardThickness = 0.12;

        const boardMaterial = new THREE.MeshStandardMaterial({
            color: 0xC19A5B, // Rich golden-brown fine wood
            roughness: 0.7,
            metalness: 0.04
        });
        const boardMesh = new THREE.Mesh(
            new THREE.BoxGeometry(boardSize, boardThickness, boardSize),
            boardMaterial
        );
        // Top of board is flush with y = 0
        boardMesh.position.y = -boardThickness / 2;
        boardMesh.receiveShadow = true;
        this.boardGroup.add(boardMesh);

        // Darker raised wooden border around board
        const borderMaterial = new THREE.MeshStandardMaterial({
            color: 0x5C381E,
            roughness: 0.5,
            metalness: 0.1
        });
        const borderMesh = new THREE.Mesh(
            new THREE.BoxGeometry(boardSize + 0.28, 0.18, boardSize + 0.28),
            borderMaterial
        );
        borderMesh.position.y = -0.06;
        borderMesh.receiveShadow = true;
        this.boardGroup.add(borderMesh);

        this.scene.add(this.boardGroup);

        // Position cup sitting on board at y=0, covering dice
        this.cupGroup.position.set(0, 0, 0);
        this.scene.add(this.cupGroup);
    }

    /** Cup sits down covering the dice */
    coverDice() {
        this.covering = true;
        this.cupGroup.visible = true;
        this.cupGroup.position.set(0, 0, 0);
        this.cupGroup.quaternion.set(0, 0, 0, 1);
        this.cupMesh.visible = true;
        if (this.topCapMesh) this.topCapMesh.visible = true;
    }

    /** Drive the cup transform directly from physics body */
    applyPhysicsPose(body) {
        if (!body) return;
        this.cupGroup.position.copy(body.position);
        this.cupGroup.quaternion.copy(body.quaternion);
    }

    /** Lift cup up to reveal dice */
    liftCup(duration = 750, onReveal, onComplete) {
        const startY = this.cupGroup.position.y;
        const endY = 9.5;
        const startTime = performance.now();
        let revealTriggered = false;

        if (window.soundManager) {
            window.soundManager.playCupLift();
        }

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Smooth ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);

            this.cupGroup.position.y = startY + (endY - startY) * eased;

            // When bottom rim has cleared dice height (~2.5), trigger reveal
            if (!revealTriggered && this.cupGroup.position.y >= 2.5) {
                revealTriggered = true;
                if (onReveal) onReveal();
            }

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.cupGroup.visible = false;
                this.cupGroup.position.y = 0;
                if (onComplete) onComplete();
            }
        };
        requestAnimationFrame(animate);
    }

    /** Scripted shake fallback (when physics is inactive) */
    shake(duration = 1000, intensity = 1.0, onComplete) {
        const startTime = performance.now();
        const startY = 0;
        let lastClack = 0;

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const envelope = Math.sin(progress * Math.PI);

            const yJitter = Math.abs(Math.sin(elapsed * 0.028)) * 0.45 * envelope * intensity;
            const xJitter = Math.cos(elapsed * 0.035) * 0.35 * envelope * intensity;
            const zJitter = Math.sin(elapsed * 0.032) * 0.3 * envelope * intensity;
            const rotZ = Math.sin(elapsed * 0.04) * 0.06 * envelope * intensity;
            const rotX = Math.cos(elapsed * 0.038) * 0.05 * envelope * intensity;

            this.cupGroup.position.set(xJitter, startY + yJitter, zJitter);
            this.cupGroup.rotation.set(rotX, 0, rotZ);

            if (elapsed - lastClack > 110 && window.soundManager) {
                lastClack = elapsed;
                window.soundManager.playDieCupImpact(0.5 * envelope);
            }

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.cupGroup.position.set(0, startY, 0);
                this.cupGroup.rotation.set(0, 0, 0);
                if (window.soundManager) {
                    window.soundManager.playCupSlam(0.8);
                }
                if (onComplete) onComplete();
            }
        };
        requestAnimationFrame(animate);
    }

    hide() {
        this.cupGroup.visible = false;
    }
}
