/* #############################################################
   Chapter 8l: Full Bike Smulation + background: RaceTrack

   Topics:
   - Rolling Motion = Linear + Rotational Motion
   - Controlled by Linear
   #############################################################
*/

// =============================================================
// SHADER
// =============================================================
class Shader {
    constructor(options = {}) {
        this.vertexShaderSource = options.vertexShaderSource;
        this.fragmentShaderSource = options.fragmentShaderSource;

        this.program = null;
        this.attributes = options.attributes ?? {};
        this.uniforms = options.uniforms ?? {};
    }

    createShader(gl, type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if(gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

        console.error("Shader Compilation Error:", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }

    createProgram(gl, vertexShader, fragmentShader) {
        const program = gl.createProgram();
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);

        if(gl.getProgramParameter(program, gl.LINK_STATUS)) return program;

        console.error("Program Linking Error:", gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    }

    init(gl) {
        const vertexShader = this.createShader(gl, gl.VERTEX_SHADER, this.vertexShaderSource);
        if(!vertexShader) {
            return;
        }

        const fragmentShader = this.createShader(gl, gl.FRAGMENT_SHADER, this.fragmentShaderSource);
        if(!fragmentShader) {
            gl.deleteShader(vertexShader);
            return;
        }

        this.program = this.createProgram(gl, vertexShader, fragmentShader);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        if(!this.program) return;

        // save attribute locations
        for (const attribute of Object.values(this.attributes)) {
            attribute.location = gl.getAttribLocation(this.program, attribute.variable);
        }

        // save uniform locations
        for (const uniform of Object.values(this.uniforms)) {
            uniform.location = gl.getUniformLocation(this.program, uniform.variable);
        }
    }

    setUniform(gl, key, value) {
        const uniform = this.uniforms[key];

        if (!uniform || uniform.location === null) return;

        switch (uniform.type) {
            case "float":
                gl.uniform1f(uniform.location, value);
                break;

            case "int": 
                gl.uniform1i(uniform.location, value);
                break;

            case "vec2":
                gl.uniform2fv(uniform.location, value);
                break;

            case "vec3":
                gl.uniform3fv(uniform.location, value);
                break;

            case "vec4":
                gl.uniform4fv(uniform.location, value);
                break;

            case "mat3":
                gl.uniformMatrix3fv(uniform.location, false, value);
                break;

            case "mat4":
                gl.uniformMatrix4fv(uniform.location, false, value);
                break;

            case "sampler2D":
                gl.uniform1i(uniform.location, value);
                break;
        }
    }
}

// =============================================================
// TEXTURE
// =============================================================
class Texture {
    constructor(options) {
        // file path
        this.filePath = options.filePath;
        // Texture wrapping state
        this.wrapS = options.wrapS ?? "REPEAT";
        this.wrapT = options.wrapT ?? "REPEAT";
        // Texture filtering state
        this.minFilter = options.minFilter ?? "LINEAR";
        this.magFilter = options.magFilter ?? "LINEAR";
        // gpu resources
        this.handle = null;
        this.image = null;
        this.loaded = false;
    }

    bind(gl, textureUnit = 0) {
        // bind texture
        gl.activeTexture(gl.TEXTURE0 + textureUnit);
        gl.bindTexture(gl.TEXTURE_2D, this.handle);
        // Set wrapping
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[this.wrapS]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[this.wrapT]);
        // Set Filtering
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl[this.minFilter]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[this.magFilter]);
    }

    init(gl) {
        this.handle = gl.createTexture();

        gl.bindTexture(gl.TEXTURE_2D, this.handle);

        // Temporary cyan pixel while the image loads.
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array([82, 161, 171, 255])
        );

        this.image = new Image();

        this.image.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, this.handle);

            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                this.image
            );

            // Generate mipmap levels from the loaded texture
            gl.generateMipmap(gl.TEXTURE_2D);

            this.loaded = true;
            console.log("Texture loaded:", this.filePath);
        };

        this.image.onerror = () => {
            console.error("Could not load texture image:", this.filePath);
        };

        this.image.src = this.filePath;
    }
}

// =============================================================
// CAMERA
// =============================================================
class Camera {
    // Camera bounds
    width = 0;
    height = 0;

    // Camera Position
    positionX = -300;
    positionY = -200;
    // Camera Zoom
    zoom = 1.0;
    // Speed
    panSpeed = 10;
    zoomSpeed = 0.1;

    // Control state
    state = {
        panUp: false,
        panDown: false,
        panLeft: false,
        panRight: false,
        zoomIn: false,
        zoomOut: false
    };

    // View Matrix
    viewMatrix = mat3.create();
    // Projection matrix
    projectionMatrix = mat3.create();

    // FUNCTIONs
    update(gl) {
        // Match the camera's viewing region
        this.width = gl.canvas.width;
        this.height = gl.canvas.height;
        // Update according to camers states
        if(this.state.panUp) this.positionY += this.panSpeed;
        if(this.state.panDown) this.positionY -= this.panSpeed;
        if(this.state.panLeft) this.positionX -= this.panSpeed;
        if(this.state.panRight) this.positionX += this.panSpeed;
        if(this.state.zoomIn) this.zoom += this.zoomSpeed;
        if(this.state.zoomOut) this.zoom = Math.max(0.1, this.zoom - this.zoomSpeed);
        // update camera matrices
        this.updateViewMatrix(gl);
        this.updateProjectionMatrix(gl);
    }
    updateViewMatrix(gl) {
        // create View matrix
        const matrix = mat3.create();
        mat3.fromTranslation(matrix, [-this.positionX, -this.positionY]);
        mat3.scale(matrix, matrix, [this.zoom, this.zoom]);
        this.viewMatrix = matrix;
    }
    updateProjectionMatrix(gl) {
        // Camera bounds
        this.width = gl.canvas.width;
        this.height = gl.canvas.height;

        // Create projection matrix
        this.projectionMatrix = mat3.fromValues(
            2 / this.width,  0,                  0,
            0,               2 / this.height,    0,
            -1,              -1,                 1,
        );
    }
}

