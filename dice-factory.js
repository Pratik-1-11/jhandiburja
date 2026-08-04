/**
 * 3D Dice Factory for Jhandi Burja
 * Pure Three.js mesh factory — vibrant textures, no physics engine
 */

class DiceFactory {
    constructor(scene) {
        this.scene = scene;
        this.diceMeshes = [];
        this.symbolTextures = [];

        // Symbol colors for vibrant dice faces
        this.symbolColors = [
            { bg: '#FF1744', border: '#D50000', icon: '#FFFFFF', label: 'Jhandi' },   // 1 - Bright red
            { bg: '#FF9100', border: '#FF6D00', icon: '#FFFFFF', label: 'Burja' },    // 2 - Bright orange
            { bg: '#2979FF', border: '#2962FF', icon: '#FFFFFF', label: 'Itta' },     // 3 - Bright blue
            { bg: '#FF1744', border: '#C62828', icon: '#FFFFFF', label: 'Paan' },     // 4 - Red heart
            { bg: '#D500F9', border: '#AA00FF', icon: '#FFFFFF', label: 'Chidi' },    // 5 - Bright purple
            { bg: '#00E676', border: '#00C853', icon: '#FFFFFF', label: 'Hukum' }     // 6 - Bright green
        ];
    }

    loadTextures() {
        return new Promise((resolve) => {
            let count = 0;

            for (let i = 1; i <= 6; i++) {
                const img = new Image();
                img.onload = () => {
                    this.symbolTextures[i - 1] = this.createVibrantTexture(img, i - 1);
                    count++;
                    if (count === 6) resolve();
                };
                img.onerror = () => {
                    this.symbolTextures[i - 1] = this.createFallbackTexture(i - 1);
                    count++;
                    if (count === 6) resolve();
                };
                img.src = 'jhandi' + i + '.jpg';
            }
        });
    }

    createVibrantTexture(img, index) {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const colors = this.symbolColors[index];

        // Solid bright background
        ctx.fillStyle = colors.bg;
        ctx.fillRect(0, 0, size, size);

        // Outer border
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 20;
        ctx.strokeRect(10, 10, size - 20, size - 20);

        // Draw the symbol image large and centered
        const padding = 60;
        const available = size - padding * 2;
        const aspect = img.width / img.height;
        let drawW, drawH;
        if (aspect > 1) {
            drawW = available;
            drawH = available / aspect;
        } else {
            drawH = available;
            drawW = available * aspect;
        }
        const drawX = (size - drawW) / 2;
        const drawY = (size - drawH) / 2;

        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        // Symbol number label at bottom
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 52px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 8;
        ctx.fillText(colors.label, size / 2, size - 28);
        ctx.shadowBlur = 0;

        const texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.needsUpdate = true;
        return texture;
    }

    createFallbackTexture(index) {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const colors = this.symbolColors[index];

        // Colored background
        ctx.fillStyle = colors.bg;
        ctx.fillRect(0, 0, size, size);

        // Border
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 20;
        ctx.strokeRect(10, 10, size - 20, size - 20);

        // Large number
        ctx.fillStyle = colors.icon;
        ctx.font = 'bold 200px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((index + 1).toString(), size / 2, size / 2 - 20);

        // Label
        ctx.font = 'bold 48px Arial';
        ctx.fillText(colors.label, size / 2, size - 60);

        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }

    lightenColor(hex, percent) {
        const num = parseInt(hex.replace('#', ''), 16);
        const r = Math.min(255, (num >> 16) + percent);
        const g = Math.min(255, ((num >> 8) & 0x00FF) + percent);
        const b = Math.min(255, (num & 0x0000FF) + percent);
        return '#' + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
    }

    createRoundedBoxGeometry(width, height, depth, segments, radius) {
        const geometry = new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
        const position = geometry.attributes.position;
        const v = new THREE.Vector3();

        for (let i = 0; i < position.count; i++) {
            v.fromBufferAttribute(position, i);

            const absX = Math.abs(v.x);
            const absY = Math.abs(v.y);
            const absZ = Math.abs(v.z);

            if (absX > width / 2 - radius && absY > height / 2 - radius && absZ > depth / 2 - radius) {
                const signX = Math.sign(v.x);
                const signY = Math.sign(v.y);
                const signZ = Math.sign(v.z);

                const cornerX = signX * (width / 2 - radius);
                const cornerY = signY * (height / 2 - radius);
                const cornerZ = signZ * (depth / 2 - radius);

                const dx = v.x - cornerX;
                const dy = v.y - cornerY;
                const dz = v.z - cornerZ;

                const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (len > 0) {
                    v.x = cornerX + (dx / len) * radius;
                    v.y = cornerY + (dy / len) * radius;
                    v.z = cornerZ + (dz / len) * radius;
                }
            }
        }

        geometry.computeVertexNormals();
        return geometry;
    }

    createDiceMaterials() {
        // Physical face index → symbol texture index
        // Face 0 (shown by result=1) → Jhandi (0)
        // Face 1 (shown by result=2) → Burja (1)
        // Face 2 (shown by result=3) → Itta (2)
        // Face 3 (shown by result=4) → Paan (3)
        // Face 4 (shown by result=5) → Chidi (4)
        // Face 5 (shown by result=6) → Hukum (5)
        const faceOrder = [0, 1, 2, 3, 4, 5];
        return faceOrder.map(function(symbolIndex) {
            return new THREE.MeshStandardMaterial({
                map: this.symbolTextures[symbolIndex],
                roughness: 0.3,
                metalness: 0.0,
                side: THREE.FrontSide
            });
        }.bind(this));
    }

    createDie(index) {
        var diceSize = 1.5;
        var geometry = this.createRoundedBoxGeometry(diceSize, diceSize, diceSize, 4, 0.1);
        var materials = this.createDiceMaterials();

        var mesh = new THREE.Mesh(geometry, materials);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        var spacing = diceSize * 1.3;
        var positions = [
            { x: -spacing, z: -spacing * 0.3 },
            { x: 0,        z: -spacing * 0.3 },
            { x: spacing,  z: -spacing * 0.3 },
            { x: -spacing, z: spacing * 0.5 },
            { x: 0,        z: spacing * 0.5 },
            { x: spacing,  z: spacing * 0.5 }
        ];

        var startY = diceSize / 2 + 0.1;
        mesh.position.set(positions[index].x, startY, positions[index].z);
        mesh.visible = false;

        this.scene.add(mesh);
        this.diceMeshes.push({ mesh: mesh, index: index });

        return mesh;
    }

    createAllDice() {
        for (var i = 0; i < 6; i++) {
            this.createDie(i);
        }
    }
}
