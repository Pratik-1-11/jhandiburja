/**
 * Three.js Scene Manager for Jhandi Burja 3D Dice
 * Handles 3D rendering, camera rig, high-visibility lighting, shadows, and render loop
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
        // Rich deep casino blue background with depth
        this.scene.background = new THREE.Color(0x121726);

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
            offset: new THREE.Vector3(0, 12.0, 7.2),
            current: new THREE.Vector3(0, 12.0, 7.2),
            fov: 48
        };
        this.camera = new THREE.PerspectiveCamera(this.cameraRig.fov, 16 / 10, 0.1, 100);
        this.applyCameraFraming();
    }

    /** Frame the table according to container width and aspect ratio */
    applyCameraFraming() {
        const container = this.canvas.parentElement;
        if (!container || !this.cameraRig || !this.camera) return;

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 500;
        const aspect = width / height;

        this.camera.aspect = aspect;

        if (aspect < 1.15) {
            // Mobile portrait: pull back and raise angle for complete visibility
            this.cameraRig.offset.set(0, 15.0, 9.0);
            this.cameraRig.fov = 54;
        } else if (aspect < 1.45) {
            // Tablet / intermediate
            this.cameraRig.offset.set(0, 13.2, 7.8);
            this.cameraRig.fov = 50;
        } else {
            // Desktop landscape
            this.cameraRig.offset.set(0, 11.8, 6.8);
            this.cameraRig.fov = 48;
        }

        this.camera.fov = this.cameraRig.fov;
        this.cameraRig.current.copy(this.cameraRig.offset);
        this.camera.position.copy(this.cameraRig.current);
        this.camera.lookAt(this.cameraRig.target);
        this.camera.updateProjectionMatrix();
        this.cameraShakeActive = 0;
    }

    /** Smoothly chase the rig target with delta-time lerp */
    updateCameraRig(dt) {
        if (!this.cameraRig || !this.camera) return;
        const lerpFactor = Math.min(1, dt * 6);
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
        // High, vibrant exposure for bright, crystal-clear visibility
        this.renderer.toneMappingExposure = 1.45;
    }

    setupLighting() {
        // Bright, clean ambient light so dice faces and cup interior are fully visible
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
        this.scene.add(ambientLight);

        // Warm brilliant directional sunlight for crisp highlights and contact shadows
        const mainLight = new THREE.DirectionalLight(0xfffaee, 1.8);
        mainLight.position.set(6, 14, 6);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 40;
        mainLight.shadow.camera.left = -9;
        mainLight.shadow.camera.right = 9;
        mainLight.shadow.camera.top = 9;
        mainLight.shadow.camera.bottom = -9;
        mainLight.shadow.bias = -0.00015;
        this.scene.add(mainLight);

        // Soft sky-blue fill light to soften dark shadows
        const fillLight = new THREE.DirectionalLight(0xb2ccf2, 0.65);
        fillLight.position.set(-6, 10, -5);
        this.scene.add(fillLight);

        // Brilliant overhead warm point light centered over the dice area
        const topLight = new THREE.PointLight(0xfff2dc, 0.95, 25);
        topLight.position.set(0, 8.5, 0);
        this.scene.add(topLight);
    }

    createTable() {
        this.tableGroup = new THREE.Group();
        const tableWidth = 13.5;
        const tableDepth = 11.0;

        // Rich, vibrant casino emerald felt texture
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Bright emerald green radial gradient
        const gradient = ctx.createRadialGradient(256, 256, 15, 256, 256, 360);
        gradient.addColorStop(0, '#2e9445');
        gradient.addColorStop(0.5, '#217b36');
        gradient.addColorStop(1, '#155724');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        // Micro weave texture
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 512; i += 3) {
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(512, i);
            ctx.stroke();
        }
        for (let j = 0; j < 512; j += 3) {
            ctx.beginPath();
            ctx.moveTo(j, 0);
            ctx.lineTo(j, 512);
            ctx.stroke();
        }

        // Gleaming gold border inlays
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(26, 26, 460, 460);
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(16, 16, 480, 480);

        const tableTexture = new THREE.CanvasTexture(canvas);
        tableTexture.wrapS = THREE.RepeatWrapping;
        tableTexture.wrapT = THREE.RepeatWrapping;
        tableTexture.repeat.set(2, 2);
        tableTexture.encoding = THREE.sRGBEncoding;

        const tableGeometry = new THREE.PlaneGeometry(tableWidth, tableDepth);
        const tableMaterial = new THREE.MeshStandardMaterial({
            map: tableTexture,
            roughness: 0.75,
            metalness: 0.04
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
        const edgeHeight = 0.28;
        const edgeThickness = 0.25;
        const edgeMaterial = new THREE.MeshStandardMaterial({
            color: 0x4a2512,
            roughness: 0.4,
            metalness: 0.15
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
            mesh.position.set(x, edgeHeight / 2 - 0.05, z);
            mesh.castShadow = true;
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

            this.applyCameraFraming();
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
