
var ParkirAR = pc.createScript('parkirAR');

// Atribut JSON
ParkirAR.attributes.add('dataJson', {
    type: 'asset',
    assetType: 'json',
    title: 'Data JSON'
});

ParkirAR.prototype.initialize = function () {

    var self = this;
    var app = this.app;

    // Konfigurasi awal
    this.defaults = {
        panjang_mobil: 4.5,
        lebar_mobil: 1.8,
        tinggi_mobil: 1.5,
        panjang_garasi: 5.5,
        lebar_garasi: 3.0,
        jarak_aman: 0.3
    };

    this.data = Object.assign({}, this.defaults);
    this.panjang = 5.5;
    this.lebar = 3.0;
    this.skala = 1;
    this.yaw = 35;
    this.pitch = 55;
    this.zoom = 1;

    this.frame = 0;
    this.lastFPS = performance.now();

    this.stream = null;
    this.cameraRequest = 0;
    this.audioAktif = true;
    this.lastStatus = '';
    this.pointers = new Map();
    this.listeners = [];
    this.dead = false;
    this.loading = false;

    // Nonaktifkan kamera bawaan
    app.root.findComponents('camera').forEach(function(c) {
        c.enabled = false;
    });

    // Nonaktifkan lampu bawaan
    app.root.findComponents('light').forEach(function(l) {
        l.enabled = false;
    });

    var sky = app.scene.layers.getLayerById(pc.LAYERID_SKYBOX);

    if (sky) {
        sky.enabled = false;
    }

    // Fungsi membuat material
    function material(r, g, b, glow) {

        var mat = new pc.StandardMaterial();

        mat.diffuse = new pc.Color(r, g, b);

        if (glow) {
            mat.emissive = new pc.Color(
                r * glow,
                g * glow,
                b * glow
            );
        }

        mat.update();

        return mat;
    }

    var teal = material(0.04, 0.65, 0.58);
    var black = material(0.03, 0.04, 0.06);
    var glass = material(0.10, 0.24, 0.34);
    var silver = material(0.70, 0.75, 0.80);
    var white = material(1, 1, 1, 0.3);
    var red = material(1, 0.1, 0.15, 0.3);

    this.batasMat = material(0.1, 0.9, 0.45, 0.4);

    var safetyMat = material(1, 0.8, 0.1, 0.5);
    var floorMat = material(0.10, 0.16, 0.21);
    var gridMat = material(0.24, 0.32, 0.38);

    // Fungsi membuat objek 3D
    function box(parent, name, type, mat, pos, ukuran) {

        var obj = new pc.Entity(name);

        parent.addChild(obj);

        obj.addComponent('render', {
            type: type,
            castShadows: false
        });

        obj.render.material = mat;

        obj.setLocalPosition(
            pos[0], pos[1], pos[2]
        );

        obj.setLocalScale(
            ukuran[0], ukuran[1], ukuran[2]
        );

        return obj;
    }

    // Root utama
    this.runtime = new pc.Entity('ParkirARScene');

    app.root.addChild(this.runtime);

    this.scene = new pc.Entity('Simulation');

    this.runtime.addChild(this.scene);

    // Kamera utama
    this.camera = new pc.Entity('ParkingCamera');

    this.runtime.addChild(this.camera);

    this.camera.addComponent('camera', {
        clearColor: new pc.Color(
            0.04, 0.08, 0.12, 1
        ),
        fov: 45,
        nearClip: 0.01,
        farClip: 100
    });

    // Pencahayaan
    app.scene.ambientLight =
        new pc.Color(0.5, 0.5, 0.5);

    var light = new pc.Entity('ParkingLight');

    this.runtime.addChild(light);

    light.addComponent('light', {
        type: 'directional',
        intensity: 1.3
    });

    light.setEulerAngles(45, 30, 0);

    // Lantai parkir
    this.floor = box(
        this.scene,
        'Floor',
        'box',
        floorMat,
        [0, -0.08, 0],
        [12, 0.15, 12]
    );

    // Grid lantai
    for (var i = -5; i <= 5; i++) {

        box(
            this.scene,
            'GridX',
            'box',
            gridMat,
            [i, 0.01, 0],
            [0.015, 0.01, 10]
        );

        box(
            this.scene,
            'GridZ',
            'box',
            gridMat,
            [0, 0.01, i],
            [10, 0.01, 0.015]
        );
    }

    // Membuat grup mobil
    this.car = new pc.Entity('CarRoot');

    this.scene.addChild(this.car);

    // Bodi utama
    box(
        this.car,
        'Body',
        'box',
        teal,
        [0, 0.65, 0],
        [1.8, 0.6, 4.5]
    );

    // Kabin mobil
    box(
        this.car,
        'Cabin',
        'box',
        glass,
        [0, 1.12, 0.1],
        [1.45, 0.55, 2.3]
    );

    // Atap
    box(
        this.car,
        'Roof',
        'box',
        teal,
        [0, 1.43, 0.1],
        [1.45, 0.14, 2.1]
    );

    // Bumper depan
    box(
        this.car, 'FrontBumper', 'box', black,
        [0, 0.42, -2.20],
        [1.7, 0.18, 0.1]
    );

    // Bumper belakang
    box(
        this.car, 'RearBumper', 'box', black,
        [0, 0.42, 2.20],
        [1.7, 0.18, 0.1]
    );

    // Empat roda dan velg
    [-1, 1].forEach(function(x) {

        [-1, 1].forEach(function(z) {

            var wheel = box(
                self.car,
                'Wheel',
                'cylinder',
                black,
                [x * 0.76, 0.35, z * 1.4],
                [0.7, 0.24, 0.7]
            );

            wheel.setLocalEulerAngles(0, 0, 90);

            var rim = box(
                self.car,
                'Rim',
                'cylinder',
                silver,
                [x * 0.88, 0.35, z * 1.4],
                [0.35, 0.03, 0.35]
            );

            rim.setLocalEulerAngles(0, 0, 90);

        });

        // Lampu depan
        box(
            self.car,
            'Headlight',
            'box',
            white,
            [x * 0.6, 0.75, -2.20],
            [0.4, 0.2, 0.08]
        );

        // Lampu belakang
        box(
            self.car,
            'TailLight',
            'box',
            red,
            [x * 0.6, 0.75, 2.20],
            [0.4, 0.2, 0.08]
        );

        // Spion
        box(
            self.car,
            'Mirror',
            'box',
            teal,
            [x * 0.83, 1.03, -0.7],
            [0.14, 0.10, 0.22]
        );

    });

    // Empat garis batas garasi
    this.batas = [];

    for (var j = 0; j < 4; j++) {

        this.batas.push(
            box(
                this.scene,
                'BatasParkir',
                'box',
                this.batasMat,
                [0, 0, 0],
                [1, 1, 1]
            )
        );
    }

    // Empat garis batas aman mobil
    this.batasAman = [];

    for (var k = 0; k < 4; k++) {

        this.batasAman.push(
            box(
                this.scene,
                'GarisBatasAman',
                'box',
                safetyMat,
                [0, 0, 0],
                [1, 1, 1]
            )
        );
    }

    // Pengaturan canvas
    this.canvas = app.graphicsDevice.canvas;

    Object.assign(this.canvas.style, {
        position: 'fixed',
        inset: '0',
        width: '100%',
        height: '100%',
        margin: '0',
        zIndex: '1',
        background: 'transparent',
        touchAction: 'none'
    });

    document.body.style.background = '#08141f';

    // Membuat video kamera
    this.video = document.createElement('video');

    this.video.autoplay = true;
    this.video.muted = true;
    this.video.playsInline = true;

    this.video.style.cssText = `
        position: fixed;
        z-index: 0;
        object-fit: cover;
        display: none;
        pointer-events: none;
    `;

    document.body.appendChild(this.video);

    // User interface
    this.hud = document.createElement('div');

    this.hud.innerHTML = `

    <style>

        #p-header, #p-panel {
            position: fixed;
            left: 10px;
            right: 10px;
            max-width: 760px;
            margin: auto;
            z-index: 100;
            color: white;
            background: #102535;
            padding: 10px 12px;
            border: 1px solid #284559;
            border-radius: 15px;
            box-sizing: border-box;
            font-family: Arial, sans-serif;
            font-size: 13px;
        }

        #p-header {
            top: 10px;
        }

        #p-panel {
            bottom: 10px;
            max-height: 48vh;
            overflow: auto;
        }

        #p-panel button {
            flex: 1;
            min-height: 36px;
            background: #183c4b;
            border: 1px solid #397080;
            border-radius: 8px;
            color: white;
            padding: 7px 4px;
            font-size: 12px;
            cursor: pointer;
        }

        #p-panel button.active {
            background: #0f766e;
            border-color: #2dd4bf;
        }

        #p-panel input[type=range] {
            width: 100%;
            margin: 3px 0;
            accent-color: #2dd4bf;
        }

        .p-row {
            display: flex;
            gap: 5px;
            margin-top: 5px;
        }

        .p-caption {
            color: #a6bbca;
            font-size: 11px;
        }

        .p-slider {
            margin: 5px 0;
        }

        .p-status-box {
            background: #0a1b27;
            padding: 8px;
            border-radius: 9px;
        }

        .p-legend {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 5px;
            font-size: 10px;
        }

    </style>

    <div id="p-header">

        <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
        ">

            <b style="
                font-size:22px;
                color:#2dd4bf;
            ">
                ParkirAR
            </b>

            <b id="p-fps"
                style="color:#6ee7b7">
                FPS: --
            </b>

        </div>

        <div class="p-caption">
            Faila Syifa | 42240181 | 5A-2024
        </div>

        <div style="
            display:flex;
            justify-content:space-between;
            margin-top:4px;
        ">

            <span class="p-caption" id="p-mode">
                Mode 3D Orbit
            </span>

            <span class="p-caption" id="p-source">
                Data bawaan
            </span>

        </div>

    </div>

    <div id="p-panel">

        <div class="p-status-box">

            <div style="
                display:flex;
                justify-content:space-between;
            ">

                <b id="p-status"
                    style="color:#34d399">
                    PARKIR AMAN
                </b>

                <b id="p-scale-info">
                    1:1
                </b>

            </div>

            <div class="p-caption"
                 id="p-detail"
                 style="margin-top:4px">
            </div>

            <div class="p-caption"
                 id="p-car-size">
            </div>

            <div class="p-legend">

                <span style="color:#34d399">
                    ● Garasi
                </span>

                <span style="color:#fbbf24">
                    ● Garis batas aman
                </span>

            </div>

        </div>

        <div class="p-slider">

            <label>
                Panjang garasi:
                <b id="p-panjang">5.5 m</b>
            </label>

            <input type="range"
                   id="p-length"
                   min="2.5"
                   max="9"
                   step="0.1"
                   value="5.5">

        </div>

        <div class="p-slider">

            <label>
                Lebar garasi:
                <b id="p-lebar">3 m</b>
            </label>

            <input type="range"
                   id="p-width"
                   min="1.5"
                   max="6"
                   step="0.1"
                   value="3">

        </div>

        <div class="p-row">

            <button id="p-real" class="active">
                Skala 1:1
            </button>

            <button id="p-mini">
                Skala 1:10
            </button>

            <button id="p-reset">
                Reset
            </button>

        </div>

        <div class="p-row">

            <button id="p-ar">
                AR Kamera
            </button>

            <button id="p-orbit" class="active">
                3D Orbit
            </button>

        </div>

        <div class="p-row">

            <button id="p-audio">
                Suara ON
            </button>

            <button id="p-json">
                Muat JSON
            </button>

        </div>

        <div class="p-caption" style="margin-top:5px">
            Geser untuk orbit, cubit untuk zoom.
            AR berupa overlay simulasi.
        </div>

    </div>

    `;

    document.body.appendChild(this.hud);

    function el(id) {
        return self.hud.querySelector('#' + id);
    }

    this.el = el;

    // Slider panjang
    el('p-length').oninput = function() {
        self.panjang = Number(this.value);
        self.refresh(true);
    };

    // Slider lebar
    el('p-width').oninput = function() {
        self.lebar = Number(this.value);
        self.refresh(true);
    };

    // Mode skala 1:1
    el('p-real').onclick = function() {

        self.skala = 1;
        self.zoom = 1;

        self.refresh(false);
    };

    // Mode skala 1:10
    el('p-mini').onclick = function() {

        self.skala = 0.1;
        self.zoom = 1;

        self.refresh(false);
    };

    // Reset
    el('p-reset').onclick = function() {

        self.panjang = self.data.panjang_garasi;
        self.lebar = self.data.lebar_garasi;

        self.skala = 1;
        self.zoom = 1;
        self.yaw = 35;
        self.pitch = 55;

        self.refresh(false);
    };

    // AR Kamera
    el('p-ar').onclick = function() {
        self.startCamera();
    };

    // 3D Orbit
    el('p-orbit').onclick = function() {
        self.stopCamera();
    };

    // Audio
    el('p-audio').onclick = function() {

        self.audioAktif = !self.audioAktif;

        this.textContent = self.audioAktif ?
            'Suara ON' : 'Suara OFF';

    };

    // JSON
    el('p-json').onclick = function() {
        self.loadJSON();
    };

    // Fungsi memasang listener
    function listen(target, event, callback, opts) {

        target.addEventListener(
            event, callback, opts
        );

        self.listeners.push(function() {

            target.removeEventListener(
                event, callback, opts
            );
        });
    }

    // Interaksi sentuhan awal
    listen(this.canvas, 'pointerdown', function(e) {

        self.pointers.set(e.pointerId, {
            x: e.clientX,
            y: e.clientY
        });

        try {

            self.canvas.setPointerCapture(
                e.pointerId
            );

        } catch(err) {}
    });

    // Drag dan pinch zoom
    listen(this.canvas, 'pointermove', function(e) {

        var prev = self.pointers.get(e.pointerId);

        if (!prev) return;

        if (self.pointers.size === 1) {

            self.yaw -=
                (e.clientX - prev.x) * 0.4;

            self.pitch +=
                (e.clientY - prev.y) * 0.3;

            self.pitch = Math.max(
                15,
                Math.min(85, self.pitch)
            );

        } else if (self.pointers.size === 2) {

            var other = Array.from(
                self.pointers.entries()
            ).find(function(item) {

                return item[0] !== e.pointerId;

            })[1];

            var oldDistance = Math.hypot(
                prev.x - other.x,
                prev.y - other.y
            );

            var newDistance = Math.hypot(
                e.clientX - other.x,
                e.clientY - other.y
            );

            if (oldDistance > 5 && newDistance > 5) {

                self.zoom *=
                    oldDistance / newDistance;
            }
        }

        self.zoom = Math.max(
            0.4,
            Math.min(2.5, self.zoom)
        );

        self.pointers.set(e.pointerId, {
            x: e.clientX,
            y: e.clientY
        });

        self.updateCamera();
    });

    // Mengakhiri sentuhan
    [
        'pointerup',
        'pointercancel',
        'lostpointercapture'
    ].forEach(function(event) {

        listen(self.canvas, event, function(e) {

            self.pointers.delete(e.pointerId);

        });
    });

    // Zoom menggunakan scroll mouse
    listen(this.canvas, 'wheel', function(e) {

        e.preventDefault();

        self.zoom *= Math.exp(e.deltaY * 0.001);

        self.zoom = Math.max(
            0.4,
            Math.min(2.5, self.zoom)
        );

        self.updateCamera();

    }, {passive:false});

    listen(window, 'resize', function() {
        self.layout();
    });

    listen(document, 'visibilitychange', function() {

        if (document.hidden) {
            self.stopCamera();
        }
    });

    if (typeof ResizeObserver !== 'undefined') {

        this.observer = new ResizeObserver(
            function() {
                self.layout();
            }
        );

        this.observer.observe(el('p-header'));
        this.observer.observe(el('p-panel'));
    }

    // Menampilkan data awal
    this.refresh(false);

    this.loadJSON();

    // Bersihkan objek saat aplikasi ditutup
    this.on('destroy', function() {

        self.dead = true;

        self.stopCamera();

        self.listeners.forEach(function(off) {
            off();
        });

        if (self.observer) {
            self.observer.disconnect();
        }

        self.video.remove();
        self.hud.remove();
        self.runtime.destroy();

        if (self.audioContext) {

            self.audioContext.close()
                .catch(function(){});
        }
    });
};

