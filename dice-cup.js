/**
 * 3D Dice Cup / Bucket (Khorka) for Jhandi Burja
 * Premium deep-crimson woven-fabric dice cup with polished gold rings.
 * Physically hollow; covers dice during shaking and lifts smoothly on reveal.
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

    /**
     * Procedural deep-crimson woven fabric texture for the cup body.
     * Uses a fine canvas-woven micro-pattern over a rich burgundy base.
     */
    createWoodTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Deep crimson / burgundy base gradient — subtle cylinder shading
        const grad = ctx.createLinearGradient(0, 0, 512, 0);
        grad.addColorStop(0.0,  '#6B0F28');   // deep shadow edge
        grad.addColorStop(0.22, '#8B1538');   // main crimson
        grad.addColorStop(0.5,  '#A01E43');   // warm highlight band
        grad.addColorStop(0.78, '#8B1538');
        grad.addColorStop(1.0,  '#6B0F28');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        // Fine vertical warp threads (woven fabric)
        for (let x = 0; x < 512; x += 2) {
            const phase = Math.sin(x * 0.18) * 2;
            ctx.strokeStyle = (x % 4 === 0)
                ? 'rgba(30, 0, 10, 0.18)'
                : 'rgba(200, 100, 120, 0.09)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, 0 + phase);
            ctx.lineTo(x, 512 + phase);
            ctx.stroke();
        }

        // Fine horizontal weft threads
        for (let y = 0; y < 512; y += 2) {
            const phase = Math.sin(y * 0.21) * 1.5;
            ctx.strokeStyle = (y % 4 === 0)
                ? 'rgba(20, 0, 8, 0.14)'
                : 'rgba(180, 80, 100, 0.07)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, y + phase);
            ctx.lineTo(512, y + phase);
            ctx.stroke();
        }

        // Subtle interlocking weave dots at crossings for depth
        for (let x = 0; x < 512; x += 4) {
            for (let y = 0; y < 512; y += 4) {
                if ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0) {
                    ctx.fillStyle = 'rgba(255, 180, 190, 0.05)';
                    ctx.fillRect(x, y, 2, 2);
                } else {
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(4, 2);
        texture.encoding = THREE.sRGBEncoding;
        return texture;
    }

    /**
     * Deep-crimson fabric texture for the top cap disc.
     * Concentric subtle radial ripple to suggest stitching at the lid.
     */
    createCapWoodTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        // Crimson radial base
        const grad = ctx.createRadialGradient(128, 128, 5, 128, 128, 128);
        grad.addColorStop(0.0, '#A01E43');
        grad.addColorStop(0.5, '#8B1538');
        grad.addColorStop(1.0, '#6B0F28');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);

        // Concentric stitching rings
        for (let r = 8; r < 128; r += 6) {
            ctx.strokeStyle = `rgba(20, 0, 8, ${0.07 + (r % 12 === 0 ? 0.06 : 0)})`;
            ctx.lineWidth = r % 12 === 0 ? 1.4 : 0.7;
            ctx.beginPath();
            ctx.arc(128, 128, r + Math.sin(r * 0.5) * 1.0, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Weft cross-hatch on cap
        for (let x = 0; x < 256; x += 4) {
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 256);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        return texture;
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

        // Deep crimson woven-fabric material — slightly rough, non-metallic
        const cupTexture = this.createWoodTexture();
        const cupMaterial = new THREE.MeshStandardMaterial({
            map: cupTexture,
            color: 0xffffff,       // texture carries the hue
            roughness: 0.82,       // fabric is rough, diffuse
            metalness: 0.0,        // zero metalness — it's fabric
            side: THREE.DoubleSide
        });

        this.cupMesh = new THREE.Mesh(cupGeometry, cupMaterial);
        this.cupMesh.castShadow = true;
        this.cupMesh.receiveShadow = true;

        // Top closed cap with natural concentric wood grain
        const capGeometry = new THREE.CircleGeometry(this.outerTopRadius, 48);
        const capTexture = this.createCapWoodTexture();
        // Deep-crimson fabric cap material, matching main body
        const capMaterial = new THREE.MeshStandardMaterial({
            map: capTexture,
            color: 0xffffff,
            roughness: 0.80,
            metalness: 0.0,
            side: THREE.DoubleSide
        });
        const capMesh = new THREE.Mesh(capGeometry, capMaterial);
        capMesh.rotation.x = -Math.PI / 2;
        capMesh.position.y = this.height + 0.04;
        capMesh.castShadow = true;
        capMesh.receiveShadow = true;
        this.cupMesh.add(capMesh);
        this.topCapMesh = capMesh;

        // Polished antique gold rings (D4AF37 = classic gold coin color)
        const goldMaterial = new THREE.MeshStandardMaterial({
            color: 0xD4AF37,       // Classic polished gold
            roughness: 0.22,       // Polished but not mirror
            metalness: 0.90        // Very metallic
        });

        // Bottom rim gold band
        const bottomRimGeo = new THREE.TorusGeometry(this.outerBottomRadius + 0.02, 0.10, 16, 64);
        const bottomRim = new THREE.Mesh(bottomRimGeo, goldMaterial);
        bottomRim.rotation.x = Math.PI / 2;
        bottomRim.position.y = 0.14;
        bottomRim.castShadow = true;
        this.cupMesh.add(bottomRim);

        // Top rim gold band
        const topRimGeo = new THREE.TorusGeometry(this.outerTopRadius + 0.02, 0.09, 16, 64);
        const topRim = new THREE.Mesh(topRimGeo, goldMaterial);
        topRim.rotation.x = Math.PI / 2;
        topRim.position.y = this.height - 0.06;
        topRim.castShadow = true;
        this.cupMesh.add(topRim);

        // Center decorative gold band
        const midRimGeo = new THREE.TorusGeometry((this.outerBottomRadius + this.outerTopRadius) * 0.5 + 0.02, 0.07, 16, 64);
        const midRim = new THREE.Mesh(midRimGeo, goldMaterial);
        midRim.rotation.x = Math.PI / 2;
        midRim.position.y = this.height * 0.5;
        midRim.castShadow = true;
        this.cupMesh.add(midRim);

        this.cupGroup.add(this.cupMesh);

        // ── PREMIUM BOARD ──────────────────────────────────────────────
        this.boardGroup = new THREE.Group();
        const boardSize     = 10.0;
        const boardThick    = 0.14;
        const innerSize     = 7.0;    // ivory inner playing surface
        const feltSize      = 9.0;    // emerald felt outer zone

        // 1. Warm polished walnut frame base
        const walnutMaterial = new THREE.MeshStandardMaterial({
            color: 0x9B5429,       // warm teak/walnut
            roughness: 0.30,       // varnished — slightly glossy
            metalness: 0.06
        });
        const boardMesh = new THREE.Mesh(
            new THREE.BoxGeometry(boardSize, boardThick, boardSize),
            walnutMaterial
        );
        boardMesh.position.y = -boardThick / 2;
        boardMesh.receiveShadow = true;
        this.boardGroup.add(boardMesh);

        // 2. Emerald green felt outer playing zone (sits on top of walnut)
        const feltTexture = this._makeFeltTexture(0x075B3B, '#063D27', '#084D30');
        const feltMaterial = new THREE.MeshStandardMaterial({
            map: feltTexture,
            color: 0xffffff,
            roughness: 0.88,       // felt — very diffuse, velvet-like
            metalness: 0.0
        });
        const feltMesh = new THREE.Mesh(
            new THREE.BoxGeometry(feltSize, boardThick * 0.6, feltSize),
            feltMaterial
        );
        feltMesh.position.y = boardThick * 0.1;
        feltMesh.receiveShadow = true;
        this.boardGroup.add(feltMesh);

        // 3. Warm ivory inner playing surface (center panel)
        const ivoryTexture = this._makeIvoryTexture();
        const ivoryMaterial = new THREE.MeshStandardMaterial({
            map: ivoryTexture,
            color: 0xffffff,
            roughness: 0.60,       // matte parchment-like
            metalness: 0.0
        });
        const ivoryMesh = new THREE.Mesh(
            new THREE.BoxGeometry(innerSize, boardThick * 0.5, innerSize),
            ivoryMaterial
        );
        ivoryMesh.position.y = boardThick * 0.18;
        ivoryMesh.receiveShadow = true;
        this.boardGroup.add(ivoryMesh);

        // 4. Thin gold decorative border between ivory and felt
        const goldBorderMat = new THREE.MeshStandardMaterial({
            color: 0xD4AF37,
            roughness: 0.25,
            metalness: 0.85
        });
        const goldBorderSize = innerSize + 0.22;
        const goldBorderMesh = new THREE.Mesh(
            new THREE.BoxGeometry(goldBorderSize, boardThick * 0.4, goldBorderSize),
            goldBorderMat
        );
        goldBorderMesh.position.y = boardThick * 0.14;
        goldBorderMesh.receiveShadow = true;
        this.boardGroup.add(goldBorderMesh);

        // 5. Polished walnut raised outer frame rail
        const railMat = new THREE.MeshStandardMaterial({
            color: 0x7A3B1E,       // darker walnut for rail contrast
            roughness: 0.25,
            metalness: 0.08
        });
        const railW  = boardSize + 0.3;
        const railD  = 0.28;
        const railH  = 0.22;
        const railY  = railH / 2 - 0.04;
        const railDefs = [
            { w: railW, d: railD, x: 0,          z:  boardSize / 2 + railD / 2 },
            { w: railW, d: railD, x: 0,          z: -boardSize / 2 - railD / 2 },
            { w: railD, d: boardSize, x:  boardSize / 2 + railD / 2, z: 0 },
            { w: railD, d: boardSize, x: -boardSize / 2 - railD / 2, z: 0 }
        ];
        railDefs.forEach(r => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(r.w, railH, r.d), railMat);
            rail.position.set(r.x, railY, r.z);
            rail.castShadow = true;
            rail.receiveShadow = true;
            this.boardGroup.add(rail);
        });

        this.scene.add(this.boardGroup);

        // Position cup sitting on board at y=0, covering dice
        this.cupGroup.position.set(0, 0, 0);
        this.scene.add(this.cupGroup);
    }

    // ── Private texture helpers ─────────────────────────────────────────

    /**
     * Procedural emerald felt texture.
     * @param {number} baseHex  - base fill color
     * @param {string} darkHex  - shadow tone
     * @param {string} midHex   - mid-tone
     */
    _makeFeltTexture(baseHex, darkHex, midHex) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Radial vignette on felt
        const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 310);
        grad.addColorStop(0.0, '#0A6B44');
        grad.addColorStop(0.55, '#075B3B');
        grad.addColorStop(1.0,  darkHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        // Micro-fiber horizontal weave
        for (let y = 0; y < 512; y += 2) {
            ctx.strokeStyle = y % 4 === 0
                ? 'rgba(0, 30, 10, 0.12)'
                : 'rgba(255, 255, 255, 0.04)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(512, y);
            ctx.stroke();
        }
        // Micro-fiber vertical weave
        for (let x = 0; x < 512; x += 2) {
            ctx.strokeStyle = x % 4 === 0
                ? 'rgba(0, 30, 10, 0.08)'
                : 'rgba(255, 255, 255, 0.03)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 512);
            ctx.stroke();
        }

        // Gold inner border line hint
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
        ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, 468, 468);

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    /**
     * Warm ivory / cream parchment texture for the inner playing surface.
     */
    _makeIvoryTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        // Warm cream base with subtle vignette
        const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 160);
        grad.addColorStop(0.0, '#F9EDD3');
        grad.addColorStop(0.6, '#F3E2BF');
        grad.addColorStop(1.0, '#E8D3A8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);

        // Fine paper/parchment grain
        for (let i = 0; i < 1200; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const a = Math.random() * 0.06;
            ctx.fillStyle = Math.random() > 0.5
                ? `rgba(180, 140, 80, ${a})`
                : `rgba(255, 255, 240, ${a})`;
            ctx.fillRect(x, y, 1 + Math.random(), 1);
        }

        // Subtle gold border
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.50)';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, 240, 240);

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    /** Cup sits down covering the dice */    coverDice() {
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