// =============================================================
// TRANSFORM
// =============================================================
class Transform {
    constructor(options = {}) {
        // Translation
        this.translation = {
            x: options.translation?.x ?? 0,
            y: options.translation?.y ?? 0
        };

        // Rotation (degrees)
        this.rotation = {
            angle: options.rotation?.angle ?? 0
        };

        // Scale
        this.scale = {
            x: options.scale?.x ?? 1.0,
            y: options.scale?.y ?? 1.0
        };

        // Model
        this.modelMatrix = mat3.create();
        this.updateModelMatrix();
    }

    updateModelMatrix() {
        const matrix = mat3.create();
        mat3.translate(matrix, matrix, [this.translation.x,this.translation.y]);
        mat3.rotate(matrix, matrix, this.rotation.angle * Math.PI / 180);
        mat3.scale(matrix, matrix, [this.scale.x, this.scale.y]);
        this.modelMatrix = matrix;
    }
}

// =============================================================
// MESH
// =============================================================
class MeshObject {
    constructor(options = {}) {
        // info
        this.name = options.name ?? "mesh";
        this.enabled = options.enabled ?? true;
        this.renderOrder = options.renderOrder ?? 0;
        
        // CPU Data
        this.vertexData = options.vertexData;
        this.indexData = options.indexData ?? null;
        this.dataUsage = options.dataUsage ?? "STATIC_DRAW";
        this.vertexBufferLayout = options.vertexBufferLayout ?? [];

        // Transforms
        this.transform = new Transform(options.transform);
        // UV Transforms
        this.uvTransform = options.uvTransform ?? { uvOffset: [0.0,0.0], uvScale: [1.0,1.0]};
        // Uniforms
        this.uniforms = options.uniforms ?? {};

        // GPU Data
        this.shader = options.shader;
        this.texture = options.texture;
        this.drawMode = options.drawMode ?? "TRIANGLES";
        this.drawCount = options.drawCount ?? 0;
        this.drawOffset = options.drawOffset ?? 0;
        this.drawType = options.drawType ?? "UNSIGNED_SHORT";

        // GPU Resources
        this.vao = null;
        this.vbo = null;
        this.ibo = null;
    }

    init(gl) {
        // Vertex Buffer
        this.vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.vertexData, gl[this.dataUsage]);

        // Vertex Array
        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);

        // Vertex Buffer Layout
        for(const layout of this.vertexBufferLayout) {
            const attribute = this.shader.attributes[layout.attribute];
            const location = attribute.location;
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, layout.size, gl[layout.type], layout.normalized, layout.stride, layout.offset);
        }

        // Index Buffer
        if(this.indexData) {
            this.ibo = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indexData, gl.STATIC_DRAW);
            // also set draw count to index counts
            this.drawCount = this.indexData.length;
        }

        // Draw Configuration
        this.drawMode = gl[this.drawMode];
        this.drawType = gl[this.drawType];
    }

    updateVertexData(gl, data) {
        this.vertexData = data;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    }

    setupShader(gl) {
        gl.useProgram(this.shader.program);

        // Model Matrix Uniform
        this.shader.setUniform(gl, "modelMatrix", this.transform.modelMatrix);

        // Other uniforms
        for (const [key, value] of Object.entries(this.uniforms)) {
            this.shader.setUniform(gl, key, value);
        }
    }

    setupTexture(gl) {
        if (!this.texture) return;

        this.texture.bind(gl, 0);
        // set texture
        this.shader.setUniform(gl, "texture", 0);
        // set uv scale and offset
        this.shader.setUniform(gl, "uvOffset", this.uvTransform.uvOffset);
        this.shader.setUniform(gl, "uvScale", this.uvTransform.uvScale);
    }

    draw(gl) {
        // Update Model Matrix
        this.transform.updateModelMatrix();
        // Setup shader and uniforms
        this.setupShader(gl);
        // Bind Texture
        this.setupTexture(gl);
        // Vertex Array
        gl.bindVertexArray(this.vao);
        // Draw Call
        if(this.indexData) {
            gl.drawElements(this.drawMode, this.drawCount, this.drawType, this.drawOffset);
        }  
        else {
            gl.drawArrays(this.drawMode, this.drawOffset, this.drawCount);
        }   
    }
}

// =============================================================
// RENDER SYSTEM
// =============================================================
class RenderSystem {
    constructor(options = {}) {
        this.canvas = null;
        this.gl = null;
        this.clearColor = [];
        this.shaders = {};
        this.textures = {};
        this.meshObjects = {};
        this.camera = new Camera();
        this.commonUniforms = {
            projectionMatrix: null,
            viewMatrix: null
        };
    }

    initWebgl() {
        this.canvas = document.querySelector("#c");
        if(!this.canvas) {
            console.error("Canvas element not found");
            return;
        }

        this.gl = this.canvas.getContext("webgl2");
        if(!this.gl) {
            console.error("WebGL2 is not supported by this browser");
            return;
        }
    }

