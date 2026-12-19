(() => {
      "use strict";

      const WORDS = [
        { face: "AI", stands: "a broad category" },
        { face: "Machine learning", stands: "patterns from examples" },
        { face: "LLM", stands: "large language model" },
        { face: "Skill", stands: "one ability you give it" },
        { face: "MCP", stands: "model context protocol" },
        { face: "API", stands: "application programming interface" },
        { face: "Fine-tuning", stands: "extra training on your examples" },
        { face: "Frontier model", stands: "trained by a large lab" },
        { face: "RAG", stands: "retrieval-augmented generation" },
        { face: "Agent", stands: "takes several steps" },
        { face: "Context", stands: "what the model can see" },
        { face: "Token", stands: "a counted piece of text" },
        { face: "Hallucination", stands: "a sure answer that is wrong" },
        { face: "Prompt", stands: "the words you give it" },
        { face: "Eval", stands: "a test of the answer" }
      ];

      const phoneStack = document.getElementById("consultStack");
      if (phoneStack) {
        WORDS.forEach(word => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "consult-stack__card";
          const face = document.createElement("span");
          face.className = "consult-stack__face";
          face.textContent = word.face;
          const note = document.createElement("span");
          note.className = "consult-stack__note";
          note.hidden = true;
          note.textContent = word.stands;
          card.append(face, note);
          card.addEventListener("click", () => {
            const show = note.hidden;
            phoneStack.querySelectorAll(".consult-stack__note").forEach(line => {
              line.hidden = true;
            });
            note.hidden = !show;
          });
          phoneStack.appendChild(card);
        });
      }

      const container = document.getElementById("scene");
      if (!container || typeof THREE === "undefined") return;

      const overlay = null;
      const hint = document.getElementById("hint");
      const status = document.getElementById("status");
      const flash = document.getElementById("flash");
      const heroCopy = document.getElementById("heroCopy");
      const hero = container.closest(".hero") || container;

      /* Calm hero paper — match .hero / lissajous fill, not arena gray */
      const PAPER = 0xf5f5f5;
      /* Punchier coral-red for AI threads only (labels stay equal) */
      const CORAL = 0xe85a4a;
      const GRAY_EDGE_A = 0x050505;
      const GRAY_EDGE_B = 0x303030;
      const CORAL_EDGE_INDEX = new Set([2, 5, 11, 19, 27, 33, 41]);

      function viewportSize() {
        const rect = container.getBoundingClientRect();
        return {
          width: Math.max(1, rect.width),
          height: Math.max(1, rect.height)
        };
      }

      let consultGraph = null;
      let consultDistance = 28;
      let consultDistanceTarget = 28;
      let motionScale = 1;
      let motionScaleTarget = 1;
      let motionTime = 0;
      let blinkTime = 0;
      let stackMode = false;

      function fitConsultCamera() {
        if (!container.classList.contains("consult-stage")) return;
        const { width, height } = viewportSize();
        const aspect = width / height;
        const baseDistance = 28;
        const tanHalf = Math.tan((52 * Math.PI) / 360);
        const halfH = baseDistance * tanHalf;
        const halfW = halfH * aspect;
        camera.fov = 52;
        camera.aspect = aspect;
        camera.position.set(0, 0, consultDistance);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        controls.target.set(0, 0, 0);
        controls.enableZoom = false;
        controls.minDistance = consultDistance;
        controls.maxDistance = consultDistance;
        controls.update();
        if (consultGraph) {
          consultGraph.scale.set((halfW * 0.96) / 14, (halfH * 0.96) / 10, (halfW * 0.96) / 14);
        }
      }

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });

      const initial = viewportSize();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(initial.width, initial.height);
      renderer.setClearColor(PAPER, 1);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(PAPER);
      scene.fog = new THREE.FogExp2(PAPER, 0.022);

      const camera = new THREE.PerspectiveCamera(
        52,
        initial.width / initial.height,
        0.1,
        180
      );
      camera.position.set(0, 2.5, 28);

      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.autoRotate = true;
      controls.autoRotateSpeed = container.classList.contains("consult-stage") ? 0.2 : 0.48;
      controls.minDistance = 12;
      controls.maxDistance = 46;
      controls.enablePan = false;

      if (container.classList.contains("consult-stage")) {
        fitConsultCamera();
      }

      scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.1));

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
      keyLight.position.set(10, 15, 16);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0xffffff, 0.9, 80);
      rimLight.position.set(-16, -6, 10);
      scene.add(rimLight);

      const graph = new THREE.Group();
      consultGraph = graph;
      scene.add(graph);

      const nodeGroup = new THREE.Group();
      const edgeGroup = new THREE.Group();
      const particleGroup = new THREE.Group();

      graph.add(edgeGroup);
      graph.add(particleGroup);
      graph.add(nodeGroup);

      const cage = new THREE.Mesh(
        new THREE.IcosahedronGeometry(17, 2),
        new THREE.MeshBasicMaterial({
          color: 0x444444,
          wireframe: true,
          transparent: true,
          opacity: 0.035,
          depthWrite: false
        })
      );
      graph.add(cage);

      function createLabelTexture(word, inverted = false, glitched = false) {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 176;
        const ctx = canvas.getContext("2d");

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const x = 25;
        const y = 36;
        const w = 462;
        const h = 104;

        if (inverted) {
          ctx.fillStyle = "rgba(8,8,8,0.96)";
          ctx.fillRect(x, y, w, h);
        } else {
          ctx.fillStyle = "rgba(245,245,242,0.94)";
          ctx.fillRect(x, y, w, h);
        }

        ctx.strokeStyle = inverted ? "#f5f5f2" : "#171717";
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);

        const face = typeof word === "string" ? word : word.face;
        let fontSize = face.length > 14 ? 38 : face.length > 11 ? 46 : 54;
        const faceFont = '"Syne Mono", "IBM Plex Sans", monospace';
        ctx.font = `400 ${fontSize}px ${faceFont}`;
        while (fontSize > 28 && ctx.measureText(face).width > 410) {
          fontSize -= 2;
          ctx.font = `400 ${fontSize}px ${faceFont}`;
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = inverted ? "#ffffff" : "#101010";

        if (glitched) {
          for (let i = 0; i < 8; i++) {
            const sliceY = y + i * 13;
            const offset = (Math.random() - 0.5) * 32;
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, sliceY, 512, 13);
            ctx.clip();
            ctx.fillText(face, 256 + offset, 89);
            ctx.restore();
          }

          ctx.fillStyle = inverted ? "#fff" : "#111";
          for (let i = 0; i < 6; i++) {
            const gy = y + Math.random() * h;
            ctx.fillRect(
              x + (Math.random() - 0.5) * 25,
              gy,
              w * (0.15 + Math.random() * 0.45),
              2 + Math.random() * 3
            );
          }
        } else {
          ctx.fillText(face, 256, 89);
        }

        ctx.fillStyle = inverted ? "#fff" : "#111";
        const tick = 9;
        ctx.fillRect(x - 4, y - 4, tick, tick);
        ctx.fillRect(x + w - 5, y - 4, tick, tick);
        ctx.fillRect(x - 4, y + h - 5, tick, tick);
        ctx.fillRect(x + w - 5, y + h - 5, tick, tick);

        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.needsUpdate = true;
        return texture;
      }

      const nodes = [];
      const clickable = [];
      const nodeCount = WORDS.length;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));

      for (let i = 0; i < nodeCount; i++) {
        const y = 1 - (i / (nodeCount - 1)) * 2;
        const radiusAtY = Math.sqrt(1 - y * y);
        const theta = goldenAngle * i;
        const radius = 7.2 + Math.random() * 3.8;

        const base = new THREE.Vector3(
          Math.cos(theta) * radiusAtY * radius,
          y * radius * 0.72,
          Math.sin(theta) * radiusAtY * radius
        );

        base.x += (Math.random() - 0.5) * 2.5;
        base.y += (Math.random() - 0.5) * 1.5;
        base.z += (Math.random() - 0.5) * 2.5;

        const normalTexture = createLabelTexture(WORDS[i], false, false);
        const invertedTexture = createLabelTexture(WORDS[i], true, false);
        const glitchTexture = createLabelTexture(WORDS[i], true, true);

        const labelMaterial = new THREE.SpriteMaterial({
          map: normalTexture,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
          depthTest: true
        });

        const label = new THREE.Sprite(labelMaterial);
        const faceText = typeof WORDS[i] === "string" ? WORDS[i] : WORDS[i].face;
        const labelWidth = 2.15 + faceText.length * 0.2;
        label.scale.set(labelWidth, labelWidth * 0.344, 1);
        label.position.copy(base);
        label.renderOrder = 3;
        label.userData.nodeIndex = i;
        label.userData.word = faceText;

        nodeGroup.add(label);

        nodes.push({
          index: i,
          label,
          base,
          current: base.clone(),
          normalTexture,
          invertedTexture,
          glitchTexture,
          labelWidth,
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.25,
          amplitude: 0.25 + Math.random() * 0.48,
          hovered: false,
          target: null,
          word: faceText,
          stands: typeof WORDS[i] === "string" ? "" : (WORDS[i].stands || ""),
          opened: false,
          placed: false
        });

        clickable.push(label);
      }

      function paintWordTextures() {
        nodes.forEach((node, i) => {
          if (node.normalTexture) node.normalTexture.dispose();
          if (node.invertedTexture) node.invertedTexture.dispose();
          if (node.glitchTexture) node.glitchTexture.dispose();
          node.normalTexture = createLabelTexture(WORDS[i], false, false);
          node.invertedTexture = createLabelTexture(WORDS[i], true, false);
          node.glitchTexture = createLabelTexture(WORDS[i], true, true);
          node.label.material.map = node.hovered ? node.invertedTexture : node.normalTexture;
          node.label.material.needsUpdate = true;
        });
        if (openNode && pullImg && !pull.hidden) {
          pullImg.src = labelSrc(openNode);
        }
      }

      if (document.fonts && document.fonts.load) {
        document.fonts.load('400 54px "Syne Mono"').then(paintWordTextures);
      }

      const edges = [];
      const edgeCount = 48;
      const pointsPerEdge = 42;

      function makeEdge(aIndex, bIndex, index) {
        const positions = new Float32Array(pointsPerEdge * 3);
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
        );

        const isCoral = CORAL_EDGE_INDEX.has(index);
        const grayColor = index % 7 === 0 ? GRAY_EDGE_A : GRAY_EDGE_B;
        const material = new THREE.LineBasicMaterial({
          color: isCoral ? CORAL : grayColor,
          transparent: true,
          opacity: isCoral ? 0.88 : index % 5 === 0 ? 0.32 : 0.18,
          depthWrite: false
        });

        const line = new THREE.Line(geometry, material);
        line.frustumCulled = false;
        edgeGroup.add(line);

        /* WebGL ignores linewidth — ghost twin gives coral threads readable mass */
        let ghost = null;
        let ghostGeometry = null;
        let ghostMaterial = null;
        if (isCoral) {
          ghostGeometry = geometry.clone();
          ghostMaterial = new THREE.LineBasicMaterial({
            color: CORAL,
            transparent: true,
            opacity: 0.28,
            depthWrite: false
          });
          ghost = new THREE.Line(ghostGeometry, ghostMaterial);
          ghost.frustumCulled = false;
          ghost.scale.setScalar(1.012);
          edgeGroup.add(ghost);
        }

        const loops = [];
        for (let j = 0; j < 5; j++) {
          loops.push(new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 14
          ));
        }

        edges.push({
          a: aIndex,
          b: bIndex,
          geometry,
          material,
          line,
          ghost,
          ghostGeometry,
          ghostMaterial,
          loops,
          phase: Math.random() * Math.PI * 2,
          speed: isCoral ? 0.55 + Math.random() * 0.9 : 0.35 + Math.random() * 1.15,
          opacity: material.opacity,
          coral: isCoral,
          grayColor,
          snapping: false,
          snap: 0,
          gone: false
        });
      }

      for (let i = 0; i < edgeCount; i++) {
        let a = Math.floor(Math.random() * nodeCount);
        let b;

        if (i < nodeCount) {
          b = (a + 2 + Math.floor(Math.random() * 7)) % nodeCount;
        } else {
          b = Math.floor(Math.random() * nodeCount);
        }

        if (a === b) b = (b + 1) % nodeCount;
        makeEdge(a, b, i);
      }

      const dustCount = 900;
      const dustPositions = new Float32Array(dustCount * 3);
      const dustBase = new Float32Array(dustCount * 3);

      for (let i = 0; i < dustCount; i++) {
        const r = 4 + Math.random() * 14;
        const phi = Math.acos(2 * Math.random() - 1);
        const theta = Math.random() * Math.PI * 2;

        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.cos(phi) * 0.65;
        const z = r * Math.sin(phi) * Math.sin(theta);

        dustPositions[i * 3] = dustBase[i * 3] = x;
        dustPositions[i * 3 + 1] = dustBase[i * 3 + 1] = y;
        dustPositions[i * 3 + 2] = dustBase[i * 3 + 2] = z;
      }

      const dustGeometry = new THREE.BufferGeometry();
      dustGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(dustPositions, 3).setUsage(THREE.DynamicDrawUsage)
      );

      const dustMaterial = new THREE.PointsMaterial({
        color: 0x222222,
        size: 0.035,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        sizeAttenuation: true
      });

      const dust = new THREE.Points(dustGeometry, dustMaterial);
      particleGroup.add(dust);

      function gcd(x, y) {
        return y === 0 ? x : gcd(y, x % y);
      }

      /* Planar Lissajous targets — same ratios as hero-lissajous.js (5:4 primary) */
      const primary = { a: 5, b: 4, d: Math.PI / 2, scaleX: 8.4, scaleY: 5.8 };
      const primaryTMax = (2 * Math.PI * primary.b) / gcd(primary.a, primary.b);

      function lissajousPoint(t) {
        return new THREE.Vector3(
          primary.scaleX * Math.sin(primary.a * t + primary.d),
          primary.scaleY * Math.sin(primary.b * t),
          0
        );
      }

      const curve = new THREE.CatmullRomCurve3();
      const curvePoints = [
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3()
      ];

      function updateEdge(edge, time, contraction) {
        const start = nodes[edge.a].current;
        const end = nodes[edge.b].current;

        curvePoints[0].copy(start);

        for (let j = 0; j < 5; j++) {
          const f = (j + 1) / 6;
          const p = curvePoints[j + 1];
          p.copy(start).lerp(end, f);

          const loop = edge.loops[j];
          const pulse = 0.72 + 0.28 * Math.sin(
            time * edge.speed + edge.phase + j * 1.7
          );

          p.x += loop.x * pulse * contraction;
          p.y += loop.y * (
            0.8 + 0.2 * Math.cos(time * 1.4 + j)
          ) * contraction;
          p.z += loop.z * (
            0.78 + 0.22 * Math.sin(time * 1.1 - j)
          ) * contraction;

          p.x += Math.sin(time * 3.2 + j * 2.1 + edge.phase) * 0.22 * contraction;
          p.y += Math.cos(time * 2.7 + j * 1.3) * 0.18 * contraction;
        }

        curvePoints[6].copy(end);
        curve.points = curvePoints;
        curve.curveType = "catmullrom";
        curve.tension = 0.54;

        const attribute = edge.geometry.attributes.position;

        for (let i = 0; i < pointsPerEdge; i++) {
          const p = curve.getPoint(i / (pointsPerEdge - 1));
          attribute.setXYZ(i, p.x, p.y, p.z);
        }

        attribute.needsUpdate = true;

        if (edge.ghostGeometry) {
          const ghostAttr = edge.ghostGeometry.attributes.position;
          for (let i = 0; i < pointsPerEdge; i++) {
            ghostAttr.setXYZ(
              i,
              attribute.getX(i),
              attribute.getY(i),
              attribute.getZ(i)
            );
          }
          ghostAttr.needsUpdate = true;
        }
      }

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2(10, 10);
      let hoveredNode = null;
      let openNode = null;
      let consultSlowed = false;
      let lastClientX = 0;
      let openPointerX = 0;
      let aimMoved = false;
      const wallCourses = [];
      const BRICK_W = 200;
      const BRICK_H = 69;
      const MORTAR = 6;
      const BRICK_FLOOR = 58;
      let untangleTimers = [];
      const holdPoint = new THREE.Vector3(0, 0.2, 0);
      const pull = document.getElementById("consultPull");
      const pullImg = document.getElementById("consultPullImg");
      const pullStands = document.getElementById("consultPullStands");
      const wall = document.getElementById("consultWall");
      const brickTip = document.getElementById("consultTip");
      let transitionStarted = false;
      let introSkipped = false;
      let transitionStart = 0;
      let downX = 0;
      let downY = 0;
      let frame = 0;

      function setHovered(node) {
        if (hoveredNode === node || transitionStarted) return;

        if (hoveredNode) {
          hoveredNode.hovered = false;
          hoveredNode.label.material.map = hoveredNode.normalTexture;
          hoveredNode.label.material.needsUpdate = true;
        }

        hoveredNode = node;

        if (hoveredNode) {
          hoveredNode.hovered = true;
          if (!container.classList.contains("consult-stage")) {
            hoveredNode.label.material.map = hoveredNode.invertedTexture;
            hoveredNode.label.material.needsUpdate = true;
          }
          container.classList.add("hovering");
          if (status) status.textContent = "FOCUSED";
        } else {
          container.classList.remove("hovering");
          if (status) status.textContent = "LIVE";
        }
      }

      function updatePointer(event) {
        const rect = renderer.domElement.getBoundingClientRect();
        lastClientX = event.clientX;
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        if (openNode && Math.abs(event.clientX - openPointerX) > 18) aimMoved = true;
        if (openNode && pull) placePull(event.clientX);
      }

      const fuzz = document.getElementById("heroFuzz");

      function showFuzz(event) {
        if (!fuzz || transitionStarted) return;
        fuzz.style.transform = "translate3d(" + event.clientX + "px," + event.clientY + "px,0)";
        fuzz.classList.add("is-on");
      }

      function hideFuzz() {
        if (fuzz) fuzz.classList.remove("is-on");
      }

      renderer.domElement.addEventListener("pointermove", event => {
        updatePointer(event);
        showFuzz(event);

        if (transitionStarted) return;

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickable, false);

        if (hits.length) {
          setHovered(nodes[hits[0].object.userData.nodeIndex]);
        } else {
          setHovered(null);
        }
      });

      renderer.domElement.addEventListener("pointerdown", event => {
        downX = event.clientX;
        downY = event.clientY;
      });

      function setConsultRadius() {
        const offset = camera.position.clone().sub(controls.target);
        if (offset.length() < 0.001) offset.set(0, 0, consultDistance);
        offset.setLength(consultDistance);
        camera.position.copy(controls.target).add(offset);
        controls.minDistance = consultDistance;
        controls.maxDistance = consultDistance;
      }

      function snapEdges(index) {
        edges.forEach(edge => {
          if (edge.gone || edge.snapping) return;
          if (edge.a === index || edge.b === index) {
            edge.snapping = true;
            edge.snap = 0;
          }
        });
      }

      function labelSrc(node) {
        const canvas = node.normalTexture && node.normalTexture.image;
        if (!canvas || !canvas.toDataURL) return "";
        return canvas.toDataURL("image/png");
      }

      function placePull(clientX) {
        if (!pull) return;
        const box = container.getBoundingClientRect();
        if (box.width < 1) return;
        const half = Math.max(pull.offsetWidth, 1) / 2;
        const margin = 10;
        const minCenter = (half + margin) / box.width;
        const maxCenter = 1 - minCenter;
        const across = (clientX - box.left) / box.width;
        const clamped = Math.max(minCenter, Math.min(maxCenter, across));
        pull.style.left = (clamped * 100) + "%";
      }

      function showPull(node) {
        if (!pull || !pullImg || !pullStands) return;
        pullImg.src = labelSrc(node);
        pullImg.alt = node.word;
        pullStands.textContent = node.stands;
        pull.classList.remove("is-pulling");
        pull.hidden = false;
        void pull.offsetWidth;
        placePull(lastClientX);
        pull.classList.add("is-pulling");
      }

      function hidePull() {
        if (pull) pull.hidden = true;
      }

      function releasePull() {
        if (openNode) {
          openNode.opened = false;
          openNode.pulling = false;
          if (openNode.pullTimer) clearTimeout(openNode.pullTimer);
          openNode = null;
        }
        aimMoved = false;
        hidePull();
      }

      const pullX = document.getElementById("consultPullX");
      if (pullX) {
        pullX.addEventListener("pointerdown", event => {
          event.stopPropagation();
          event.preventDefault();
        });
        pullX.addEventListener("click", event => {
          event.stopPropagation();
          event.preventDefault();
          releasePull();
        });
      }

      function courseSlotCount(course) {
        return course % 2 === 0 ? 3 : 2;
      }

      function layBrick(useAim, aimClientX) {
        let course = 0;
        while (wallCourses[course] && wallCourses[course].length >= courseSlotCount(course)) {
          course += 1;
        }
        if (!wallCourses[course]) wallCourses[course] = [];
        const count = courseSlotCount(course);
        const taken = new Set(wallCourses[course]);
        const open = [];
        for (let i = 0; i < count; i++) {
          if (!taken.has(i)) open.push(i);
        }
        let slot = open[Math.floor(Math.random() * open.length)];
        if (useAim && wall) {
          const rect = wall.getBoundingClientRect();
          const rowWidth = count * BRICK_W + (count - 1) * MORTAR;
          const origin = rect.left + (rect.width - rowWidth) / 2;
          const raw = Math.round((aimClientX - origin) / (BRICK_W + MORTAR));
          const clamped = Math.max(0, Math.min(count - 1, raw));
          slot = open[0];
          open.forEach(index => {
            if (Math.abs(index - clamped) < Math.abs(slot - clamped)) slot = index;
          });
        }
        wallCourses[course].push(slot);
        const rowWidth = count * BRICK_W + (count - 1) * MORTAR;
        const origin = ((wall ? wall.clientWidth : rowWidth) - rowWidth) / 2;
        return {
          left: origin + slot * (BRICK_W + MORTAR),
          bottom: BRICK_FLOOR + course * (BRICK_H + MORTAR)
        };
      }

      function placeBlock(node) {
        node.opened = false;
        node.placed = true;
        node.label.visible = false;
        const hit = clickable.indexOf(node.label);
        if (hit >= 0) clickable.splice(hit, 1);
        if (openNode === node) openNode = null;
        hidePull();
        consultDistanceTarget = 28;
        const useAim = aimMoved;
        aimMoved = false;
        if (!wall) return;
        const spot = layBrick(useAim, lastClientX);
        const block = document.createElement("span");
        block.className = "consult-brick";
        const img = document.createElement("img");
        img.alt = node.word;
        img.src = labelSrc(node);
        block.appendChild(img);
        block.style.left = spot.left + "px";
        block.style.bottom = spot.bottom + "px";
        block.setAttribute("aria-label", node.word + ". " + node.stands);
        block.addEventListener("click", event => {
          event.stopPropagation();
          if (!brickTip) return;
          brickTip.textContent = node.stands;
          brickTip.hidden = false;
          brickTip.style.left = spot.left + "px";
          brickTip.style.bottom = (spot.bottom + block.offsetHeight + 8) + "px";
        });
        block.addEventListener("pointerleave", () => {
          if (brickTip) brickTip.hidden = true;
        });
        wall.appendChild(block);
        notePlaced();
      }

      function clearUntangleTimers() {
        untangleTimers.forEach(id => clearTimeout(id));
        untangleTimers = [];
      }

      function untangleAll() {
        const cloud = document.querySelector(".consult-card--cloud");
        if (cloud && window.matchMedia("(max-width: 800px)").matches) {
          nodes.forEach(node => {
            if (node.placed) return;
            node.placed = true;
            node.label.visible = false;
            putPhoneCard(node.word, false);
          });
          cloud.classList.remove("is-stacking");
          cloud.classList.add("is-listed");
          revealUntangle();
          return;
        }
        revealUntangle();
        clearUntangleTimers();
        consultSlowed = true;
        motionScaleTarget = 0.1;
        hidePull();
        if (openNode) {
          openNode.opened = false;
          openNode.pulling = false;
          openNode = null;
        }
        nodes.filter(node => !node.placed).forEach((node, i) => {
          const id = setTimeout(() => {
            if (node.placed) return;
            aimMoved = false;
            snapEdges(node.index);
            placeBlock(node);
          }, i * 45);
          untangleTimers.push(id);
        });
      }

      function retangle() {
        const cloud = document.querySelector(".consult-card--cloud");
        if (cloud) {
          cloud.classList.remove("is-listed");
          cloud.classList.remove("is-stacking");
        }
        document.querySelectorAll(".consult-stack__card").forEach(card => {
          card.classList.remove("is-in");
          card.classList.remove("is-base");
          const note = card.querySelector(".consult-stack__note");
          if (note) note.hidden = true;
        });
        clearUntangleTimers();
        if (wall) wall.querySelectorAll(".consult-brick").forEach(block => block.remove());
        wallCourses.length = 0;
        if (brickTip) brickTip.hidden = true;
        hidePull();
        openNode = null;
        clickable.length = 0;
        nodes.forEach(node => {
          node.placed = false;
          node.opened = false;
          node.pulling = false;
          if (node.pullTimer) clearTimeout(node.pullTimer);
          node.label.visible = true;
          node.label.material.map = node.normalTexture;
          node.label.material.needsUpdate = true;
          clickable.push(node.label);
        });
        edges.forEach(edge => {
          edge.gone = false;
          edge.snapping = false;
          edge.snap = 0;
          edge.line.visible = true;
          edge.material.opacity = edge.opacity;
          if (edge.ghost) edge.ghost.visible = true;
          if (edge.ghostMaterial) edge.ghostMaterial.opacity = 0.28;
        });
        consultSlowed = false;
        motionScaleTarget = 1;
        consultDistanceTarget = 28;
        pulled = 0;
      }

      const untangleButton = document.getElementById("consultUntangle");
      const retangleButton = document.getElementById("consultRetangle");
      if (untangleButton) untangleButton.addEventListener("click", untangleAll);
      if (retangleButton) retangleButton.addEventListener("click", retangle);

      function revealUntangle() {
        const bar = document.getElementById("consultUntangleBar");
        if (!bar || bar.classList.contains("is-ready")) return;
        bar.classList.add("is-ready");
        const actions = bar.querySelector(".consult-untangle__actions");
        if (actions) actions.removeAttribute("aria-hidden");
      }

      let pulled = 0;

      function notePlaced() {
        pulled += 1;
        if (pulled >= 2) revealUntangle();
      }

      const prompt = document.getElementById("consultPrompt");
      if (prompt) {
        prompt.addEventListener("click", () => {
          if (window.matchMedia("(max-width: 800px)").matches) return;
          untangleAll();
        });
      }

      function phoneCard(word) {
        const stack = document.getElementById("consultStack");
        if (!stack) return null;
        return [...stack.querySelectorAll(".consult-stack__card")].find(item => item.querySelector(".consult-stack__face").textContent === word) || null;
      }

      function putPhoneCard(word, openNote) {
        const stack = document.getElementById("consultStack");
        const card = phoneCard(word);
        if (!stack || !card || card.classList.contains("is-in")) return;
        const hasBase = stack.querySelector(".consult-stack__card.is-in");
        card.classList.add("is-in");
        if (!hasBase) card.classList.add("is-base");
        const note = card.querySelector(".consult-stack__note");
        if (note) note.hidden = !openNote;
        stack.appendChild(card);
      }

      function showPhoneStack(node) {
        const cloud = document.querySelector(".consult-card--cloud");
        if (!cloud || !node || node.placed) return;
        cloud.classList.add("is-stacking");
        hidePull();
        node.placed = true;
        node.opened = false;
        node.label.visible = false;
        const hit = clickable.indexOf(node.label);
        if (hit >= 0) clickable.splice(hit, 1);
        snapEdges(node.index);
        putPhoneCard(node.word, true);
        notePlaced();
      }

      function onConsultPick(node) {
        if (node && window.matchMedia("(max-width: 800px)").matches) {
          showPhoneStack(node);
          return;
        }
        if (!consultSlowed) {
          consultSlowed = true;
          motionScaleTarget = 0.1;
          if (!node) return;
        }
        if (node && node.placed) return;
        if (openNode && (!node || node === openNode)) {
          placeBlock(openNode);
          return;
        }
        if (!node) return;
        if (openNode && openNode !== node) openNode.opened = false;
        node.opened = true;
        node.pulling = true;
        if (node.pullTimer) clearTimeout(node.pullTimer);
        node.pullTimer = setTimeout(() => {
          node.pulling = false;
        }, 420);
        openNode = node;
        aimMoved = false;
        openPointerX = lastClientX;
        snapEdges(node.index);
        showPull(node);
        consultDistanceTarget = 34;
      }

      renderer.domElement.addEventListener("pointerup", event => {
        if (container.classList.contains("consult-stage")) {
          const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
          if (moved > 7) return;
          updatePointer(event);
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(clickable, false);
          const selected = hits.length
            ? nodes[hits[0].object.userData.nodeIndex]
            : null;
          onConsultPick(selected);
          return;
        }
        if (transitionStarted) return;

        const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
        if (moved > 7) return;

        updatePointer(event);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickable, false);
        const selected = hits.length
          ? nodes[hits[0].object.userData.nodeIndex]
          : null;

        if (selected) {
          selected.label.material.map = selected.glitchTexture;
          selected.label.material.needsUpdate = true;
        }

        beginResolution(selected);
      });

      renderer.domElement.addEventListener("pointerleave", () => {
        setHovered(null);
        hideFuzz();
      });

      function beginResolution(selected) {
        transitionStarted = true;
        transitionStart = performance.now();
        controls.autoRotate = false;
        controls.enabled = false;
        if (hint) hint.classList.add("hidden");
        container.classList.remove("hovering");
        hideFuzz();
        if (status) status.textContent = "SETTLING";

        if (selected) selected.label.scale.multiplyScalar(1.35);
        if (flash) flash.classList.add("fire");
        container.classList.add("hero__graph--fading");

        nodes.forEach((node, index) => {
          const t = (index / Math.max(1, nodes.length - 1)) * primaryTMax;
          node.target = lissajousPoint(t);
        });

        const blackout = document.getElementById("blackout");

        function stillPlaying() {
          return !introSkipped;
        }

        /* Act 1 — black screen + Get Over It. */
        setTimeout(() => {
          if (!stillPlaying()) return;
          if (blackout) blackout.setAttribute("aria-hidden", "false");
          hero.classList.add("hero--punching");
          if (status) status.textContent = "PUNCH";
        }, 120);

        /* Act 2 — hold the black beat, then jitter out */
        setTimeout(() => {
          if (!stillPlaying()) return;
          hero.classList.add("hero--punch-out");
          if (status) status.textContent = "CLEARING";
        }, 3200);

        /* Act 3 — calm QUILT + soft Lissajous */
        setTimeout(() => {
          if (!stillPlaying()) return;
          hero.classList.remove("hero--punching");
          hero.classList.remove("hero--punch-out");
          if (blackout) blackout.setAttribute("aria-hidden", "true");
          if (heroCopy) heroCopy.setAttribute("aria-hidden", "false");
          hero.classList.add("hero--resolved");
          hero.classList.add("hero--calm");
          if (status) status.textContent = "CLEAR";
        }, 3900);
      }

      window.addEventListener("quilt:skip-intro", function () {
        introSkipped = true;
        transitionStarted = true;
        controls.autoRotate = false;
        controls.enabled = false;
        if (hint) hint.classList.add("hidden");
        if (status) status.textContent = "CLEAR";
      });

      const clock = new THREE.Clock();

      function smoothstep(x) {
        x = Math.max(0, Math.min(1, x));
        return x * x * (3 - 2 * x);
      }

      function animate() {
        requestAnimationFrame(animate);

        const delta = Math.min(clock.getDelta(), 0.05);
        const onConsult = container.classList.contains("consult-stage");
        if (onConsult) {
          motionScale += (motionScaleTarget - motionScale) * Math.min(1, delta * 2.2);
          consultDistance += (consultDistanceTarget - consultDistance) * Math.min(1, delta * 2.4);
        }
        motionTime += delta * (onConsult ? motionScale : 1);
        blinkTime += delta;
        const time = motionTime;
        frame++;

        let transition = 0;
        let eased = 0;

        if (transitionStarted) {
          transition = Math.min(1, (performance.now() - transitionStart) / 1250);
          eased = smoothstep(transition);
        }

        const squished = false;
        if (squished !== stackMode) {
          stackMode = squished;
          if (!stackMode) fitConsultCamera();
        }
        edgeGroup.visible = !squished;
        particleGroup.visible = !squished;
        cage.visible = !squished;
        if (squished) {
          controls.autoRotate = false;
          graph.rotation.set(0, 0, 0);
          graph.scale.set(1, 1, 1);
        } else if (onConsult && !transitionStarted) {
          controls.autoRotate = true;
        }

        const spin = onConsult ? motionScale : 1;
        const yaw = onConsult ? 0.0005 : 0.00125;
        if (!squished) {
          graph.rotation.y += (transitionStarted ? 0.0004 : yaw) * spin;
          graph.rotation.x =
            Math.sin(time * 0.34) * (onConsult ? 0.026 : 0.065) * (1 - eased);
          graph.rotation.z =
            Math.cos(time * 0.27) * (onConsult ? 0.018 : 0.045) * (1 - eased);
        }

        const globalJolt =
          !transitionStarted && Math.sin(time * 8.2) > 0.985
            ? Math.sin(time * 130) * 0.075
            : 0;

        nodes.forEach((node, index) => {
          if (node.placed || (node.opened && !node.pulling)) {
            node.label.visible = false;
            return;
          }
          node.label.visible = true;
          const phase = node.phase;

          if (squished && !node.opened) {
            const count = nodes.length;
            const span = 20;
            const peek = 0.4;
            const cardH = span / (1 + (count - 1) * peek);
            const step = cardH * peek;
            const y = 12.4 - cardH / 2 - index * step;
            node.current.set(0, y, index * 0.04);
            node.label.position.copy(node.current);
            const nativeH = node.labelWidth * 0.344;
            const fit = cardH / nativeH;
            const hover = node.hovered ? 1.06 : 1;
            node.label.scale.lerp(
              new THREE.Vector3(node.labelWidth * fit * hover, nativeH * fit * hover, 1),
              0.25
            );
            const wordOpacity = node.hovered ? 0.88 : 0.5;
            node.label.material.opacity = wordOpacity * (1 - eased);
            return;
          }

          const drift = onConsult ? 0.4 : 1;
          const targetX =
            node.base.x +
            (Math.sin(time * node.speed * 1.7 + phase) * node.amplitude +
            Math.sin(time * 4.7 + index) * 0.07) * drift;

          const targetY =
            node.base.y +
            (Math.cos(time * node.speed * 1.35 + phase * 0.7) * node.amplitude * 0.68 +
            Math.cos(time * 5.1 + index) * 0.05) * drift;

          const targetZ =
            node.base.z +
            Math.sin(time * node.speed * 1.15 - phase) * node.amplitude * 0.85 * drift;

          const chaoticPosition = new THREE.Vector3(
            targetX + globalJolt * ((index % 3) - 1),
            targetY - globalJolt * ((index % 2) ? 1 : -1),
            targetZ
          );

          if (transitionStarted && node.target) {
            node.current.copy(chaoticPosition).lerp(node.target, eased);
          } else {
            node.current.copy(chaoticPosition);
          }

          if (onConsult && node.opened) {
            node.current.lerp(holdPoint, Math.min(1, delta * 3.5));
          }

          if (node.pulling) {
            const jitter = 0.14;
            node.label.position.copy(node.current);
            node.label.position.x += (Math.random() - 0.5) * jitter;
            node.label.position.y += (Math.random() - 0.5) * jitter;
            node.label.position.z += (Math.random() - 0.5) * jitter;
            const pulse = 0.82 + Math.sin(blinkTime * 22) * 0.06;
            node.label.scale.lerp(
              new THREE.Vector3(
                node.labelWidth * pulse,
                node.labelWidth * 0.344 * pulse,
                1
              ),
              0.35
            );
            if (Math.random() > 0.45) {
              node.label.material.map =
                Math.random() > 0.45 ? node.glitchTexture : node.invertedTexture;
              node.label.material.needsUpdate = true;
            }
          } else if (node.hovered && !transitionStarted && !onConsult) {
            const jitter = 0.05 + Math.abs(Math.sin(blinkTime * 42 + phase)) * 0.11;
            node.label.position.copy(node.current);
            node.label.position.x += (Math.random() - 0.5) * jitter;
            node.label.position.y += (Math.random() - 0.5) * jitter;
            node.label.position.z += (Math.random() - 0.5) * jitter;

            const pulse = 1.22 + Math.sin(blinkTime * 13) * 0.06;
            node.label.scale.lerp(
              new THREE.Vector3(
                node.labelWidth * pulse,
                node.labelWidth * 0.344 * pulse,
                1
              ),
              0.28
            );

            if (Math.random() > 0.88) {
              node.label.material.map =
                Math.random() > 0.4 ? node.glitchTexture : node.invertedTexture;
              node.label.material.needsUpdate = true;
            }
          } else if (node.hovered && onConsult && !transitionStarted) {
            const twitch = 0.012;
            node.label.position.copy(node.current);
            node.label.position.x += Math.sin(blinkTime * 7 + phase) * twitch;
            node.label.position.y += Math.cos(blinkTime * 6 + phase) * twitch;
            node.label.scale.lerp(
              new THREE.Vector3(
                node.labelWidth * 1.03,
                node.labelWidth * 0.344 * 1.03,
                1
              ),
              0.12
            );
          } else {
            node.label.position.copy(node.current);
            const openedBoost = node.opened ? 1.45 : 1;
            node.label.scale.lerp(
              new THREE.Vector3(
                node.labelWidth * openedBoost * (1 - eased * 0.82),
                node.labelWidth * 0.344 * openedBoost * (1 - eased * 0.82),
                1
              ),
              transitionStarted ? 0.2 : 0.13
            );

            if (!transitionStarted && node.label.material.map !== node.normalTexture) {
              node.label.material.map = node.normalTexture;
              node.label.material.needsUpdate = true;
            }
          }

          const wordOpacity = node.hovered ? 0.88 : 0.5;
          node.label.material.opacity = wordOpacity * (1 - eased);
        });

        const drawEdges = frame % 2 === 0 || transitionStarted;
        edges.forEach(edge => {
          if (edge.gone) return;
          if (edge.snapping) {
            edge.snap = Math.min(1, edge.snap + delta * 2.4);
          } else if (!drawEdges) {
            return;
          }
          const whip = edge.snapping ? 1 + edge.snap * 3 : 1;
          const fade = edge.snapping ? 1 - edge.snap : 1;
          updateEdge(edge, time, (1 - eased * 0.97) * whip);
          if (edge.snapping) {
            edge.material.opacity = edge.opacity * fade;
            if (edge.ghostMaterial) {
              edge.ghostMaterial.opacity = 0.28 * fade;
              edge.ghost.visible = fade > 0.04;
            }
            if (edge.snap >= 1) {
              edge.gone = true;
              edge.line.visible = false;
              if (edge.ghost) edge.ghost.visible = false;
            }
          } else if (edge.coral && !transitionStarted) {
            if (onConsult) {
              const glow = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(time * 1.1 + edge.phase));
              edge.material.color.setHex(CORAL);
              edge.material.opacity = edge.opacity * glow;
              if (edge.ghostMaterial) {
                edge.ghostMaterial.color.setHex(CORAL);
                edge.ghostMaterial.opacity = 0.16 * glow;
                edge.ghost.visible = true;
              }
            } else {
              const on = Math.sin(time * 7.2 + edge.phase) > 0;
              edge.material.color.setHex(on ? CORAL : edge.grayColor);
              edge.material.opacity = on ? edge.opacity : edge.opacity * 0.45;
              if (edge.ghostMaterial) {
                edge.ghostMaterial.color.setHex(CORAL);
                edge.ghostMaterial.opacity = on ? 0.32 : 0.05;
                edge.ghost.visible = on;
              }
            }
          } else {
            edge.material.opacity = edge.opacity * (1 - eased);
            if (edge.ghostMaterial) {
              edge.ghostMaterial.opacity = 0.28 * (1 - eased);
            }
          }
        });

        cage.rotation.y -= 0.0007;
        cage.rotation.x += 0.0003;
        cage.material.opacity = 0.035 * (1 - eased);

        const dustAttribute = dustGeometry.attributes.position;

        for (let i = 0; i < dustCount; i++) {
          const ix = i * 3;
          const wave = time * 0.22 + i * 0.011;

          dustAttribute.array[ix] =
            dustBase[ix] + Math.sin(wave * 2.2) * 0.22 * (1 - eased);
          dustAttribute.array[ix + 1] =
            dustBase[ix + 1] + Math.cos(wave * 1.7) * 0.2 * (1 - eased);
          dustAttribute.array[ix + 2] =
            dustBase[ix + 2] + Math.sin(wave * 1.3) * 0.19 * (1 - eased);
        }

        if (frame % 3 === 0) dustAttribute.needsUpdate = true;
        dustMaterial.opacity = 0.28 * (1 - eased * 0.82);

        if (transitionStarted) {
          camera.position.x += (0 - camera.position.x) * 0.018;
          camera.position.y += (0.2 - camera.position.y) * 0.018;
          camera.position.z += (26 - camera.position.z) * 0.018;
          camera.lookAt(0, 0, 0);
        } else {
          if (onConsult) {
            setConsultRadius();
            controls.autoRotateSpeed = 0.2 * motionScale;
          }
          controls.update();
        }

        renderer.render(scene, camera);
      }

      function onResize() {
        const { width, height } = viewportSize();

        camera.aspect = width / height;
        camera.fov = container.classList.contains("consult-stage") ? 52 : (width < 680 ? 62 : 52);
        camera.updateProjectionMatrix();
        fitConsultCamera();

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height);
      }

      window.addEventListener("resize", onResize);
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(onResize).observe(hero);
      }
      onResize();
      animate();
    })();
