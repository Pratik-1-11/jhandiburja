/**
 * 3D Dice Factory for Jhandi Burja
 * High-visibility, vibrant textures with sRGB color encoding and polished casino materials
 */

class DiceFactory {
    constructor(scene) {
        this.scene = scene;
        this.diceMeshes = [];
        this.symbolTextures = [];

        // Symbol colors for vibrant dice faces
        this.symbolColors = [
            { bg: '#E52222', border: '#B71C1C', icon: '#FFFFFF', label: 'Jhandi' },   // 1 - Bright red flag
            { bg: '#FF8800', border: '#E65100', icon: '#FFFFFF', label: 'Burja' },    // 2 - Vivid orange flower/crown
            { bg: '#1A73E8', border: '#0D47A1', icon: '#FFFFFF', label: 'Itta' },     // 3 - Royal blue diamond/brick
            { bg: '#D01739', border: '#880E4F', icon: '#FFFFFF', label: 'Paan' },     // 4 - Ruby red heart
            { bg: '#9C27B0', border: '#4A148C', icon: '#FFFFFF', label: 'Chidi' },    // 5 - Electric purple club
            { bg: '#1B9E3E', border: '#0A5C22', icon: '#FFFFFF', label: 'Hukum' }     // 6 - Vivid emerald spade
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

        // Base background with rich color
        ctx.fillStyle = colors.bg;
        ctx.fillRect(0, 0, size, size);

        // Bold outer contrast border
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 18;
        ctx.strokeRect(9, 9, size - 18, size - 18);

        // Inset rounded white backdrop card to make the symbol pop with high contrast
        const pad = 42;
        const cardSize = size - pad * 2;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(pad, pad, cardSize, cardSize - 32, 28);
        } else {
            ctx.rect(pad, pad, cardSize, cardSize - 32);
        }
        ctx.fill();

        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 6;
        ctx.stroke();

        // Draw symbol image centered inside the white card
        const imgPadding = 24;
        const availW = cardSize - imgPadding * 2;
        const availH = cardSize - 32 - imgPadding * 2;
        const aspect = img.width / img.height;
        let drawW, drawH;
        if (aspect > 1) {
            drawW = availW;
            drawH = availW / aspect;
        } else {
            drawH = availH;
            drawW = availH * aspect;
        }
        const drawX = pad + (cardSize - drawW) / 2;
        const drawY = pad + (cardSize - 32 - drawH) / 2;

        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        // Bold white label with dark drop shadow at bottom
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 48px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        ctx.fillText(colors.label.toUpperCase(), size / 2, size - 16);
        ctx.shadowBlur = 0;

        const texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        // CRITICAL: Set sRGBEncoding so colors are vibrant and not darkened by gamma correction
        texture.encoding = THREE.sRGBEncoding;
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

        ctx.fillStyle = colors.bg;
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 16;
        ctx.strokeRect(12, 12, size - 24, size - 24);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 180px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((index + 1).toString(), size / 2, size / 2 - 25);

        ctx.font = '900 52px Arial';
        ctx.fillText(colors.label.toUpperCase(), size / 2, size - 55);

        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.needsUpdate = true;
        return texture;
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
        // Face 0 (+X) → Jhandi (0)
        // Face 1 (-X) → Burja (1)
        // Face 2 (+Y) → Itta (2)
        // Face 3 (-Y) → Paan (3)
        // Face 4 (+Z) → Chidi (4)
        // Face 5 (-Z) → Hukum (5)
        const faceOrder = [0, 1, 2, 3, 4, 5];
        return faceOrder.map(function(symbolIndex) {
            return new THREE.MeshStandardMaterial({
                map: this.symbolTextures[symbolIndex],
                color: 0xffffff,
                roughness: 0.18,
                metalness: 0.02,
                side: THREE.FrontSide
            });
        }.bind(this));
    }

    createDie(index) {
        var diceSize = 1.25;
        var geometry = this.createRoundedBoxGeometry(diceSize, diceSize, diceSize, 4, 0.08);
        var materials = this.createDiceMaterials();

        var mesh = new THREE.Mesh(geometry, materials);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        var angle = (index / 6) * Math.PI * 2 + 0.3;
        var radius = 0.95;
        var startX = Math.cos(angle) * radius;
        var startZ = Math.sin(angle) * radius;
        var startY = diceSize / 2;

        mesh.position.set(startX, startY, startZ);
        mesh.visible = true;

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