    resizeCanvasToDisplaySize(multiplier = 1) {
        const width = (this.canvas.clientWidth * multiplier) | 0;
        const height = (this.canvas.clientHeight * multiplier) | 0;

        if(this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
    }

    addShader(name, shader) {
        this.shaders[name] = shader;
    }

    getShader(name) {
        return this.shaders[name];
    }

    addTexture(name, texture) {
        this.textures[name] = texture;
    }

    getTexture(name) {
        return this.textures[name];
    }

    addMeshObject(name, meshObject) {
        meshObject.name = name;
        this.meshObjects[name] = meshObject;
    }

    getMeshObject(name) {
        return this.meshObjects[name];
    }

    sortMeshes() {
        this.meshObjects = Object.fromEntries(
            Object.entries(this.meshObjects)
                .sort(([, a], [, b]) => a.renderOrder - b.renderOrder)
        );
    }

    setClearColor(r,g,b,a){
        this.clearColor = [r,g,b,a];
    }

    init() {
        // webgl
        this.initWebgl();
        const gl = this.gl;
        // Blending
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        
        // shaders
        for(const shader of Object.values(this.shaders)) {
            shader.init(gl);
        }
        // textures
        for(const texture of Object.values(this.textures)) {
            texture.init(gl);
        }
        // meshes
        for(const meshObject of Object.values(this.meshObjects)) {
            meshObject.init(gl);
        }
        // sort meshes
        this.sortMeshes();
    }

    update() {
        const gl = this.gl;
        // resize canvas
        this.resizeCanvasToDisplaySize();
        // update camera
        this.camera.update(gl);
    }

    render() {
        const gl = this.gl;
        // viewport
        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

        // Background
        gl.clearColor(this.clearColor[0],this.clearColor[1],this.clearColor[2],this.clearColor[3]);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // set common uniforms
        this.commonUniforms["projectionMatrix"] = this.camera.projectionMatrix;
        this.commonUniforms["viewMatrix"] = this.camera.viewMatrix;

        // apply common uniforms to shaders
        for(const shader of Object.values(this.shaders)){
            gl.useProgram(shader.program);

            for (const [key, value] of Object.entries(this.commonUniforms)) {
                shader.setUniform(gl, key, value);
            }
        }
        
        // render meshes
        for(const meshObject of Object.values(this.meshObjects)){
            if(meshObject.enabled){
                meshObject.draw(gl);
            }
        }  
    }
}

// =============================================================
// PHYSICS VECTOR
// =============================================================
class PhysicsVector {
    constructor(options = {}) {
        this.x = options.x ?? 0;
        this.y = options.y ?? 0;
    }

    set(x, y) {
        this.x = x;
        this.y = y;
    }

    // Angle -----------------
    get angle() {
        return Math.atan2(this.y, this.x) * 180 / Math.PI;
    }

    set angle(value) {
        const magnitude = this.magnitude;
        const radians = value * Math.PI / 180;

        this.x = magnitude * Math.cos(radians);
        this.y = magnitude * Math.sin(radians);
    }

    // Magnitude -------------
    get magnitude() {
        return Math.hypot(this.x, this.y);
    }

    set magnitude(value) {
        const currentMagnitude = this.magnitude;

        if (currentMagnitude === 0) {
            this.x = value; // default
            this.y = 0;
            return;
        }

        const scale = value / currentMagnitude;
        this.x *= scale;
        this.y *= scale;
    }

    // vector operations ------
    add(vector) {
        this.x += vector.x;
        this.y += vector.y;
        return this;
    }

    subtract(vector) {
        this.x -= vector.x;
        this.y -= vector.y;
        return this;
    }

    multiplyScalar(value) {
        this.x *= value;
        this.y *= value;
        return this;
    }

    normalize() {
        const magnitude = this.magnitude;
        if (magnitude > 0) {
            this.x /= magnitude;
            this.y /= magnitude;
        }
        return this;
    }

    // copy ------------------
    copy(vector) {
        this.x = vector.x;
        this.y = vector.y;
        return this;
    }
}

// =============================================================
// PHYSICS OBJECT
// =============================================================
class PhysicsObject {
    constructor(options = {}) {
        // Info
        this.name = options.name ?? "physicsObject";
        // Linear Motion
        this.position = new PhysicsVector(options.position);
        this.velocity = new PhysicsVector(options.velocity);
        this.acceleration = new PhysicsVector(options.acceleration);
        // Angular motion
        this.angle = options.angle ?? 0;
        this.angularVelocity = options.angularVelocity ?? 0;
        this.angularAcceleration = options.angularAcceleration ?? 0;

        // Initial Linear Values
        this.initialPosition = new PhysicsVector(options.position);
        this.initialVelocity = new PhysicsVector(options.velocity);
        this.initialAcceleration = new PhysicsVector(options.acceleration);
        // Initial Angular Values
        this.initialAngle = this.angle;
        this.initialAngularVelocity = this.angularVelocity;
        this.initialAngularAcceleration = this.angularAcceleration;
    }

    init() {

    }

    update(deltaTime) {
        // Linear----------
        // d(velocity)
        const vx = this.acceleration.x * deltaTime;
        const vy = this.acceleration.y * deltaTime;
        // velocity
        this.velocity.x += vx;
        this.velocity.y += vy;
        // displacements
        const dx = this.velocity.x * deltaTime;
        const dy = this.velocity.y * deltaTime;
        // position
        this.position.x += dx;
        this.position.y += dy;

        // Angular-----------
        // d(angularVelocity)
        const vr = this.angularAcceleration * deltaTime;
        // angular velocity
        this.angularVelocity += vr;
        // angular Displacement
        const dr = this.angularVelocity * deltaTime;
        // angle
        this.angle += dr;
    }

    reset() {
        // Restore initial physics values
        this.position.copy(this.initialPosition);
        this.velocity.copy(this.initialVelocity);
        this.acceleration.copy(this.initialAcceleration);
        this.angularVelocity = this.initialAngularVelocity;
        this.angle = this.initialAngle;
        this.angularAcceleration = this.initialAngularAcceleration;
    }
}

// =============================================================
// PHYSICS SYSTEM
// =============================================================
class PhysicsSystem {
    constructor(options) {
        // physics objects
        this.physicsObjects = {};

        // for debugging rendering
        this.debugRender = true;
        this.debugMeshes = {};
        this.renderSystem = options.renderSystem;
    }

    addPhysicsObject(name, physicsObject) {
        physicsObject.name = name;
        this.physicsObjects[name] = physicsObject;
    }

    getPhysicsObject(name) {
        return this.physicsObjects[name];
    }

