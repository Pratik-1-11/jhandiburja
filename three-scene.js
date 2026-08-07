/**
 * Three.js Scene Manager for Jhandi Burja 3D Dice
 * Handles 3D rendering, camera, lighting, and render loop
 */

class SceneManager {
    constructor(canvasElement) {
        this.canvas = canvasElement;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.clock = new THREE.Clock();
        this.animationId = null;
        this.isInitialized = false;
        this.tableMesh = null;
        this.tableGroup = null;
        this.wallMeshes = [];
        this.cameraRig = null;
        this.cameraShakeActive = 0;
        this.fps = { frames: 0, lastSample: 0, autoScaled: false };
        this.qualityScale = 1;
    }

    init() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a2e);

        this.setupCamera();
        this.setupRenderer();
        this.setupLighting();
        this.createTable();
        this.setupResizeHandler();

        this.isInitialized = true;
        this.animate();
    }

    setupCamera() {
        this.cameraRig = {
            target: new THREE.Vector3(0, 0, 0),
            offset: new THREE.Vector3(0, 12, 7),
            current: new THREE.Vector3(0, 12, 7),
            fov: 50
        };
        this.camera = new THREE.PerspectiveCamera(this.cameraRig.fov, 1, 0.1, 100);
        this.applyCameraFraming();
    }

    /** Frame the table according to container width (smaller screens pull back + widen FOV) */
    applyCameraFraming() {
        const container = this.canvas.parentElement;
        if (!container || !this.cameraRig) return;
        const width = container.clientWidth;
        if (width < 600) {
            this.cameraRig.offset.set(0, 14, 8);
            this.cameraRig.fov = 55;
        } else if (width < 1024) {
            this.cameraRig.offset.set(0, 13, 7.5);
            this.cameraRig.fov = 52;
        } else {
            this.cameraRig.offset.set(0, 12, 7);
            this.cameraRig.fov = 50;
        }
        this.cameraRig.current.copy(this.cameraRig.offset);
        this.camera.position.copy(this.cameraRig.current);
        this.camera.lookAt(this.cameraRig.target);
        this.camera.updateProjectionMatrix();
        this.cameraShakeActive = 0;
    }

    /** Smoothly chase the rig target (used when the table is animated) */
    updateCameraRig(dt) {
        if (!this.cameraRig) return;
        const lerp = Math.min(1, dt * 6);
        this.cameraRig.current.lerp(this.cameraRig.offset, lerp);

        // Impact shake: decaying jitter around the rig pose (~0.35s tail)
        if (this.cameraShakeActive > 0.001) {
            const amp = this.cameraShakeActive;
            this.camera.position.set(
                this.cameraRig.current.x + (Math.random() - 0.5) * 0.5 * amp,
                this.cameraRig.current.y + (Math.random() - 0.5) * 0.5 * amp,
                this.cameraRig.current.z + (Math.random() - 0.5) * 0.3 * amp
            );
            this.cameraShakeActive *= Math.exp(-9 * dt);
        } else {
            this.cameraShakeActive = 0;
            this.camera.position.copy(this.cameraRig.current);
        }
        this.camera.lookAt(this.cameraRig.target);
    }

    /** Add a decaying camera shake (0..1 intensity) for impact moments */
    addCameraShake(amount) {
        if (!this.cameraRig) return;
        this.cameraShakeActive = Math.max(this.cameraShakeActive, Math.min(1, amount));
    }

    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.1;
    }

    setupLighting() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const mainLight = new THREE.DirectionalLight(0xffffff, 1.1);
        mainLight.position.set(5, 10, 5);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        mainLight.shadow.camera.left = -10;
        mainLight.shadow.camera.right = 10;
        mainLight.shadow.camera.top = 10;
        mainLight.shadow.camera.bottom = -10;
        mainLight.shadow.bias = -0.0001;
        this.scene.add(mainLight);

        const fillLight = new THREE.DirectionalLight(0x8888ff, 0.3);
        fillLight.position.set(-5, 5, -5);
        this.scene.add(fillLight);

        const topLight = new THREE.PointLight(0xffffee, 0.5, 20);
        topLight.position.set(0, 6, 0);
        this.scene.add(topLight);
    }

    createTable() {
        this.tableGroup = new THREE.Group();
        const tableWidth = 13;
        const tableDepth = 10;

        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 360);
        gradient.addColorStop(0, '#f5f0e6');
        gradient.addColorStop(0.5, '#e3d9c8');
        gradient.addColorStop(1, '#cbbfa8');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        ctx.strokeStyle = 'rgba(120, 100, 80, 0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 512; i += 4) {
            ctx.beginPath();
            ctx.moveTo(0, i + Math.sin(i * 0.05) * 2);
            ctx.lineTo(512, i + Math.sin(i * 0.05 + 1) * 2);
            ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(150, 130, 110, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(30, 30, 452, 452);
        ctx.strokeRect(20, 20, 472, 472);

        const tableTexture = new THREE.CanvasTexture(canvas);
        tableTexture.wrapS = THREE.RepeatWrapping;
        tableTexture.wrapT = THREE.RepeatWrapping;
        tableTexture.repeat.set(2, 2);

        const tableGeometry = new THREE.PlaneGeometry(tableWidth, tableDepth);
        const tableMaterial = new THREE.MeshStandardMaterial({
            map: tableTexture,
            roughness: 0.8,
            metalness: 0.1,
            color: 0xe8e0d2
        });

        this.tableMesh = new THREE.Mesh(tableGeometry, tableMaterial);
        this.tableMesh.rotation.x = -Math.PI / 2;
        this.tableMesh.position.y = 0;
        this.tableMesh.receiveShadow = true;
        this.tableGroup.add(this.tableMesh);

        const borderGeometry = new THREE.BoxGeometry(tableWidth + 0.3, 0.15, tableDepth + 0.3);
        const borderMaterial = new THREE.MeshStandardMaterial({
            color: 0xd8cfbe,
            roughness: 0.6,
            metalness: 0.2
        });
        const border = new THREE.Mesh(borderGeometry, borderMaterial);
        border.position.y = -0.075;
        border.receiveShadow = true;
        this.tableGroup.add(border);

        this.createTableEdge(tableWidth, tableDepth);
        this.createPhysicsWalls();
        this.scene.add(this.tableGroup);
    }

    /** Low-LOD walls so dice bounce against the same bounds as the physics world */
    createPhysicsWalls() {
        const material = new THREE.MeshStandardMaterial({
            color: 0xcfc9bf,
            roughness: 0.8,
            transparent: true,
            opacity: 0.25
        });
        const defs = [
            { w: 13.3, d: 0.15, x: 0, z: 5.15 },
            { w: 13.3, d: 0.15, x: 0, z: -5.15 },
            { w: 0.15, d: 10, x: 6.575, z: 0 },
            { w: 0.15, d: 10, x: -6.575, z: 0 }
        ];
        defs.forEach(def => {
            const geo = new THREE.BoxGeometry(def.w, 0.25, def.d);
            const mesh = new THREE.Mesh(geo, material);
            mesh.position.set(def.x, 0.125, def.z);
            mesh.userData.physicsWall = true;
            this.tableGroup.add(mesh);
            this.wallMeshes.push(mesh);
        });
    }

    createTableEdge(width, depth) {
        const edgeHeight = 0.2;
        const edgeThickness = 0.15;
        const edgeMaterial = new THREE.MeshStandardMaterial({
            color: 0xd8cfbe,
            roughness: 0.5,
            metalness: 0.3
        });

        const edges = [
            { w: width + edgeThickness * 2, d: edgeThickness, x: 0, z: depth / 2 + edgeThickness / 2 },
            { w: width + edgeThickness * 2, d: edgeThickness, x: 0, z: -(depth / 2 + edgeThickness / 2) },
            { w: edgeThickness, d: depth, x: width / 2 + edgeThickness / 2, z: 0 },
            { w: edgeThickness, d: depth, x: -(width / 2 + edgeThickness / 2), z: 0 }
        ];

        edges.forEach(({ w, d, x, z }) => {
            const geo = new THREE.BoxGeometry(w, edgeHeight, d);
            const mesh = new THREE.Mesh(geo, edgeMaterial);
            mesh.position.set(x, edgeHeight / 2, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if (this.tableGroup) {
                this.tableGroup.add(mesh);
            } else {
                this.scene.add(mesh);
            }
        });
    }

    setupResizeHandler() {
        const handleResize = () => {
            const container = this.canvas.parentElement;
            if (!container) return;

            const width = container.clientWidth;
            const height = container.clientHeight;

            this.camera.aspect = width / height;
            this.applyCameraFraming();
            this.renderer.setSize(width, height, false);
        };

        window.addEventListener('resize', handleResize);
        handleResize();
    }

    /** Track real render FPS and progressively drop pixel ratio / shadows if it tanks */
    monitorPerformance() {
        const now = performance.now();
        this.fps.frames++;
        const elapsed = now - this.fps.lastSample;
        if (elapsed >= 1000) {
            const fps = (this.fps.frames * 1000) / elapsed;
            this.fps.frames = 0;
            this.fps.lastSample = now;

            if (fps < 26 && !this.fps.autoScaled) {
                this.fps.autoScaled = true;
                this.qualityScale = 0.75;
                if (this.renderer) {
                    this.renderer.setPixelRatio(1);
                    this.renderer.shadowMap.enabled = false;
                }
            }
        }
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());
        if (this.renderer && this.scene && this.camera) {
            const dt = this.clock.getDelta();
            this.updateCameraRig(dt);
            this.monitorPerformance();
            this.renderer.render(this.scene, this.camera);
        }
    }

    dispose() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.renderer) {
            this.renderer.dispose();
        }
    }
}