// ======================================
// UPDATE DIMENSI DAN LOGIKA PARKIR
// ======================================

ParkirAR.prototype.refresh = function(playSound) {

    var d = this.data;
    var L = this.panjang;
    var W = this.lebar;

    // Skala scene 1:1 atau 1:10
    this.scene.setLocalScale(
        this.skala,
        this.skala,
        this.skala
    );

    // Dimensi mobil dari JSON
    this.car.setLocalScale(
        d.lebar_mobil / 1.8,
        d.tinggi_mobil / 1.5,
        d.panjang_mobil / 4.5
    );

    // Batas garasi kiri
    this.batas[0].setLocalPosition(
        -W / 2, 0.05, 0
    );

    this.batas[0].setLocalScale(
        0.05, 0.05, L
    );

    // Batas garasi kanan
    this.batas[1].setLocalPosition(
        W / 2, 0.05, 0
    );

    this.batas[1].setLocalScale(
        0.05, 0.05, L
    );

    // Batas garasi depan
    this.batas[2].setLocalPosition(
        0, 0.05, -L / 2
    );

    this.batas[2].setLocalScale(
        W, 0.05, 0.05
    );

    // Batas garasi belakang
    this.batas[3].setLocalPosition(
        0, 0.05, L / 2
    );

    this.batas[3].setLocalScale(
        W, 0.05, 0.05
    );

    // Menghitung garis batas aman
    var amanPanjang =
        d.panjang_mobil + (2 * d.jarak_aman);

    var amanLebar =
        d.lebar_mobil + (2 * d.jarak_aman);

    // Garis aman kiri
    this.batasAman[0].setLocalPosition(
        -amanLebar / 2, 0.08, 0
    );

    this.batasAman[0].setLocalScale(
        0.025, 0.025, amanPanjang
    );

    // Garis aman kanan
    this.batasAman[1].setLocalPosition(
        amanLebar / 2, 0.08, 0
    );

    this.batasAman[1].setLocalScale(
        0.025, 0.025, amanPanjang
    );

    // Garis aman depan
    this.batasAman[2].setLocalPosition(
        0, 0.08, -amanPanjang / 2
    );

    this.batasAman[2].setLocalScale(
        amanLebar, 0.025, 0.025
    );

    // Garis aman belakang
    this.batasAman[3].setLocalPosition(
        0, 0.08, amanPanjang / 2
    );

    this.batasAman[3].setLocalScale(
        amanLebar, 0.025, 0.025
    );

    // Perhitungan sisa ruang
    var depan =
        (L - d.panjang_mobil) / 2;

    var samping =
        (W - d.lebar_mobil) / 2;

    var minJarak =
        Math.min(depan, samping);

    var status;
    var warna;
    var color;

    // Tidak muat
    if (minJarak < -0.00001) {

        status = 'TIDAK MUAT';

        warna = '#f87171';

        color = new pc.Color(1, 0.1, 0.1);

    // Ruang sempit
    } else if (
        minJarak + 0.00001 < d.jarak_aman
    ) {

        status = 'RUANG SEMPIT';

        warna = '#fbbf24';

        color = new pc.Color(1, 0.6, 0.1);

    // Parkir aman
    } else {

        status = 'PARKIR AMAN';

        warna = '#34d399';

        color = new pc.Color(0.1, 0.9, 0.45);
    }

    // Bunyi saat status berubah
    if (playSound && status !== this.lastStatus) {

        this.beep(status);
    }

    this.lastStatus = status;

    // Warna garis garasi dinamis
    this.batasMat.diffuse = color;

    this.batasMat.emissive = new pc.Color(
        color.r * 0.4,
        color.g * 0.4,
        color.b * 0.4
    );

    this.batasMat.update();

    // Update HUD
    this.el('p-status').textContent = status;

    this.el('p-status').style.color = warna;

    this.el('p-detail').textContent =

        'Depan/belakang: ' +
        depan.toFixed(2) + ' m | ' +

        'Kiri/kanan: ' +
        samping.toFixed(2) + ' m | ' +

        'Batas aman: ' +
        d.jarak_aman.toFixed(2) + ' m';

    this.el('p-scale-info').textContent =
        this.skala === 1 ? '1:1' : '1:10';

    this.el('p-car-size').textContent =

        'Dimensi model: ' +

        (d.panjang_mobil * this.skala).toFixed(2) +
        ' × ' +

        (d.lebar_mobil * this.skala).toFixed(2) +
        ' m';

    this.el('p-length').value = L;

    this.el('p-width').value = W;

    this.el('p-panjang').textContent =
        L.toFixed(1) + ' m';

    this.el('p-lebar').textContent =
        W.toFixed(1) + ' m';

    this.el('p-real').classList.toggle(
        'active',
        this.skala === 1
    );

    this.el('p-mini').classList.toggle(
        'active',
        this.skala === 0.1
    );

    this.layout();
};

