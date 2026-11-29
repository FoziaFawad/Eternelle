/* ================= SLIDE CHARACTER SPLIT, 3D STAGE & DOUBLE CURSOR ================= */
(function () {
    let scene, camera, renderer, modelPivot, bgMaterial;
    let sparkParticles;
    const sparkData = [];
    const sparkCount = 450;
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
                            html += `<span class="char" style="transition-delay:${(delay * 0.028).toFixed(3)}s">${part[i]}</span>`;
                            delay++;
                        }
                    }
                }
            });
            title.innerHTML = html;
        });
    }

    function updateGridDots(scroll) {
        document.querySelectorAll('.grid-dot').forEach((dot, i) => {
            const startY = ((i * 17) % 80) + 10;
            let speed = 90 + ((i * 55) % 180);
            if (i % 2 === 0) speed = -speed;
            const y = (((startY + scroll * speed) % 100) + 100) % 100;
            dot.style.top = `${y}%`;
        });
    }

    function updateSlides(scroll) {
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
        if (scroll >= 0.75) activeIdx = 3;
        else if (scroll >= 0.50) activeIdx = 2;
        else if (scroll >= 0.24) activeIdx = 1;

        if (window.AppState) window.AppState.showcaseSlide = activeIdx;

        ['slide-1', 'slide-2', 'slide-3', 'slide-4'].forEach((id, idx) => {
            const el = document.getElementById(id);
            if (el) el.classList.toggle('active', idx === activeIdx);
        });

        const slide2Img = document.getElementById('slide-2-img');
        if (slide2Img) slide2Img.classList.toggle('active', activeIdx === 1);

        document.querySelectorAll('[data-slide-btn]').forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.slideBtn) === activeIdx);
        });
    }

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
                float time = uTime * 0.08;
                float scroll = uScroll;

                vec2 warpedUv = uv;
                float scrollDeform = scroll * 5.0;
                warpedUv.x += sin(uv.y * 2.5 + time * 0.2 + scrollDeform) * 0.35;
                warpedUv.y += cos(uv.x * 2.5 - time * 0.15 - scrollDeform * 0.8) * 0.35;
                warpedUv.x += sin(uv.y * 1.2 - time * 0.1 - scrollDeform * 1.5) * 0.25;
                warpedUv.y += cos(uv.x * 1.2 + time * 0.18 + scrollDeform * 1.2) * 0.25;
                warpedUv += vec2(scroll * 0.04, -scroll * 0.02) + vec2(uMouse.x * aspect * 0.05, uMouse.y * 0.05);

                float w1 = sin(dot(warpedUv, vec2(cos(0.6), sin(0.6))) * 2.4 + time * 1.0);
                float w2 = cos(dot(warpedUv, vec2(cos(-0.7), sin(-0.7))) * 3.2 - time * 1.4 + w1 * 0.4);
                float w3 = sin(dot(warpedUv, vec2(cos(1.2), sin(1.2))) * 4.0 + time * 1.8 + w2 * 0.5);
                float waveField = w1 * 0.50 + w2 * 0.35 + w3 * 0.15;

                float crest = pow(max(0.0, 1.0 - abs(waveField - 0.1)), 2.5) * 0.5
                            + pow(max(0.0, 1.0 - abs(waveField - 0.15)), 8.0) * 0.9;

                vec3 c0_shadow = vec3(0.0012, 0.0008, 0.0003);
                vec3 c0_wave1  = vec3(0.110, 0.072, 0.024);
                vec3 c0_wave2  = vec3(0.062, 0.040, 0.012);
                vec3 c0_crest  = vec3(0.55, 0.42, 0.22);

                vec3 c1_shadow = vec3(0.0003, 0.0008, 0.0012);
                vec3 c1_wave1  = vec3(0.012, 0.045, 0.065);
                vec3 c1_wave2  = vec3(0.006, 0.026, 0.042);
                vec3 c1_crest  = vec3(0.16, 0.42, 0.54);

                float t = smoothstep(0.0, 1.0, scroll);
                vec3 color = mix(c0_shadow, c1_shadow, t);
                color = mix(color, mix(c0_wave2, c1_wave2, t), smoothstep(-0.6, 0.2, waveField));
                color = mix(color, mix(c0_wave1, c1_wave1, t), smoothstep(0.0, 0.8, waveField));
                color += mix(c0_crest, c1_crest, t) * crest * 1.4;
                color *= 1.0 - dot(uv, uv) * 0.12;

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

        const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), bgMaterial);
        bgMesh.position.set(0, 0, -8.0);
        bgMesh.renderOrder = -10;
        camera.add(bgMesh);
    }

    function createSparkTexture() {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
        g.addColorStop(0, 'rgba(255, 255, 255, 1)');
        g.addColorStop(0.25, 'rgba(255, 250, 235, 0.85)');
        g.addColorStop(0.6, 'rgba(255, 235, 190, 0.3)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 16, 16);
        return new THREE.CanvasTexture(c);
    }

    function createSparks() {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(sparkCount * 3);
        const colors = new Float32Array(sparkCount * 3);

        for (let i = 0; i < sparkCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 6.5;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 5.0 - 0.5;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 6.5;

            if (Math.random() < 0.6) {
                colors[i * 3] = 1.0;
                colors[i * 3 + 1] = 0.72 + Math.random() * 0.16;
                colors[i * 3 + 2] = 0.28 + Math.random() * 0.14;
            } else {
                colors[i * 3] = 0.65 + Math.random() * 0.2;
                colors[i * 3 + 1] = 0.88 + Math.random() * 0.1;
                colors[i * 3 + 2] = 1.0;
            }

            sparkData.push({
                speedX: (Math.random() - 0.5) * 0.4,
                speedY: 0.15 + Math.random() * 0.3,
                speedZ: (Math.random() - 0.5) * 0.4,
                swaySpeed: 0.5 + Math.random() * 1.5,
                swayRadius: 0.05 + Math.random() * 0.15,
                phase: Math.random() * Math.PI * 2
            });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        sparkParticles = new THREE.Points(
            geometry,
            new THREE.PointsMaterial({
                size: 0.028,
                vertexColors: true,
                transparent: true,
                opacity: 0.85,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                map: createSparkTexture()
            })
        );
        scene.add(sparkParticles);
    }

    function mountProceduralSolitaireRing() {
        modelPivot = new THREE.Group();
        scene.add(modelPivot);

        const ringGroup = new THREE.Group();
        const goldMat = new THREE.MeshStandardMaterial({ color: '#e5be73', roughness: 0.16, metalness: 0.96 });
        const platinumMat = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.12, metalness: 1.0 });
        const gemMat = new THREE.MeshPhysicalMaterial({
            color: '#ffffff',
            emissive: '#0c241b',
            emissiveIntensity: 0.25,
            roughness: 0.04,
            metalness: 0.08,
            transmission: 0.88,
            reflectivity: 1.0,
            clearcoat: 1.0
        });

        const band = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.11, 48, 120), goldMat);
        band.castShadow = true;
        ringGroup.add(band);

        const collet = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.2, 0.32, 8), platinumMat);
        collet.position.set(0, 1.18, 0);
        ringGroup.add(collet);

        const prongGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.44, 16);
        [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
            const prong = new THREE.Mesh(prongGeo, platinumMat);
            prong.position.set(Math.cos(ang) * 0.3, 1.32, Math.sin(ang) * 0.3);
            prong.rotation.z = -Math.cos(ang) * 0.18;
            prong.rotation.x = Math.sin(ang) * 0.18;
            ringGroup.add(prong);
        });

        const crownGeo = new THREE.OctahedronGeometry(0.42, 1);
        crownGeo.scale(1.05, 0.78, 1.05);
        const gemstone = new THREE.Mesh(crownGeo, gemMat);
        gemstone.position.set(0, 1.44, 0);
        ringGroup.add(gemstone);

        const sideDiamondGeo = new THREE.OctahedronGeometry(0.065, 0);
        [-0.42, -0.28, 0.28, 0.42].forEach((offset) => {
            const angle = Math.PI * 0.5 + offset;
            const sideStone = new THREE.Mesh(sideDiamondGeo, gemMat);
            sideStone.position.set(Math.cos(angle) * 1.12, Math.sin(angle) * 1.12, 0);
            ringGroup.add(sideStone);
        });

        modelPivot.add(ringGroup);
        const boxInitial = new THREE.Box3().setFromObject(ringGroup);
        const sizeInitial = boxInitial.getSize(new THREE.Vector3());
        const maxDim = Math.max(sizeInitial.x, sizeInitial.y, sizeInitial.z);
        ringGroup.scale.setScalar(3.1 / (maxDim > 0.0001 ? maxDim : 1));
        ringGroup.updateMatrixWorld(true);
        const centerScaled = new THREE.Box3().setFromObject(ringGroup).getCenter(new THREE.Vector3());
        ringGroup.position.sub(centerScaled);
        ringGroup.rotation.set(0.32, 0.4, -0.25);
        modelPivot.position.y = -0.18;
    }

    function initWebGLStage() {
        if (!window.THREE) return;
        const canvas = document.getElementById('webgl');
        if (!canvas) return;

        scene = new THREE.Scene();
        scene.background = new THREE.Color('#000000');
        scene.fog = new THREE.FogExp2('#000000', 0.01);

        camera = new THREE.PerspectiveCamera(50, sizes.width / sizes.height, 0.1, 100);
        camera.position.set(0, 0.2, 3.0);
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
        renderer.toneMappingExposure = 2.2;

        scene.add(new THREE.AmbientLight('#fff8eb', 0.18));

        const keyLight = new THREE.SpotLight('#ffffff', 20.0);
        keyLight.position.set(4, 6, 3);
        keyLight.angle = Math.PI / 4;
        keyLight.penumbra = 0.85;
        keyLight.castShadow = true;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight('#d8eeff', 11.0);
        rimLight.position.set(-5, 3, -4);
        scene.add(rimLight);

        const fillLight = new THREE.DirectionalLight('#ffe6c2', 1.4);
        fillLight.position.set(-2, -4, 2);
        scene.add(fillLight);

        createSparks();
        mountProceduralSolitaireRing();
    }

    let lastFrameTime = performance.now();

    function animate(now) {
        requestAnimationFrame(animate);
        const deltaTime = Math.min(0.05, (now - lastFrameTime) / 1000);
        lastFrameTime = now;
        const elapsed = now / 1000;

        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const isShowcase = !window.AppState || window.AppState.route === 'showcase';
        const targetScroll = isShowcase && maxScroll > 0 ? scrollTop / maxScroll : 0;

        currentScroll += (targetScroll - currentScroll) * 0.04;
        mouseX += (targetMouseX - mouseX) * 0.06;
        mouseY += (targetMouseY - mouseY) * 0.06;

        outerCursorX += (cursorX - outerCursorX) * 0.22;
        outerCursorY += (cursorY - outerCursorY) * 0.22;
        const cursorOuter = document.querySelector('.cursor-outer');
        if (cursorOuter) {
            cursorOuter.style.left = `${outerCursorX}px`;
            cursorOuter.style.top = `${outerCursorY}px`;
        }

        if (isShowcase) {
            updateSlides(currentScroll);
            updateGridDots(currentScroll);
        }

        if (renderer && scene && camera) {
            if (modelPivot) {
                modelPivot.rotation.y = mouseX * 0.25 + elapsed * 0.14;
                modelPivot.rotation.x = mouseY * 0.15;
            }

            if (sparkParticles) {
                const positions = sparkParticles.geometry.attributes.position.array;
                const speedMultiplier = 1.0 + Math.abs(targetScroll - currentScroll) * 9.0;
                const turbulence = Math.abs(targetScroll - currentScroll) * 0.8;

                for (let i = 0; i < sparkCount; i++) {
                    const idx = i * 3;
                    const data = sparkData[i];
                    positions[idx] += data.speedX * deltaTime * speedMultiplier;
                    positions[idx + 1] += data.speedY * deltaTime * speedMultiplier;
                    positions[idx + 2] += data.speedZ * deltaTime * speedMultiplier;

                    const currentSway = data.swayRadius * (1.0 + turbulence * 4.0);
                    positions[idx] += Math.sin(elapsed * data.swaySpeed + data.phase) * currentSway * deltaTime;
                    positions[idx + 2] += Math.cos(elapsed * data.swaySpeed + data.phase) * currentSway * deltaTime;

                    if (
                        positions[idx + 1] > 3.0 ||
                        Math.abs(positions[idx]) > 3.5 ||
                        Math.abs(positions[idx + 2]) > 3.5
                    ) {
                        positions[idx + 1] = -2.5;
                        positions[idx] = (Math.random() - 0.5) * 3.0;
                        positions[idx + 2] = (Math.random() - 0.5) * 3.0;
                    }
                }
                sparkParticles.geometry.attributes.position.needsUpdate = true;
            }

            const phi = currentScroll * Math.PI * 2.0;
            const y = 0.35 + Math.sin(currentScroll * Math.PI) * 0.8;
            const radius = 4.2 - Math.sin(currentScroll * Math.PI) * 0.6;
            const targetPos = new THREE.Vector3(radius * Math.sin(phi), y, radius * Math.cos(phi));
            const transitionProgress = Math.min(1.0, currentScroll / 0.28);
            const easeFactor = (Math.cos(transitionProgress * Math.PI) + 1.0) * 0.5;
            const targetLookAt = new THREE.Vector3(-0.9 * easeFactor, -0.15, 0);

            camera.position.lerp(targetPos, 0.04);
            camera.lookAt(targetLookAt);

            shaderUniforms.uTime.value = elapsed;
            if (shaderUniforms.uMouse.value.set) shaderUniforms.uMouse.value.set(mouseX, -mouseY);
            shaderUniforms.uScroll.value = currentScroll;

            renderer.render(scene, camera);
        }
    }

    window.scrollToMilestone = function scrollToMilestone(index) {
        const targetScrolls = [0.0, 0.34, 0.62, 0.94];
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: maxScroll * (targetScrolls[index] || 0), behavior: 'smooth' });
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
        updateSlides(0);
        updateGridDots(0);
        requestAnimationFrame(animate);
    };
})();
