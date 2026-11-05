/**
 * Three.js Scene Manager for Jhandi Burja 3D Dice
 * Handles 3D rendering, camera rig with dynamic perspective/top-view modes,
 * high-visibility lighting, shadows, and render loop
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
        // Deep, warm dark studio background — neutral, not distracting
        this.scene.background = new THREE.Color(0x1A1210);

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
            offset: new THREE.Vector3(0, 11.8, 6.8),
            current: new THREE.Vector3(0, 11.8, 6.8),
            fov: 48,
            mode: 'perspective' // 'perspective' | 'top'
        };
        this.camera = new THREE.PerspectiveCamera(this.cameraRig.fov, 16 / 10, 0.1, 100);
        this.applyCameraFraming(true);
    }

    /**
     * Frame the camera according to container width, aspect ratio, and view mode
     * @param {boolean} instant - whether to immediately set current to offset without lerp
     */
    applyCameraFraming(instant = false) {
        const container = this.canvas.parentElement;
        if (!container || !this.cameraRig || !this.camera) return;

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 500;
        const aspect = width / height;

        this.camera.aspect = aspect;

        const isTop = this.cameraRig.mode === 'top';

        if (isTop) {
            // Birds-eye top-down inspection angle straight onto settled dice
            if (aspect < 1.15) {
                this.cameraRig.offset.set(0, 15.5, 0.5);
                this.cameraRig.fov = 52;
            } else if (aspect < 1.45) {
                this.cameraRig.offset.set(0, 14.0, 0.5);
                this.cameraRig.fov = 48;
            } else {
                this.cameraRig.offset.set(0, 12.8, 0.5);
                this.cameraRig.fov = 45;
            }
        } else {
            // Dynamic 3D perspective angle
            if (aspect < 1.15) {
                this.cameraRig.offset.set(0, 15.0, 9.0);
                this.cameraRig.fov = 54;
            } else if (aspect < 1.45) {
                this.cameraRig.offset.set(0, 13.2, 7.8);
                this.cameraRig.fov = 50;
            } else {
                this.cameraRig.offset.set(0, 11.8, 6.8);
                this.cameraRig.fov = 48;
            }
        }

        this.camera.fov = this.cameraRig.fov;
        this.camera.updateProjectionMatrix();

        if (instant) {
            this.cameraRig.current.copy(this.cameraRig.offset);
            this.camera.position.copy(this.cameraRig.current);
            this.camera.lookAt(this.cameraRig.target);
            this.cameraShakeActive = 0;
        }
    }

    /**
     * Switch between 'perspective' and 'top' camera modes with smooth transition
     */
    setCameraMode(mode) {
        if (!this.cameraRig) return;
        if (mode !== 'perspective' && mode !== 'top') mode = 'perspective';
        if (this.cameraRig.mode === mode) return;

        this.cameraRig.mode = mode;
        this.applyCameraFraming(false);
    }

    getCameraMode() {
        return this.cameraRig ? this.cameraRig.mode : 'perspective';
    }

    toggleCameraMode() {
        const next = this.getCameraMode() === 'top' ? 'perspective' : 'top';
        this.setCameraMode(next);
        return next;
    }

    /** Smoothly chase the rig target with cinematic delta-time lerp */
    updateCameraRig(dt) {
        if (!this.cameraRig || !this.camera) return;
        // Smooth swoop interpolation (ease towards target offset)
        const lerpFactor = Math.min(1, dt * 3.8);
        this.cameraRig.current.lerp(this.cameraRig.offset, lerpFactor);

        // Decaying impact shake
        if (this.cameraShakeActive > 0.001) {
            const amp = this.cameraShakeActive;
            this.camera.position.set(
                this.cameraRig.current.x + (Math.random() - 0.5) * 0.45 * amp,
                this.cameraRig.current.y + (Math.random() - 0.5) * 0.35 * amp,
                this.cameraRig.current.z + (Math.random() - 0.5) * 0.3 * amp
            );
            this.cameraShakeActive *= Math.exp(-9.5 * dt);
        } else {
            this.cameraShakeActive = 0;
            this.camera.position.copy(this.cameraRig.current);
        }
        this.camera.lookAt(this.cameraRig.target);
    }

    addCameraShake(amount) {
        if (!this.cameraRig) return;
        this.cameraShakeActive = Math.max(this.cameraShakeActive, Math.min(1, amount));
    }

    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        const width = this.canvas.clientWidth || 800;
        const height = this.canvas.clientHeight || 500;
        this.renderer.setSize(width, height, false);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        // Calibrated exposure — fabric & wood look natural, gold shines without blowing out
        this.renderer.toneMappingExposure = 1.10;
    }

    setupLighting() {
        // Soft, warm studio ambient — no harsh underlit faces
        const ambientLight = new THREE.AmbientLight(0xfff5E8, 0.55);
        this.scene.add(ambientLight);

        // Primary warm studio key light — angled to cast realistic cup shadows onto board
        const mainLight = new THREE.DirectionalLight(0xFFF4E0, 1.45);
        mainLight.position.set(5, 13, 7);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width  = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near   = 0.5;
        mainLight.shadow.camera.far    = 42;
        mainLight.shadow.camera.left   = -9;
        mainLight.shadow.camera.right  =  9;
        mainLight.shadow.camera.top    =  9;
        mainLight.shadow.camera.bottom = -9;
        mainLight.shadow.bias = -0.0003;
        mainLight.shadow.radius = 2.5;         // soften shadow edges
        this.scene.add(mainLight);

        // Cool sky fill — counters the warm key, lifts shadow detail on crimson fabric
        const fillLight = new THREE.DirectionalLight(0xC8D8F8, 0.38);
        fillLight.position.set(-6, 9, -5);
        this.scene.add(fillLight);

        // Warm overhead bowl light centered on dice area — brings out gold ring reflections
        const topLight = new THREE.PointLight(0xFFE5B0, 0.75, 22);
        topLight.position.set(0, 7.5, 0);
        this.scene.add(topLight);

        // Subtle rear rim light to separate the dark cup from the dark background
        const rimLight = new THREE.DirectionalLight(0xFFDDCC, 0.28);
        rimLight.position.set(0, 5, -9);
        this.scene.add(rimLight);
    }

    createTable() {
        this.tableGroup = new THREE.Group();
        const tableWidth = 13.5;
        const tableDepth = 11.0;

        // Deep emerald green felt — same fine weave as the board center
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Radial vignette: brighter center where dice land, darker edges
        const gradient = ctx.createRadialGradient(256, 256, 20, 256, 256, 310);
        gradient.addColorStop(0.0, '#0A6B44');
        gradient.addColorStop(0.5, '#075B3B');
        gradient.addColorStop(1.0, '#063D27');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        // Fine felt weave — horizontal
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
        // Fine felt weave — vertical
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

        // Gold border inlay lines on felt
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.40)';
        ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, 468, 468);
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.18)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(14, 14, 484, 484);

        const tableTexture = new THREE.CanvasTexture(canvas);
        tableTexture.wrapS = THREE.RepeatWrapping;
        tableTexture.wrapT = THREE.RepeatWrapping;
        tableTexture.repeat.set(2, 2);
        tableTexture.encoding = THREE.sRGBEncoding;

        const tableGeometry = new THREE.PlaneGeometry(tableWidth, tableDepth);
        const tableMaterial = new THREE.MeshStandardMaterial({
            map: tableTexture,
            roughness: 0.88,       // felt — very diffuse, velvet-like
            metalness: 0.0
        });

        this.tableMesh = new THREE.Mesh(tableGeometry, tableMaterial);
        this.tableMesh.rotation.x = -Math.PI / 2;
        this.tableMesh.position.y = -0.01;
        this.tableMesh.receiveShadow = true;
        this.tableGroup.add(this.tableMesh);

        this.createTableEdge(tableWidth, tableDepth);
        this.createPhysicsWalls();
        this.scene.add(this.tableGroup);
    }

    createPhysicsWalls() {
        const material = new THREE.MeshStandardMaterial({
            color: 0x5a321a,
            roughness: 0.5,
            metalness: 0.1,
            transparent: true,
            opacity: 0.25
        });
        const defs = [
            { w: 13.5, d: 0.18, x: 0, z: 5.2 },
            { w: 13.5, d: 0.18, x: 0, z: -5.2 },
            { w: 0.18, d: 10.6, x: 6.6, z: 0 },
            { w: 0.18, d: 10.6, x: -6.6, z: 0 }
        ];
        defs.forEach(def => {
            const geo = new THREE.BoxGeometry(def.w, 0.35, def.d);
            const mesh = new THREE.Mesh(geo, material);
            mesh.position.set(def.x, 0.175, def.z);
            mesh.userData.physicsWall = true;
            this.tableGroup.add(mesh);
            this.wallMeshes.push(mesh);
        });
    }

    createTableEdge(width, depth) {
        const edgeHeight    = 0.30;
        const edgeThickness = 0.28;

        // Warm polished walnut — slightly glossy varnished finish
        const edgeMaterial = new THREE.MeshStandardMaterial({
            color: 0x9B5429,       // walnut/teak
            roughness: 0.28,       // varnished
            metalness: 0.08
        });

        const edges = [
            { w: width + edgeThickness * 2, d: edgeThickness, x: 0,                       z:  depth / 2 + edgeThickness / 2 },
            { w: width + edgeThickness * 2, d: edgeThickness, x: 0,                       z: -(depth / 2 + edgeThickness / 2) },
            { w: edgeThickness,             d: depth,          x:  width / 2 + edgeThickness / 2, z: 0 },
            { w: edgeThickness,             d: depth,          x: -(width / 2 + edgeThickness / 2), z: 0 }
        ];

        edges.forEach(({ w, d, x, z }) => {
            const geo  = new THREE.BoxGeometry(w, edgeHeight, d);
            const mesh = new THREE.Mesh(geo, edgeMaterial);
            mesh.position.set(x, edgeHeight / 2 - 0.06, z);
            mesh.castShadow    = true;
            mesh.receiveShadow = true;
            this.tableGroup.add(mesh);
        });
    }

    setupResizeHandler() {
        const handleResize = () => {
            const container = this.canvas.parentElement;
            if (!container || !this.camera || !this.renderer) return;

            const width = container.clientWidth || 800;
            const height = container.clientHeight || 500;

            this.applyCameraFraming(false);
            this.renderer.setSize(width, height, false);
        };

        window.addEventListener('resize', handleResize);
        handleResize();
    }

    monitorPerformance() {
        const now = performance.now();
        this.fps.frames++;
        const elapsed = now - this.fps.lastSample;
        if (elapsed >= 1000) {
            const fps = (this.fps.frames * 1000) / elapsed;
            this.fps.frames = 0;
            this.fps.lastSample = now;

            if (fps < 24 && !this.fps.autoScaled) {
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
            const dt = Math.min(this.clock.getDelta(), 0.05);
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