// ======================================
// PENGATURAN VIEWPORT
// ======================================

ParkirAR.prototype.layout = function() {

    if (this.dead) return;

    var header =
        this.el('p-header').getBoundingClientRect();

    var panel =
        this.el('p-panel').getBoundingClientRect();

    var canvas =
        this.canvas.getBoundingClientRect();

    if (canvas.height < 1) return;

    var top = Math.max(
        canvas.top,
        header.bottom + 5
    );

    var bottom = Math.min(
        canvas.bottom,
        panel.top - 5
    );

    var h = bottom - top;

    if (h < 10) return;

    this.camera.camera.rect = new pc.Vec4(

        0,

        (canvas.bottom - bottom) / canvas.height,

        1,

        h / canvas.height
    );

    this.aspect = canvas.width / h;

    Object.assign(this.video.style, {

        left: canvas.left + 'px',

        top: top + 'px',

        width: canvas.width + 'px',

        height: h + 'px'
    });

    this.updateCamera();
};

// ======================================
// KONTROL 3D ORBIT
// ======================================

ParkirAR.prototype.updateCamera = function() {

    var yaw = this.yaw * Math.PI / 180;

    var pitch = this.pitch * Math.PI / 180;

    var distance =

        Math.hypot(
            this.panjang,
            this.lebar
        ) *

        1.3 *

        this.zoom *

        (this.skala === 1 ? 1 : 0.25) /

        Math.min(1, this.aspect || 1);

    var x = Math.sin(yaw) *
        Math.cos(pitch) * distance;

    var z = Math.cos(yaw) *
        Math.cos(pitch) * distance;

    var y = Math.sin(pitch) * distance;

    this.camera.setPosition(x, y, z);

    this.camera.lookAt(0, 0, 0);
};