    init() {
        // update all physics Objects
        for(const physicsObject of Object.values(this.physicsObjects)){
            // init physicsObject
            physicsObject.init();
            // add debug meshes for physicObject
            this.addDebugMeshes(physicsObject);
        }  
    }

    update(deltaTime) {
        for(const physicsObject of Object.values(this.physicsObjects)){
            // update all physics Objects
            physicsObject.update(deltaTime);
            // update all debug meshes of physicsObject
            if(this.debugRender){
                this.updateDebugMeshes(physicsObject);
            }
        }  
    }

    reset() {
        // reset all physics Objects
        for(const physicsObject of Object.values(this.physicsObjects)){
            physicsObject.reset();
        }  
    }

    // =============================================================
    // DEBUG RENDERING
    // =============================================================
    
    addDebugMeshes(physicsObject) {
        const name = physicsObject.name;

        this.debugMeshes[name] = {
            positionMarker: this.createPositionMarkerMesh(
                `${name}_positionMarker`,
                {
                    color: [0.0, 0.0, 0.0, 1.0]     // Black
                }
            ),

            velocityArrow: this.createVectorArrowMesh(
                `${name}_velocityArrow`,
                {
                    color: [1.0, 0.0, 0.0, 1.0]     // Red
                }
            ),

            accelerationArrow: this.createVectorArrowMesh(
                `${name}_accelerationArrow`,
                {
                    color: [0.0, 0.0, 1.0, 1.0]     // Blue
                }
            )
        };

        this.updateDebugMesh(name, physicsObject);
    }

    createPositionMarkerMesh(name, options = {}) {
        const size = options.size ?? 10;

        const vertices = new Float32Array([
            // Horizontal line
            -size, 0,
             size, 0,

            // Vertical line
             0, -size,
             0,  size
        ]);

        const marker = new MeshObject({
            enabled: true,
            renderOrder: 99,

            shader: this.renderSystem.getShader("basicShader"),

            vertexData: vertices,

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 2 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0
                }
            ],

            transform: {
                translation: { x: 0, y: 0 },
                rotation: { angle: 0 },
                scale: { x: 1, y: 1 }
            },

            uniforms: {
                color: options.color ?? [0.0, 0.0, 0.0, 1.0]
            },

            drawMode: "LINES",
            drawCount: 4
        });

        this.renderSystem.addMeshObject(name, marker);

        return marker;
    }

    createVectorArrowMesh(name, options = {}) {
        const length = options.length ?? 100;
        const headLength = options.headLength ?? 18;
        const headWidth = options.headWidth ?? 9;

        const vertices = new Float32Array([
            // Arrow shaft
            0, 0,
            length, 0,

            // Upper arrowhead
            length, 0,
            length - headLength, headWidth,

            // Lower arrowhead
            length, 0,
            length - headLength, -headWidth
        ]);

        const arrow = new MeshObject({
            enabled: true,
            renderOrder: 99,

            shader: this.renderSystem.getShader("basicShader"),

            vertexData: vertices,

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 2 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0
                }
            ],

            transform: {
                translation: { x: 0, y: 0 },
                rotation: { angle: 0 },
                scale: { x: 1, y: 1 }
            },

            uniforms: {
                color: options.color ?? [1.0, 0.0, 0.0, 1.0]
            },

            drawMode: "LINES",
            drawCount: 6
        });

        this.renderSystem.addMeshObject(name, arrow);

        return arrow;
    }

    updateDebugMeshes() {
        for (const [name, physicsObject] of Object.entries(this.physicsObjects)) {
            this.updateDebugMesh(name, physicsObject);
        }
    }

    updateDebugMesh(name, physicsObject) {
        const debugMeshes = this.debugMeshes[name];

        if (!debugMeshes) return;

        const { positionMarker, velocityArrow, accelerationArrow } = debugMeshes;

        // Position Marker
        positionMarker.transform.translation.x = physicsObject.position.x;
        positionMarker.transform.translation.y = physicsObject.position.y;

        // Velocity Arrow
        this.updateDebugArrow(velocityArrow, physicsObject.position, physicsObject.velocity);
        this.updateDebugArrow(accelerationArrow, physicsObject.position, physicsObject.acceleration);
    }

    updateDebugArrow(arrow, position, vector) {
        const x = vector.x;
        const y = vector.y;
        const magnitude = vector.magnitude;
        const angle = vector.angle;

        // Position
        arrow.transform.translation.x = position.x;
        arrow.transform.translation.y = position.y;

        // Direction
        if (magnitude > 0) {
            arrow.transform.rotation.angle = angle;
        }

        // Magnitude
        arrow.transform.scale.x = magnitude / 100;

        // Visibility
        arrow.enabled = magnitude > 0;
    }

    setDebugRender(debugRender) {
        this.debugRender = debugRender;
        for (const [name, debugMeshes] of Object.entries(this.debugMeshes)) {
            debugMeshes.positionMarker.enabled = debugRender;
            debugMeshes.velocityArrow.enabled = debugRender;
        }
    }
}

// =============================================================
// GUI
// =============================================================
class GUI {
    constructor(options = {}) {
        this.clock = options.clock;
        this.sceneSystem = options.sceneSystem;
        this.renderSystem = options.renderSystem;
        this.physicsSystem = options.physicsSystem;
        this.gui = new lil.GUI();
        this.state = {};
        this.createGUIClock();
        this.createGUIFolder();
        this.onUpdateGUI();
    }

    createGUIClock() {
        // Elapsed time display
        this.clock.timerDisplay = "0.00 s";

        const clockFolder = this.gui.addFolder("Clock");
        clockFolder.add(this.clock, "play");
        clockFolder.add(this.clock, "pause");
        clockFolder.add({
            reset: () => {
                this.clock.reset();
                this.physicsSystem.reset();
                this.onResetGUI();
            }
        }, "reset");

        const timerController = clockFolder.add(this.clock, "timerDisplay").name("Elapsed Time");
        timerController.listen();
    }

