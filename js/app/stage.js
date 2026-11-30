/* ================= SLIDE CHARACTER SPLIT, 3D STUDIO RING STAGE & DOUBLE CURSOR ================= */
(function () {
    let scene, camera, renderer, modelPivot, bgMaterial;
    let sparkParticles, centerDiamond, innerFireMesh;
    const sparkData = [];
    const sparkCount = 240;
    let currentScroll = 0;
    let mouseX = 0, mouseY = 0, targetMouseX = 0, targetMouseY = 0;
    let cursorX = window.innerWidth / 2, cursorY = window.innerHeight / 2;
    let outerCursorX = cursorX, outerCursorY = cursorY;
    const sizes = { width: window.innerWidth, height: window.innerHeight };

    const shaderUniforms = {
        uTime: { value: 0 },
        uResolution: { value: { x: window.innerWidth, y: window.innerHeight } },
        uMouse: { value: { x: 0, y: 0 } },
        uScroll: { value: 0 }
    };

    function splitTitlesIntoChars() {
        document.querySelectorAll('.slide-title').forEach((title) => {
            const parts = title.innerHTML.split(/(<br\s*\/?>)/i);
            let html = '';
            let delay = 0;
            parts.forEach((part) => {
                if (part.toLowerCase().startsWith('<br')) {
                    html += part;
                } else {
                    for (let i = 0; i < part.length; i++) {
                        if (part[i] === ' ') {
                            html += ' ';
                        } else {
                            html += `<span class="char" style="transition-delay:${(delay * 0.024).toFixed(3)}s">${part[i]}</span>`;
                            delay++;
                        }
                    }
                }
            });
            title.innerHTML = html;
        });
    }

    function getRunwayMetrics() {
        const runway = document.getElementById('showcase-runway');
        if (!runway) {
            const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            return { runwayHeight: max, maxRunwayScroll: max };
        }
        const runwayHeight = runway.offsetHeight;
        const maxRunwayScroll = Math.max(1, runwayHeight - window.innerHeight);
        return { runwayHeight, maxRunwayScroll };
    }

    function updateGridDots(scroll) {
        document.querySelectorAll('.grid-dot').forEach((dot, i) => {
            const startY = ((i * 17) % 80) + 10;
            let speed = 75 + ((i * 45) % 140);
            if (i % 2 === 0) speed = -speed;
            const y = (((startY + scroll * speed) % 100) + 100) % 100;
            dot.style.top = `${y}%`;
        });
    }

    function updateSlides(scroll, pastRunway) {
        const stageEl = document.getElementById('showcase-stage');
        const controlsEl = document.getElementById('showcase-controls');
        const gridLines = document.querySelector('.grid-lines');
        const isShowcase = !window.AppState || window.AppState.route === 'showcase';

        if (!isShowcase) return;

        if (stageEl) stageEl.classList.toggle('scrolled-past', pastRunway);
        if (controlsEl) controlsEl.classList.toggle('scrolled-past', pastRunway);
        if (gridLines) gridLines.classList.toggle('scrolled-past', pastRunway);

        for (let i = 1; i <= 4; i++) {
            const fill = document.getElementById(`dash-fill-${i}`);
            if (fill) {
                const start = (i - 1) * 0.25;
                const end = i * 0.25;
                const p = Math.max(0, Math.min(1, (scroll - start) / (end - start)));
                fill.style.height = `${p * 100}%`;
            }
        }

        let activeIdx = 0;
        if (scroll >= 0.72) activeIdx = 3;
        else if (scroll >= 0.48) activeIdx = 2;
        else if (scroll >= 0.22) activeIdx = 1;

        if (window.AppState) window.AppState.showcaseSlide = activeIdx;

        ['slide-1', 'slide-2', 'slide-3', 'slide-4'].forEach((id, idx) => {
            const el = document.getElementById(id);
            if (el) el.classList.toggle('active', !pastRunway && idx === activeIdx);
        });

        document.querySelectorAll('[data-slide-btn]').forEach((btn) => {
            btn.classList.toggle('active', !pastRunway && Number(btn.dataset.slideBtn) === activeIdx);
        });
    }

    /**
     * Synthesizes a smooth warm-champagne jewelry light-tent studio environment map
     * so 18K gold bands glow with silky specular gradients and diamond facets sparkle cleanly.
     */
    function createJewelryStudioEnvironment() {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        pmremGenerator.compileEquirectangularShader();

        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color('#f7f2ea');

        const topPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 14),
            new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
        );
        topPanel.position.set(0, 7, 0);
        topPanel.rotation.x = Math.PI / 2;
        envScene.add(topPanel);

        const leftPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(10, 8),
            new THREE.MeshBasicMaterial({ color: '#ffe9c6', side: THREE.DoubleSide })
        );
        leftPanel.position.set(-7, 2, 2);
        leftPanel.rotation.y = Math.PI / 2.2;
        envScene.add(leftPanel);

        const rightPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(10, 8),
            new THREE.MeshBasicMaterial({ color: '#fffbf4', side: THREE.DoubleSide })
        );
        rightPanel.position.set(7, 3, -1);
        rightPanel.rotation.y = -Math.PI / 2.2;
        envScene.add(rightPanel);

        // Warm bronze contrast strips for authentic high-jewelry metallic highlights
        const darkStrip1 = new THREE.Mesh(
            new THREE.PlaneGeometry(12, 2.2),
            new THREE.MeshBasicMaterial({ color: '#3a291b', side: THREE.DoubleSide })
        );
        darkStrip1.position.set(0, 0.5, -7);
        envScene.add(darkStrip1);

        const darkStrip2 = new THREE.Mesh(
            new THREE.PlaneGeometry(12, 1.8),
            new THREE.MeshBasicMaterial({ color: '#4c3725', side: THREE.DoubleSide })
        );
        darkStrip2.position.set(0, -4, 4);
        darkStrip2.rotation.x = -Math.PI / 3;
        envScene.add(darkStrip2);

        const accentGeo = new THREE.SphereGeometry(0.95, 16, 16);
        const accentMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
        [
            [4, 5, 4],
            [-4, 5, 3],
            [0, 6, -4],
            [5, 1, 5]
        ].forEach(([x, y, z]) => {
            const bulb = new THREE.Mesh(accentGeo, accentMat);
            bulb.position.set(x, y, z);
            envScene.add(bulb);
        });

        const envRT = pmremGenerator.fromScene(envScene, 0.055);
        scene.environment = envRT.texture;
        pmremGenerator.dispose();
    }

    /**
     * Warm Alabaster, Ivory Silk & Antique Gold WebGL Shader matching the botanical logo vibe.
     */
    function createBackgroundShader() {
        const vertexShader = `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `;

        const fragmentShader = `
            varying vec2 vUv;
            uniform float uTime;
            uniform vec2 uResolution;
            uniform vec2 uMouse;
            uniform float uScroll;

            void main() {
                vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / uResolution.y;
                float aspect = uResolution.x / uResolution.y;
                float time = uTime * 0.055;
                float scroll = uScroll;

                vec2 warpedUv = uv;
                float scrollDeform = scroll * 3.2;
                warpedUv.x += sin(uv.y * 2.1 + time * 0.22 + scrollDeform) * 0.26;
                warpedUv.y += cos(uv.x * 2.1 - time * 0.16 - scrollDeform * 0.65) * 0.26;
                warpedUv += vec2(uMouse.x * aspect * 0.03, uMouse.y * 0.03);

                float w1 = sin(dot(warpedUv, vec2(0.82, 0.57)) * 2.0 + time * 0.85);
                float w2 = cos(dot(warpedUv, vec2(0.76, -0.64)) * 2.7 - time * 1.0 + w1 * 0.32);
                float w3 = sin(dot(warpedUv, vec2(0.36, 0.93)) * 3.2 + time * 1.2 + w2 * 0.38);
                float waveField = w1 * 0.50 + w2 * 0.35 + w3 * 0.15;

                float crest = pow(max(0.0, 1.0 - abs(waveField - 0.12)), 3.2) * 0.42;

                vec3 baseIvory   = vec3(0.980, 0.968, 0.948);
                vec3 warmSilk    = vec3(0.950, 0.924, 0.882);
                vec3 champagne   = vec3(0.908, 0.862, 0.790);
                vec3 goldShimmer = vec3(0.830, 0.728, 0.558);

                vec3 endIvory    = vec3(0.966, 0.946, 0.916);
                vec3 endSilk     = vec3(0.924, 0.885, 0.828);

                float t = smoothstep(0.0, 1.0, scroll);
                vec3 color = mix(baseIvory, endIvory, t);
                color = mix(color, mix(warmSilk, endSilk, t), smoothstep(-0.55, 0.25, waveField));
                color = mix(color, champagne, smoothstep(0.15, 0.85, waveField) * 0.52);
                color = mix(color, goldShimmer, crest * 0.32);

                float radial = 1.0 - smoothstep(0.12, 1.35, length(uv));
                color += vec3(0.024, 0.019, 0.012) * radial;

                gl_FragColor = vec4(color, 1.0);
            }
        `;

        bgMaterial = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: shaderUniforms,
            depthWrite: false,
            depthTest: false
        });

        const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), bgMaterial);
        bgMesh.position.set(0, 0, -8.5);
        bgMesh.renderOrder = -10;
        camera.add(bgMesh);
    }

    function createSparkTexture() {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 32;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, 'rgba(182, 134, 68, 0.82)');
        g.addColorStop(0.35, 'rgba(205, 164, 102, 0.42)');
        g.addColorStop(0.7, 'rgba(225, 195, 145, 0.1)');
        g.addColorStop(1, 'rgba(225, 195, 145, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
        return new THREE.CanvasTexture(c);
    }

    function createSparks() {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(sparkCount * 3);
        const colors = new Float32Array(sparkCount * 3);

        for (let i = 0; i < sparkCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 6.5;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 4.8 - 0.3;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 6.0;

            if (Math.random() < 0.72) {
                colors[i * 3] = 0.72 + Math.random() * 0.14;
                colors[i * 3 + 1] = 0.53 + Math.random() * 0.14;
                colors[i * 3 + 2] = 0.28 + Math.random() * 0.12;
            } else {
                colors[i * 3] = 0.88 + Math.random() * 0.1;
                colors[i * 3 + 1] = 0.80 + Math.random() * 0.1;
                colors[i * 3 + 2] = 0.65 + Math.random() * 0.1;
            }

            sparkData.push({
                speedX: (Math.random() - 0.5) * 0.18,
                speedY: 0.07 + Math.random() * 0.16,
                speedZ: (Math.random() - 0.5) * 0.18,
                swaySpeed: 0.4 + Math.random() * 1.0,
                swayRadius: 0.035 + Math.random() * 0.09,
                phase: Math.random() * Math.PI * 2
            });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        sparkParticles = new THREE.Points(
            geometry,
            new THREE.PointsMaterial({
                size: 0.042,
                vertexColors: true,
                transparent: true,
                opacity: 0.5,
                depthWrite: false,
                map: createSparkTexture()
            })
        );
        scene.add(sparkParticles);
    }

    /**
     * Multi-faceted Round Brilliant Cut diamond geometry:
     * Flat table -> angled crown bezel/star facets -> crisp girdle -> deep pavilion to culet.
     */
    function createBrilliantDiamondGeometry(radius = 0.42, crownHeight = 0.15, pavilionDepth = 0.31, segments = 24) {
        const vertices = [];
        const tableRadius = radius * 0.56;
        const girdleThick = 0.02;

        const topCenter = [0, crownHeight, 0];
        const culet = [0, -pavilionDepth - girdleThick, 0];

        const tableRing = [];
        const upperGirdle = [];
        const lowerGirdle = [];

        for (let i = 0; i < segments; i++) {
            const a = (i / segments) * Math.PI * 2;
            const aHalf = ((i + 0.5) / segments) * Math.PI * 2;
            tableRing.push([Math.cos(a) * tableRadius, crownHeight, Math.sin(a) * tableRadius]);
            upperGirdle.push([Math.cos(aHalf) * radius, 0, Math.sin(aHalf) * radius]);
            lowerGirdle.push([Math.cos(aHalf) * radius, -girdleThick, Math.sin(aHalf) * radius]);
        }

        function pushTri(a, b, c) {
            vertices.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        }

        for (let i = 0; i < segments; i++) {
            const next = (i + 1) % segments;
            pushTri(topCenter, tableRing[next], tableRing[i]);
            pushTri(tableRing[i], tableRing[next], upperGirdle[i]);
            pushTri(tableRing[next], upperGirdle[next], upperGirdle[i]);
            pushTri(upperGirdle[i], upperGirdle[next], lowerGirdle[i]);
            pushTri(upperGirdle[next], lowerGirdle[next], lowerGirdle[i]);
            pushTri(lowerGirdle[i], lowerGirdle[next], culet);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geo.computeVertexNormals();
        return geo;
    }

    /**
     * Sculpted Cathedral Solitaire Ring with ultra-smooth 18K champagne-gold band,
     * 6-prong platinum tulip basket, hidden micro-pavé halo, pavé shoulders,
     * and 24-facet Round Brilliant Cut center diamond — sized cleanly below the navbar.
     */
    function mountSculptedCathedralRing() {
        modelPivot = new THREE.Group();
        scene.add(modelPivot);

        const ringGroup = new THREE.Group();

        const gold18kMat = new THREE.MeshPhysicalMaterial({
            color: '#d9b174',
            metalness: 0.94,
            roughness: 0.11,
            clearcoat: 0.55,
            clearcoatRoughness: 0.1,
            envMapIntensity: 1.6
        });

        const roseGoldAccentMat = new THREE.MeshPhysicalMaterial({
            color: '#c89460',
            metalness: 0.93,
            roughness: 0.14,
            clearcoat: 0.4,
            envMapIntensity: 1.45
        });

        const platinumMat = new THREE.MeshPhysicalMaterial({
            color: '#f5f7fb',
            metalness: 0.98,
            roughness: 0.09,
            clearcoat: 0.5,
            envMapIntensity: 1.65
        });

        const diamondMat = new THREE.MeshPhysicalMaterial({
            color: '#ffffff',
            emissive: '#f9f4ea',
            emissiveIntensity: 0.14,
            metalness: 0.1,
            roughness: 0.015,
            transmission: 0.88,
            transparent: true,
            opacity: 0.95,
            reflectivity: 1.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.015,
            flatShading: true,
            envMapIntensity: 2.6
        });

        const innerFireMat = new THREE.MeshPhysicalMaterial({
            color: '#fffbf2',
            emissive: '#f3dfb9',
            emissiveIntensity: 0.25,
            metalness: 0.2,
            roughness: 0.04,
            transparent: true,
            opacity: 0.42,
            flatShading: true
        });

        // 1. Ultra-smooth comfort-fit sculpted shank
        const bandRadius = 1.02;
        const bandGeo = new THREE.TorusGeometry(bandRadius, 0.078, 64, 160);
        bandGeo.scale(1.0, 1.0, 1.32);
        const mainBand = new THREE.Mesh(bandGeo, gold18kMat);
        mainBand.castShadow = true;
        mainBand.receiveShadow = true;
        ringGroup.add(mainBand);

        [-0.076, 0.076].forEach((zOff) => {
            const rail = new THREE.Mesh(
                new THREE.TorusGeometry(bandRadius - 0.008, 0.013, 24, 128),
                roseGoldAccentMat
            );
            rail.position.z = zOff;
            ringGroup.add(rail);
        });

        // 2. Sculpted Cathedral Shoulder Arches
        [-1, 1].forEach((side) => {
            [-0.048, 0.048].forEach((zOff) => {
                const curve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(side * 0.71, 0.74, zOff),
                    new THREE.Vector3(side * 0.55, 1.00, zOff * 0.88),
                    new THREE.Vector3(side * 0.35, 1.21, zOff * 0.72),
                    new THREE.Vector3(side * 0.23, 1.29, zOff * 0.55)
                ]);
                const arch = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.021, 16, false), gold18kMat);
                ringGroup.add(arch);
            });
        });

        // 3. Gallery Base Ring & Hidden Halo Ring
        const galleryBase = new THREE.Mesh(
            new THREE.TorusGeometry(0.23, 0.024, 24, 64),
            gold18kMat
        );
        galleryBase.rotation.x = Math.PI / 2;
        galleryBase.position.set(0, 1.13, 0);
        ringGroup.add(galleryBase);

        const haloRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.345, 0.02, 24, 64),
            platinumMat
        );
        haloRing.rotation.x = Math.PI / 2;
        haloRing.position.set(0, 1.32, 0);
        ringGroup.add(haloRing);

        // 4. Six Sculpted Tulip Claw Prongs
        const prongCount = 6;
        for (let i = 0; i < prongCount; i++) {
            const ang = (i / prongCount) * Math.PI * 2 + Math.PI / 6;
            const c = Math.cos(ang);
            const s = Math.sin(ang);

            const prongCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(c * 0.20, 1.11, s * 0.20),
                new THREE.Vector3(c * 0.32, 1.27, s * 0.32),
                new THREE.Vector3(c * 0.415, 1.46, s * 0.415),
                new THREE.Vector3(c * 0.375, 1.57, s * 0.375)
            ]);
            const prong = new THREE.Mesh(new THREE.TubeGeometry(prongCurve, 28, 0.02, 16, false), platinumMat);
            ringGroup.add(prong);

            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 16), platinumMat);
            tip.position.set(c * 0.375, 1.57, s * 0.375);
            ringGroup.add(tip);
        }

        // 5. Center 24-Facet Round Brilliant Cut Diamond + soft crystal core
        const mainDiamondGeo = createBrilliantDiamondGeometry(0.42, 0.15, 0.31, 24);
        centerDiamond = new THREE.Mesh(mainDiamondGeo, diamondMat);
        centerDiamond.position.set(0, 1.46, 0);
        ringGroup.add(centerDiamond);

        const fireGeo = createBrilliantDiamondGeometry(0.32, 0.11, 0.22, 16);
        innerFireMesh = new THREE.Mesh(fireGeo, innerFireMat);
        innerFireMesh.position.set(0, 1.46, 0);
        ringGroup.add(innerFireMesh);

        // 6. Hidden Halo Micro-Diamonds
        const microStoneGeo = createBrilliantDiamondGeometry(0.033, 0.013, 0.02, 10);
        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const haloStone = new THREE.Mesh(microStoneGeo, diamondMat);
            haloStone.position.set(Math.cos(ang) * 0.368, 1.32, Math.sin(ang) * 0.368);
            haloStone.lookAt(Math.cos(ang) * 2, 1.32, Math.sin(ang) * 2);
            haloStone.rotateX(Math.PI / 2);
            ringGroup.add(haloStone);
        }

        // 7. Pavé Shoulder Diamonds with platinum bead prongs
        const paveGeo = createBrilliantDiamondGeometry(0.044, 0.017, 0.025, 10);
        const beadGeo = new THREE.SphereGeometry(0.013, 12, 12);
        [-0.66, -0.53, -0.40, -0.27, 0.27, 0.40, 0.53, 0.66].forEach((offset) => {
            const angle = Math.PI * 0.5 + offset;
            const px = Math.cos(angle) * (bandRadius + 0.078);
            const py = Math.sin(angle) * (bandRadius + 0.078);

            const paveStone = new THREE.Mesh(paveGeo, diamondMat);
            paveStone.position.set(px, py, 0);
            paveStone.rotation.z = angle - Math.PI / 2;
            ringGroup.add(paveStone);

            [-0.042, 0.042].forEach((zBead) => {
                const bead = new THREE.Mesh(beadGeo, platinumMat);
                bead.position.set(
                    Math.cos(angle) * (bandRadius + 0.076),
                    Math.sin(angle) * (bandRadius + 0.076),
                    zBead
                );
                ringGroup.add(bead);
            });
        });

        modelPivot.add(ringGroup);

        // Clean luxury sizing & vertical poise so the entire ring always sits below the navbar
        const boxInitial = new THREE.Box3().setFromObject(ringGroup);
        const sizeInitial = boxInitial.getSize(new THREE.Vector3());
        const maxDim = Math.max(sizeInitial.x, sizeInitial.y, sizeInitial.z);
        ringGroup.scale.setScalar(2.12 / (maxDim > 0.0001 ? maxDim : 1));
        ringGroup.updateMatrixWorld(true);
        const centerScaled = new THREE.Box3().setFromObject(ringGroup).getCenter(new THREE.Vector3());
        ringGroup.position.sub(centerScaled);
        ringGroup.rotation.set(0.26, 0.44, -0.20);
        modelPivot.position.y = -0.28;
    }

    function initWebGLStage() {
        if (!window.THREE) return;
        const canvas = document.getElementById('webgl');
        if (!canvas) return;

        scene = new THREE.Scene();
        scene.background = new THREE.Color('#faf7f2');

        camera = new THREE.PerspectiveCamera(44, sizes.width / sizes.height, 0.1, 100);
        camera.position.set(0, 0.22, 4.55);
        scene.add(camera);

        shaderUniforms.uResolution.value = new THREE.Vector2(sizes.width, sizes.height);
        shaderUniforms.uMouse.value = new THREE.Vector2(0, 0);

        createBackgroundShader();

        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        renderer.setSize(sizes.width, sizes.height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        createJewelryStudioEnvironment();

        scene.add(new THREE.AmbientLight('#fffaf2', 0.7));

        const keyLight = new THREE.DirectionalLight('#fff8ec', 2.3);
        keyLight.position.set(4, 6, 4);
        keyLight.castShadow = true;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight('#ffffff', 1.7);
        rimLight.position.set(-5, 4, -3);
        scene.add(rimLight);

        const warmBounce = new THREE.DirectionalLight('#f0d4a4', 1.1);
        warmBounce.position.set(0, -4, 3);
        scene.add(warmBounce);

        const sparklePoint = new THREE.PointLight('#ffffff', 2.1, 12);
        sparklePoint.position.set(2.2, 3.0, 2.5);
        scene.add(sparklePoint);

        createSparks();
        mountSculptedCathedralRing();
    }

    let lastFrameTime = performance.now();

    function animate(now) {
        requestAnimationFrame(animate);
        const deltaTime = Math.min(0.05, (now - lastFrameTime) / 1000);
        lastFrameTime = now;
        const elapsed = now / 1000;

        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const isShowcase = !window.AppState || window.AppState.route === 'showcase';
        const { maxRunwayScroll } = getRunwayMetrics();

        const rawProgress = isShowcase ? scrollTop / maxRunwayScroll : 0;
        const targetScroll = Math.max(0, Math.min(1, rawProgress));
        const pastRunway = isShowcase && rawProgress > 0.96;

        currentScroll += (targetScroll - currentScroll) * 0.05;
        mouseX += (targetMouseX - mouseX) * 0.055;
        mouseY += (targetMouseY - mouseY) * 0.055;

        outerCursorX += (cursorX - outerCursorX) * 0.22;
        outerCursorY += (cursorY - outerCursorY) * 0.22;
        const cursorOuter = document.querySelector('.cursor-outer');
        if (cursorOuter) {
            cursorOuter.style.left = `${outerCursorX}px`;
            cursorOuter.style.top = `${outerCursorY}px`;
        }

        if (isShowcase) {
            updateSlides(currentScroll, pastRunway);
            updateGridDots(currentScroll);
        }

        if (renderer && scene && camera) {
            if (modelPivot) {
                modelPivot.rotation.y = mouseX * 0.24 + elapsed * 0.14;
                modelPivot.rotation.x = mouseY * 0.12;
                modelPivot.position.y = -0.28 + Math.sin(elapsed * 1.05) * 0.04;
            }

            if (innerFireMesh) {
                innerFireMesh.rotation.y = -elapsed * 0.22;
            }

            if (sparkParticles) {
                const positions = sparkParticles.geometry.attributes.position.array;
                const speedMultiplier = 1.0 + Math.abs(targetScroll - currentScroll) * 5.0;

                for (let i = 0; i < sparkCount; i++) {
                    const idx = i * 3;
                    const data = sparkData[i];
                    positions[idx] += data.speedX * deltaTime * speedMultiplier;
                    positions[idx + 1] += data.speedY * deltaTime * speedMultiplier;
                    positions[idx + 2] += data.speedZ * deltaTime * speedMultiplier;

                    positions[idx] += Math.sin(elapsed * data.swaySpeed + data.phase) * data.swayRadius * deltaTime;
                    positions[idx + 2] += Math.cos(elapsed * data.swaySpeed + data.phase) * data.swayRadius * deltaTime;

                    if (
                        positions[idx + 1] > 2.8 ||
                        Math.abs(positions[idx]) > 3.5 ||
                        Math.abs(positions[idx + 2]) > 3.5
                    ) {
                        positions[idx + 1] = -2.4;
                        positions[idx] = (Math.random() - 0.5) * 3.2;
                        positions[idx + 2] = (Math.random() - 0.5) * 3.2;
                    }
                }
                sparkParticles.geometry.attributes.position.needsUpdate = true;
            }

            const phi = currentScroll * Math.PI * 1.85;
            const y = 0.22 + Math.sin(currentScroll * Math.PI) * 0.36;
            const radius = 4.6 - Math.sin(currentScroll * Math.PI) * 0.3;
            const targetPos = new THREE.Vector3(radius * Math.sin(phi), y, radius * Math.cos(phi));
            const transitionProgress = Math.min(1.0, currentScroll / 0.28);
            const easeFactor = (Math.cos(transitionProgress * Math.PI) + 1.0) * 0.5;
            const targetLookAt = new THREE.Vector3(-0.5 * easeFactor, -0.22, 0);

            camera.position.lerp(targetPos, 0.045);
            camera.lookAt(targetLookAt);

            shaderUniforms.uTime.value = elapsed;
            if (shaderUniforms.uMouse.value.set) shaderUniforms.uMouse.value.set(mouseX, -mouseY);
            shaderUniforms.uScroll.value = currentScroll;

            renderer.render(scene, camera);
        }
    }

    window.scrollToMilestone = function scrollToMilestone(index) {
        const { maxRunwayScroll } = getRunwayMetrics();
        if (index === 4) {
            const homeMp = document.getElementById('home-marketplace');
            if (homeMp) {
                homeMp.scrollIntoView({ behavior: 'smooth' });
                return;
            }
        }
        const targetScrolls = [0.0, 0.32, 0.58, 0.86];
        window.scrollTo({ top: maxRunwayScroll * (targetScrolls[index] || 0), behavior: 'smooth' });
    };

    window.addEventListener('mousemove', (event) => {
        document.body.classList.add('custom-cursor-active');
        cursorX = event.clientX;
        cursorY = event.clientY;
        const inner = document.querySelector('.cursor-inner');
        const outer = document.querySelector('.cursor-outer');
        if (inner) {
            inner.style.left = `${cursorX}px`;
            inner.style.top = `${cursorY}px`;
        }
        if (outer) {
            const hovering = Boolean(event.target.closest('button, a, input, select, textarea, [onclick]'));
            outer.classList.toggle('hovering', hovering);
        }
        targetMouseX = (event.clientX / window.innerWidth) * 2 - 1;
        targetMouseY = (event.clientY / window.innerHeight) * 2 - 1;
    });

    window.addEventListener('resize', () => {
        sizes.width = window.innerWidth;
        sizes.height = window.innerHeight;
        if (camera && renderer) {
            camera.aspect = sizes.width / sizes.height;
            camera.updateProjectionMatrix();
            renderer.setSize(sizes.width, sizes.height);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            if (shaderUniforms.uResolution.value.set) {
                shaderUniforms.uResolution.value.set(sizes.width, sizes.height);
            }
        }
    });

    window.initStageEngine = function initStageEngine() {
        splitTitlesIntoChars();
        initWebGLStage();
        updateSlides(0, false);
        updateGridDots(0);
        requestAnimationFrame(animate);
    };
})();