// ======================================
// MODE AR KAMERA
// ======================================

ParkirAR.prototype.startCamera = async function() {

    this.stopCamera();

    var request = ++this.cameraRequest;

    this.el('p-ar').disabled = true;

    this.el('p-mode').textContent =
        'Membuka kamera...';

    try {

        if (!navigator.mediaDevices) {

            throw new Error(
                'Kamera tidak tersedia'
            );
        }

        var stream =
            await navigator.mediaDevices
                .getUserMedia({

                    audio: false,

                    video: {

                        facingMode: {
                            ideal: 'environment'
                        }
                    }

                });

        if (
            this.dead ||
            request !== this.cameraRequest
        ) {

            stream.getTracks().forEach(function(t) {

                t.stop();

            });

            return;
        }

        this.stream = stream;

        this.video.srcObject = stream;

        await this.video.play();

        if (
            this.dead ||
            request !== this.cameraRequest
        ) return;

        this.video.style.display = 'block';

        // Sembunyikan lantai virtual saat AR
        this.floor.enabled = false;

        this.camera.camera.clearColor =
            new pc.Color(0, 0, 0, 0);

        this.el('p-mode').textContent =
            'Mode AR Kamera';

        this.el('p-ar').classList.add(
            'active'
        );

        this.el('p-orbit').classList.remove(
            'active'
        );

    } catch(err) {

        if (
            !this.dead &&
            request === this.cameraRequest
        ) {

            this.stopCamera();

            this.el('p-mode').textContent =
                'Kamera gagal - 3D Orbit';
        }

    } finally {

        if (
            !this.dead &&
            request === this.cameraRequest
        ) {

            this.el('p-ar').disabled = false;
        }
    }
};