    createGUIFolder() {
        const physicsFolder = this.gui.addFolder("Physics");
        physicsFolder.add(this.physicsSystem, "debugRender").name("Debug Render").onChange((value) => {
            this.physicsSystem.setDebugRender(value);
        });

        const bikeRearWheelPhysics = this.physicsSystem.getPhysicsObject("bikeRearWheelPhysics");
        const bikeRearWheelPhysicsFolder = this.gui.addFolder("bikeRearWheelPhysics");
        bikeRearWheelPhysicsFolder.add(bikeRearWheelPhysics.position, "x", -1000, 1000).name("positionX");
        bikeRearWheelPhysicsFolder.add(bikeRearWheelPhysics.position, "y", -1000, 1000).name("positionY");
        bikeRearWheelPhysicsFolder.add(this.sceneSystem.state, "bikePickupAcceleration", 0, 2000).name("bikePickup Acc.");
        bikeRearWheelPhysicsFolder.add(this.sceneSystem.state, "bikeBreakAcceleration", 0, 2000).name("bikeBreak Acc.");
    }

    onUpdateGUI() {
        
    }

    onResetGUI() {
        this.gui.controllersRecursive().forEach(controller => {
            controller.updateDisplay();
        });
    }
}

class KeyControls {
    constructor(options = {}) {
        this.sceneSystem = options.sceneSystem;
        this.renderSystem = options.renderSystem;
        this.createKeyEvents();
    }

    createKeyEvents() {
        window.addEventListener("keydown", event => {
            switch(event.key) {
                case "ArrowUp":
                    this.renderSystem.camera.state.panUp = true;
                    break;
                case "ArrowLeft":
                    this.renderSystem.camera.state.panLeft = true;
                    break;
                case "ArrowDown":
                    this.renderSystem.camera.state.panDown = true;
                    break;
                case "ArrowRight":
                    this.renderSystem.camera.state.panRight = true;
                    break;
                case "+":
                case "=":
                    this.renderSystem.camera.state.zoomIn = true;
                    break;
                case "-":
                case "_":
                    this.renderSystem.camera.state.zoomOut = true;
                    break;
                case "A":
                case "a":
                    this.sceneSystem.state.bikeSpeedDown = true;
                    break;
                case "D":
                case "d":
                    this.sceneSystem.state.bikeSpeedUp = true;
                    break;
                default:
            }
        });

        window.addEventListener("keyup", event => {
            switch(event.key) {
                case "ArrowUp":
                    this.renderSystem.camera.state.panUp = false;
                    break;
                case "ArrowLeft":
                    this.renderSystem.camera.state.panLeft = false;
                    break;
                case "ArrowDown":
                    this.renderSystem.camera.state.panDown = false;
                    break;
                case "ArrowRight":
                    this.renderSystem.camera.state.panRight = false;
                    break;
                case "+":
                case "=":
                    this.renderSystem.camera.state.zoomIn = false;
                    break;
                case "-":
                case "_":
                    this.renderSystem.camera.state.zoomOut = false;
                    break;
                case "A":
                case "a":
                    this.sceneSystem.state.bikeSpeedDown = false;
                    break;
                case "D":
                case "d":
                    this.sceneSystem.state.bikeSpeedUp = false;
                    break;
                default:
            }
        });
    }
}

// =============================================================
// CLOCK
// =============================================================
class Clock {
    constructor(options = {}) {
        // time
        this.isPlaying = false;
        this.startTime = 0;
        this.elapsedTime = 0;
        this.previousElapsedTime = 0;

        // per frame
        this.previousTime = 0;
        this.currentTime = 0;
        this.deltaTime = 0;
        this.fps = 0;
        
        // for log
        this.enableLog = false;
        this.previousLogTime = 0;
        // GUI
        this.timerDisplay = 0;
    }

    play() {
        // Already playing? Do nothing.
        if (this.isPlaying) return;
        // Play
        this.isPlaying = true;
        // Reset startTime
        this.startTime = 0;
    }

    pause() {
        // Already paused? Do nothing.
        if (!this.isPlaying) return;
        // Pause
        this.isPlaying = false;
        // Reset startTime
        this.startTime = 0;
        this.deltaTime = 0;
        // Preserve the elapsed time
        this.previousElapsedTime = this.elapsedTime;
    }

    reset() {
        // Reset all
        this.isPlaying = false;
        this.elapsedTime = 0;
        this.previousElapsedTime = 0;
        this.startTime = 0;
        this.previousTime = 0;
        this.currentTime = 0;
        this.deltaTime = 0;
        this.fps = 0;
        this.timerDisplay = "0.00 s";
        this.log();
    }

    update(timeStamp) {
        this.currentTime = timeStamp;

        // Don't advance the clock while paused
        if (!this.isPlaying) return;

        // First frame of a play/resume session
        if (this.startTime === 0 && timeStamp!= undefined) {
            this.startTime = this.currentTime;
            this.previousTime = this.currentTime;
        }

        // Total time = previous sessions + current session
        this.elapsedTime = this.previousElapsedTime + (this.currentTime - this.startTime) * 0.001;

        // Time since the previous frame
        this.deltaTime = (this.currentTime - this.previousTime) * 0.001;

        this.fps = this.deltaTime > 0 ? 1 / this.deltaTime: 0;

        // Log
        if(this.enableLog){
            this.log();
        }

        this.previousTime = this.currentTime;
        this.timerDisplay = this.elapsedTime.toFixed(2) + " s";
    }

    log() {
        // Log only once every second
        if (this.currentTime - this.previousLogTime >= 100) {
            console.clear();
            console.log("----- clock -----------------");
            console.log("Start Time     :", this.startTime?.toFixed(2), "ms");
            console.log("Previous Time  :", this.previousTime?.toFixed(2), "ms");
            console.log("Current Time   :", this.currentTime?.toFixed(2), "ms");

            console.log("-----------------------------");
            console.log("Delta Time     :", this.deltaTime?.toFixed(4), "s");
            console.log("Elapsed Time   :", this.elapsedTime?.toFixed(2), "s");
            console.log("FPS            :", this.fps?.toFixed(0), "/s");
            this.previousLogTime = this.currentTime;
        }
    }
}

