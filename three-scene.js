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
        const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
        this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
        this.camera.position.set(0, 12, 7);
        this.camera.lookAt(0, 0, 0);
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
        const tableWidth = 13;
        const tableDepth = 10;

        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 360);
        gradient.addColorStop(0, '#3d2b1f');
        gradient.addColorStop(0.5, '#2c1a12');
        gradient.addColorStop(1, '#1a0f08');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        ctx.strokeStyle = 'rgba(139, 90, 43, 0.3)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 512; i += 4) {
            ctx.beginPath();
            ctx.moveTo(0, i + Math.sin(i * 0.05) * 2);
            ctx.lineTo(512, i + Math.sin(i * 0.05 + 1) * 2);
            ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(160, 110, 60, 0.15)';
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
            color: 0x5c3a21
        });

        this.tableMesh = new THREE.Mesh(tableGeometry, tableMaterial);
        this.tableMesh.rotation.x = -Math.PI / 2;
        this.tableMesh.position.y = 0;
        this.tableMesh.receiveShadow = true;
        this.scene.add(this.tableMesh);

        const borderGeometry = new THREE.BoxGeometry(tableWidth + 0.3, 0.15, tableDepth + 0.3);
        const borderMaterial = new THREE.MeshStandardMaterial({
            color: 0x2c1a12,
            roughness: 0.6,
            metalness: 0.2
        });
        const border = new THREE.Mesh(borderGeometry, borderMaterial);
        border.position.y = -0.075;
        border.receiveShadow = true;
        this.scene.add(border);

        this.createTableEdge(tableWidth, tableDepth);
    }

    createTableEdge(width, depth) {
        const edgeHeight = 0.2;
        const edgeThickness = 0.15;
        const edgeMaterial = new THREE.MeshStandardMaterial({
            color: 0x3d2b1f,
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
            this.scene.add(mesh);
        });
    }

    setupResizeHandler() {
        const handleResize = () => {
            const container = this.canvas.parentElement;
            if (!container) return;

            const width = container.clientWidth;
            const height = container.clientHeight;

            this.camera.aspect = width / height;

            if (width < 600) {
                this.camera.position.set(0, 14, 8);
                this.camera.fov = 55;
            } else if (width < 1024) {
                this.camera.position.set(0, 13, 7.5);
                this.camera.fov = 52;
            } else {
                this.camera.position.set(0, 12, 7);
                this.camera.fov = 50;
            }

            this.camera.lookAt(0, 0, 0);
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
        };

        window.addEventListener('resize', handleResize);
        handleResize();
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());
        if (this.renderer && this.scene && this.camera) {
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