// ======================================
// FALLBACK MODE 3D ORBIT
// ======================================

ParkirAR.prototype.stopCamera = function() {

    this.cameraRequest++;

    if (this.stream) {

        this.stream.getTracks().forEach(
            function(t) {

                t.stop();

            }
        );

        this.stream = null;
    }

    this.video.pause();

    this.video.srcObject = null;

    this.video.style.display = 'none';

    this.floor.enabled = true;

    this.camera.camera.clearColor =
        new pc.Color(0.04, 0.08, 0.12, 1);

    this.el('p-mode').textContent =
        'Mode 3D Orbit';

    this.el('p-ar').disabled = false;

    this.el('p-ar').classList.remove(
        'active'
    );

    this.el('p-orbit').classList.add(
        'active'
    );
};

// ======================================
// AUDIO PERINGATAN
// ======================================

ParkirAR.prototype.beep = async function(status) {

    if (!this.audioAktif) return;

    try {

        var AC = window.AudioContext ||
            window.webkitAudioContext;

        if (!AC) return;

        if (!this.audioContext) {

            this.audioContext = new AC();
        }

        var ctx = this.audioContext;

        if (ctx.state === 'suspended') {

            await ctx.resume();
        }

        var osc = ctx.createOscillator();

        var gain = ctx.createGain();

        osc.frequency.value =

            status === 'TIDAK MUAT' ? 300 :

            status === 'RUANG SEMPIT' ? 500 : 750;

        gain.gain.value = 0.08;

        osc.connect(gain);

        gain.connect(ctx.destination);

        osc.start();

        osc.stop(ctx.currentTime + 0.15);

    } catch(err) {}
};