// =============================================================
// APP
// =============================================================
class App {
    constructor() {
        this.clock = null;
        this.renderSystem = null;
        this.physicsSystem = null;
        this.gui = null;
        this.keyControls = null;
        this.init();
        this.play();
    }

    init() {
        this.clock = new Clock();
        this.renderSystem = new RenderSystem();
        this.physicsSystem = new PhysicsSystem({
            renderSystem: this.renderSystem
        });
        this.createShaders();
        this.createTextures();
        this.createBaseScene();
        this.createScene();
        
        this.physicsSystem.init();
        this.renderSystem.init();

        this.gui = new GUI({
            clock: this.clock,
            sceneSystem: this,
            renderSystem: this.renderSystem,
            physicsSystem: this.physicsSystem
        });

        this.keyControls = new KeyControls({
            sceneSystem: this,
            renderSystem: this.renderSystem
        });
    }

    createShaders() {
        // Shaders
        const basicShader = new Shader({
            vertexShaderSource: `#version 300 es
                in vec2 a_position;

                uniform mat3 u_modelMatrix;
                uniform mat3 u_viewMatrix;
                uniform mat3 u_projectionMatrix;

                void main() {
                    vec3 modelPosition = u_modelMatrix * vec3(a_position, 1.0);
                    vec3 viewPosition = u_viewMatrix * modelPosition;
                    vec3 clipPosition = u_projectionMatrix * viewPosition;
                    gl_Position = vec4(clipPosition.xy, 0.0, 1.0);
                }
            `,
            fragmentShaderSource: `#version 300 es
                precision mediump float;

                uniform vec4 u_color;

                out vec4 out_Color;

                void main() {
                    out_Color = u_color;
                }
            `,
            attributes: { 
                position: {
                    variable: "a_position",
                    type: "vec2",
                    location: null
                }
            },
            uniforms: { 
                projectionMatrix: {
                    variable: "u_projectionMatrix",
                    type: "mat3",
                    location: null
                },
                viewMatrix: {
                    variable: "u_viewMatrix",
                    type: "mat3",
                    location: null
                },
                modelMatrix: {
                    variable: "u_modelMatrix",
                    type: "mat3",
                    location: null
                },
                color: {
                    variable: "u_color",
                    type: "vec4",
                    location: null
                }
            },

        });

        const textureShader = new Shader({
            vertexShaderSource: `#version 300 es
                in vec2 a_position;
                in vec2 a_texCoord;

                uniform mat3 u_modelMatrix;
                uniform mat3 u_viewMatrix;
                uniform mat3 u_projectionMatrix;

                out vec2 v_texCoord;

                void main() {
                    v_texCoord = a_texCoord;
                    vec3 modelPosition = u_modelMatrix * vec3(a_position, 1.0);
                    vec3 viewPosition = u_viewMatrix * modelPosition;
                    vec3 clipPosition = u_projectionMatrix * viewPosition;
                    gl_Position = vec4(clipPosition.xy, 0.0, 1.0);
                }
            `,
            fragmentShaderSource: `#version 300 es
                precision mediump float;

                uniform sampler2D u_texture;
                uniform vec2 u_uvOffset;
                uniform vec2 u_uvScale;

                in vec2 v_texCoord;
                out vec4 out_color;

                void main() {
                    vec2 finalUV = v_texCoord * u_uvScale + u_uvOffset;
                    out_color = texture(u_texture, finalUV);
                }
            `,
            attributes: { 
                position: {
                    variable: "a_position",
                    type: "vec2",
                    location: null
                },
                texCoord: {
                    variable: "a_texCoord",
                    type: "vec2",
                    location: null
                },
            },
            uniforms: { 
                projectionMatrix: {
                    variable: "u_projectionMatrix",
                    type: "mat3",
                    location: null
                },
                viewMatrix: {
                    variable: "u_viewMatrix",
                    type: "mat3",
                    location: null
                },
                modelMatrix: {
                    variable: "u_modelMatrix",
                    type: "mat3",
                    location: null
                },
                texture: {
                    variable: "u_texture",
                    type: "sampler2D",
                    location: null
                },
                uvScale: {
                    variable: "u_uvScale",
                    type: "vec2",
                    location: null
                },
                uvOffset: {
                    variable: "u_uvOffset",
                    type: "vec2",
                    location: null
                },
            },

        });

        // Add to RenderSystem
        this.renderSystem.addShader("basicShader",basicShader);
        this.renderSystem.addShader("textureShader",textureShader);
    }

    createTextures() {
        // Textures
        const raceTrackTexture = new Texture({
            filePath: "chapters/chapter08/assets/raceTrack_Texture.png"
        });
        const bikeBodyTexture = new Texture({
            filePath: "chapters/chapter08/assets/bikeBody_Texture.png"
        });
        const bikeWheelTexture = new Texture({
            filePath: "chapters/chapter08/assets/bikeWheel_Texture.png"
        });

        // Add to RenderSystem
        this.renderSystem.addTexture("raceTrackTexture",raceTrackTexture);
        this.renderSystem.addTexture("bikeBodyTexture",bikeBodyTexture);
        this.renderSystem.addTexture("bikeWheelTexture",bikeWheelTexture);
    }

    createGrid() {
        const gridRange = 10000;
        const gridSpacing = 100;
        const gridPositionsData = [];

        // Vertical lines
        for(let x = -gridRange; x <= gridRange; x += gridSpacing) {
            gridPositionsData.push(
                x, -gridRange,
                x, gridRange
            );
        }

        // Horizontal lines
        for(let y = -gridRange; y <= gridRange; y += gridSpacing) {
            gridPositionsData.push(
                -gridRange, y,
                gridRange, y
            );
        }

        const gridVertexData = new Float32Array(gridPositionsData);
        const gridDrawCount = gridPositionsData.length / 2.0;

        const grid = new MeshObject({
            shader: this.renderSystem.getShader("basicShader"),

            // CPU DATA
            vertexData: gridVertexData,
                /*
                    v1------------v2
                    |--|--|--|--|--|
                    |--|--|--|--|--|
                    |--|--|--|--|--|
                    |--|--|--|--|--|
                    |--|--|--|--|--|
                    v0------------v1
                */

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 2 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            uniforms: {
                color: [0.5, 0.8, 0.8, 1.0] // Sckorpio Grid Cyan
            },

            drawMode: "LINES",
            drawType: "UNSIGNED_SHORT",
            drawCount: gridDrawCount
        });

        // Add to RenderSystem
        this.renderSystem.addMeshObject("grid",grid);
    }