// ======================================
// CLOUD JSON DAN OFFLINE CACHE
// ======================================

ParkirAR.prototype.loadJSON = async function() {

    if (this.loading) return;

    this.loading = true;

    this.el('p-source').textContent =
        'Memuat JSON...';

    var data = null;

    var source = 'Data bawaan';

    // Validasi data JSON
    function validasi(raw) {

        var result = {};

        var batas = {

            panjang_mobil: [2.5, 6.5],

            lebar_mobil: [1.1, 3],

            tinggi_mobil: [0.8, 2.8],

            panjang_garasi: [2.5, 9],

            lebar_garasi: [1.5, 6],

            jarak_aman: [0.1, 1]

        };

        Object.keys(batas).forEach(
            function(key) {

                var val = raw[key];

                if (

                    typeof val !== 'number' ||

                    !Number.isFinite(val) ||

                    val < batas[key][0] ||

                    val > batas[key][1]

                ) {

                    throw new Error(
                        'JSON tidak valid'
                    );
                }

                result[key] = val;
            }
        );

        return result;
    }

    // Mengambil JSON dari PlayCanvas
    if (this.dataJson) {

        var controller = new AbortController();

        var timeout = setTimeout(function() {

            controller.abort();

        }, 5000);

        try {

            var response = await fetch(

                this.dataJson.getFileUrl(),

                {
                    cache: 'no-store',
                    signal: controller.signal
                }

            );

            if (!response.ok) {

                throw new Error('Gagal fetch');
            }

            data = validasi(await response.json());

            source = 'Cloud JSON';

            try {

                localStorage.setItem(

                    'parkirar_42240181',

                    JSON.stringify(data)
                );

            } catch(err) {}

        } catch(err) {

            console.warn(
                'Cloud JSON gagal dimuat'
            );

        } finally {

            clearTimeout(timeout);
        }
    }

    // Menggunakan cache saat offline
    if (!data) {

        try {

            var cache = localStorage.getItem(
                'parkirar_42240181'
            );

            if (cache) {

                data = validasi(
                    JSON.parse(cache)
                );

                source = 'Cache offline';
            }

        } catch(err) {}
    }

    // Menggunakan resource bawaan
    if (
        !data &&
        this.dataJson &&
        this.dataJson.resource
    ) {

        try {

            data = validasi(
                this.dataJson.resource
            );

            source = 'JSON aset';

        } catch(err) {}
    }

    if (this.dead) return;

    this.data = data ||
        Object.assign({}, this.defaults);

    this.panjang = this.data.panjang_garasi;

    this.lebar = this.data.lebar_garasi;

    this.el('p-source').textContent = source;

    this.loading = false;

    this.refresh(false);
};

// ======================================
// FPS REAL-TIME
// ======================================

ParkirAR.prototype.update = function(dt) {

    if (this.dead) return;

    this.frame++;

    var now = performance.now();

    var elapsed =
        (now - this.lastFPS) / 1000;

    if (elapsed >= 1) {

        var fps = Math.round(
            this.frame / elapsed
        );

        this.el('p-fps').textContent =
            'FPS: ' + fps;

        this.frame = 0;

        this.lastFPS = now;
    }
};