    createAxis() {
        const axisRange = 10000;

        const xAxis = new MeshObject({
            shader: this.renderSystem.getShader("basicShader"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    -x------0------+x
                */
                
                -axisRange, 0,
                axisRange,  0
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 2 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            uniforms: {
                color: [1.0, 0.0, 0.0, 1.0] // RED
            },

            drawMode: "LINES",
            drawType: "UNSIGNED_SHORT",
            drawCount: 2
        });

        const yAxis = new MeshObject({
            shader: this.renderSystem.getShader("basicShader"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    +y
                    |
                    |
                    0
                    |
                    |
                    -y
                */
                
                0, -axisRange,
                0, axisRange,
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 2 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            uniforms: {
                color: [0.0, 1.0, 0.0, 1.0] // GREEN
            },

            drawMode: "LINES",
            drawType: "UNSIGNED_SHORT",
            drawCount: 2
        });

        // Add to RenderSystem
        this.renderSystem.addMeshObject("xAxis",xAxis);
        this.renderSystem.addMeshObject("yAxis",yAxis);
    }

    createBaseScene() {
        // Set clear Color (Sckorpio Cyan)
        this.renderSystem.setClearColor(0.32, 0.63, 0.67, 1.0);

        // Create BaseScene Meshes
        this.createGrid();
        this.createAxis();
    }

    createScene() {
        // Background Mesh
        const backgroundRaceTrack = new MeshObject({
            shader: this.renderSystem.getShader("textureShader"),
            texture: this.renderSystem.getTexture("raceTrackTexture"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    v3--------v2
                    |       / |
                    |     /   |
                    |   /     |
                    | /       |
                    v0________v1
                */
                
                // Position    // UV
                -100, -100,     0, 0,
                100,  -100,     1, 0,
                100,   100,     1, 1,
                -100,  100,     0, 1,
            ]),

            indexData: new Uint16Array([
                0, 1, 2,
                0, 2, 3
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                },
                {
                    attribute: "texCoord",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 2 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            transform: {
                translation: {x: 0, y: 600},
                rotation: {angle: 0},
                scale: {x: 300.0, y: 10.0}
            },

            uvTransform: {
                uvOffset: [0.0,0.0], 
                uvScale: [10.0,1.0]
            },

            uniforms: {
                color: [0.39, 0.33, 0.58, 1.0] // Sckorpio Purple
            },

            drawMode: "TRIANGLES",
            drawType: "UNSIGNED_SHORT"
        });
        this.renderSystem.addMeshObject("backgroundRaceTrack",backgroundRaceTrack);

        // Mesh Objects
        const bikeBodyMesh = new MeshObject({
            renderOrder: 4,
            shader: this.renderSystem.getShader("textureShader"),
            texture: this.renderSystem.getTexture("bikeBodyTexture"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    v3--------v2
                    |       / |
                    |     /   |
                    |   /     |
                    | /       |
                    v0________v1
                */
                
                // Position    // UV
                -100, -100,     0, 0,
                100,  -100,     1, 0,
                100,   100,     1, 1,
                -100,  100,     0, 1,
            ]),

            indexData: new Uint16Array([
                0, 1, 2,
                0, 2, 3
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                },
                {
                    attribute: "texCoord",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 2 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            transform: {
                translation: {x: 100, y: 100},
                rotation: {angle: 0},
                scale: {x: 2.3, y: 2.3}
            },

            uniforms: {
                color: [0.39, 0.33, 0.58, 1.0] // Sckorpio Purple
            },

            drawMode: "TRIANGLES",
            drawType: "UNSIGNED_SHORT"
        });        
        const bikeFrontWheelMesh = new MeshObject({
            shader: this.renderSystem.getShader("textureShader"),
            texture: this.renderSystem.getTexture("bikeWheelTexture"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    v3--------v2
                    |       / |
                    |     /   |
                    |   /     |
                    | /       |
                    v0________v1
                */
                
                // Position    // UV
                -100, -100,     0, 0,
                100,  -100,     1, 0,
                100,   100,     1, 1,
                -100,  100,     0, 1,
            ]),

            indexData: new Uint16Array([
                0, 1, 2,
                0, 2, 3
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                },
                {
                    attribute: "texCoord",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 2 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            transform: {
                translation: {x: 100, y: 100},
                rotation: {angle: 0},
                scale: {x: 1.0, y: 1.0}
            },

            uniforms: {
                color: [0.39, 0.33, 0.58, 1.0] // Sckorpio Purple
            },

            drawMode: "TRIANGLES",
            drawType: "UNSIGNED_SHORT"
        });
        const bikeRearWheelMesh = new MeshObject({
            shader: this.renderSystem.getShader("textureShader"),
            texture: this.renderSystem.getTexture("bikeWheelTexture"),

            // CPU DATA
            vertexData: new Float32Array([
                /*
                    v3--------v2
                    |       / |
                    |     /   |
                    |   /     |
                    | /       |
                    v0________v1
                */
                
                // Position    // UV
                -100, -100,     0, 0,
                100,  -100,     1, 0,
                100,   100,     1, 1,
                -100,  100,     0, 1,
            ]),

            indexData: new Uint16Array([
                0, 1, 2,
                0, 2, 3
            ]),

            vertexBufferLayout: [
                {
                    attribute: "position",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 0 * Float32Array.BYTES_PER_ELEMENT
                },
                {
                    attribute: "texCoord",
                    size: 2,
                    type: "FLOAT",
                    normalized: false,
                    stride: 4 * Float32Array.BYTES_PER_ELEMENT,
                    offset: 2 * Float32Array.BYTES_PER_ELEMENT
                }
            ],

            transform: {
                translation: {x: 100, y: 100},
                rotation: {angle: 0},
                scale: {x: 1.0, y: 1.0}
            },

            uniforms: {
                color: [0.39, 0.33, 0.58, 1.0] // Sckorpio Purple
            },

            drawMode: "TRIANGLES",
            drawType: "UNSIGNED_SHORT"
        });
        this.renderSystem.addMeshObject("bikeBodyMesh",bikeBodyMesh);
        this.renderSystem.addMeshObject("bikeFrontWheelMesh",bikeFrontWheelMesh);
        this.renderSystem.addMeshObject("bikeRearWheelMesh",bikeRearWheelMesh);

        // PhysicsObjects
        const bikeBodyPhysics = new PhysicsObject({
            position: { x:250, y: 220}
        });
        const bikeFrontWheelPhysics = new PhysicsObject({
            position: { x:410, y: 100}
        });
        const bikeRearWheelPhysics = new PhysicsObject({
            position: { x:90, y: 100}
        });
        this.physicsSystem.addPhysicsObject("bikeBodyPhysics",bikeBodyPhysics);
        this.physicsSystem.addPhysicsObject("bikeFrontWheelPhysics",bikeFrontWheelPhysics);
        this.physicsSystem.addPhysicsObject("bikeRearWheelPhysics",bikeRearWheelPhysics);

        // state
        this.state = {
            wheelRadius: 100,
            bikePickupAcceleration: 700,
            bikeBreakAcceleration: 1200,
            bikeSpeedUp: false,
            bikeSpeedDown: false
        }
    }

    updateScene() {
        // physicsObjects 
        const bikeBodyPhysics = this.physicsSystem.getPhysicsObject("bikeBodyPhysics");
        const bikeFrontWheelPhysics = this.physicsSystem.getPhysicsObject("bikeFrontWheelPhysics");
        const bikeRearWheelPhysics = this.physicsSystem.getPhysicsObject("bikeRearWheelPhysics");
        // meshObjects 
        const bikeBodyMesh = this.renderSystem.getMeshObject("bikeBodyMesh");
        const bikeFrontWheelMesh = this.renderSystem.getMeshObject("bikeFrontWheelMesh");
        const bikeRearWheelMesh = this.renderSystem.getMeshObject("bikeRearWheelMesh");

        //KeyControls
        if(this.state.bikeSpeedUp || this.state.bikeSpeedDown){
            if(this.state.bikeSpeedUp){
                bikeRearWheelPhysics.acceleration.magnitude = this.state.bikePickupAcceleration;
                bikeRearWheelPhysics.acceleration.angle = 0;
            } else if(this.state.bikeSpeedDown){
                bikeRearWheelPhysics.acceleration.magnitude = this.state.bikeBreakAcceleration;
                bikeRearWheelPhysics.acceleration.angle = 180;
            }
        } else {
            bikeRearWheelPhysics.acceleration.magnitude = 0.0;
            bikeRearWheelPhysics.acceleration.angle = 0.0;
        }
        
        // Apply Rolling (Linear >>> Rotational)
        bikeRearWheelPhysics.angularVelocity = (-bikeRearWheelPhysics.velocity.x * 180 / Math.PI) / this.state.wheelRadius;
        // Copy velocities from Rear to Body & Front Wheel
        bikeBodyPhysics.velocity.x = bikeRearWheelPhysics.velocity.x;
        bikeFrontWheelPhysics.velocity.x = bikeRearWheelPhysics.velocity.x;
        bikeFrontWheelPhysics.angularVelocity = bikeRearWheelPhysics.angularVelocity;

        // Real Wheel Mesh
        bikeRearWheelMesh.transform.translation.x = bikeRearWheelPhysics.position.x;
        bikeRearWheelMesh.transform.translation.y = bikeRearWheelPhysics.position.y;
        bikeRearWheelMesh.transform.rotation.angle = bikeRearWheelPhysics.angle;
        // Front Wheel Mesh
        bikeFrontWheelMesh.transform.translation.x = bikeFrontWheelPhysics.position.x;
        bikeFrontWheelMesh.transform.translation.y = bikeFrontWheelPhysics.position.y;
        bikeFrontWheelMesh.transform.rotation.angle = bikeFrontWheelPhysics.angle;
        // Bike Body
        bikeBodyMesh.transform.translation.x = bikeBodyPhysics.position.x;
        bikeBodyMesh.transform.translation.y = bikeBodyPhysics.position.y;

        // camera follow bike mesh
        const camera = this.renderSystem.camera;
        camera.positionX = bikeBodyMesh.transform.translation.x * camera.zoom - 500;
        camera.positionY = bikeBodyMesh.transform.translation.y * camera.zoom - 300;
    }
    
    play(timeStamp) {
        // Clock
        this.clock.update(timeStamp);
        // Scene System
        this.updateScene();
        // Physics System
        this.physicsSystem.update(this.clock.deltaTime);
        // Render System
        this.renderSystem.update();
        this.renderSystem.render();
        requestAnimationFrame((timeStamp) => this.play(timeStamp));
    }
}

// =============================================================
// MAIN
// =============================================================
function main() {
    const app = new App();
}

window.addEventListener("DOMContentLoaded", main);

export { main };