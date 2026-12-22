/**
 * SLOGON ACADEMY - Volumetric 3D Metallic Gold Crown Renderer
 * Butter-smooth 60/120fps 360-degree rotating & floating 3D royal gold crown.
 */
(function () {
    "use strict";

    function goldColor(light, isInner) {
        var t = Math.max(0, Math.min(1, light));
        if (isInner) t *= 0.56;
        var stops = [
            [0.00, 88, 48, 8],
            [0.26, 158, 98, 18],
            [0.54, 224, 170, 56],
            [0.78, 250, 218, 114],
            [0.92, 255, 246, 196],
            [1.00, 255, 253, 236]
        ];
        for (var i = 0; i < stops.length - 1; i++) {
            var a = stops[i], b = stops[i + 1];
            if (t >= a[0] && t <= b[0]) {
                var u = (t - a[0]) / (b[0] - a[0] || 1);
                var r = Math.round(a[1] + (b[1] - a[1]) * u);
                var g = Math.round(a[2] + (b[2] - a[2]) * u);
                var bl = Math.round(a[3] + (b[3] - a[3]) * u);
                return "rgb(" + r + "," + g + "," + bl + ")";
            }
        }
        return "rgb(224,170,56)";
    }

    function initCrownCanvas(canvas) {
        if (!canvas || canvas.dataset.crownBound === "1") return;
        canvas.dataset.crownBound = "1";

        var ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        var cssW = Number(canvas.getAttribute("width")) || 60;
        var cssH = Number(canvas.getAttribute("height")) || 48;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);

        function syncCanvasSize() {
            var w = canvas.clientWidth || Number(canvas.getAttribute("width")) || 60;
            var h = canvas.clientHeight || Number(canvas.getAttribute("height")) || 48;
            cssW = w;
            cssH = h;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            var targetW = Math.round(cssW * dpr);
            var targetH = Math.round(cssH * dpr);
            if (canvas.width !== targetW || canvas.height !== targetH) {
                canvas.width = targetW;
                canvas.height = targetH;
            }
        }
        syncCanvasSize();
        window.addEventListener("resize", syncCanvasSize, { passive: true });

        var startTime = null;
        var tiltX = 0.25;
        var cosT = Math.cos(tiltX);
        var sinT = Math.sin(tiltX);

        function project(x, y, z, cx, cy, scale) {
            var ry = y * cosT - z * sinT;
            var rz = y * sinT + z * cosT;
            var fov = 4.6;
            var p = fov / (fov + rz * 0.35);
            return {
                x: cx + x * scale * p,
                y: cy + ry * scale * p,
                z: rz,
                p: p
            };
        }

        function drawFrame(now) {
            if (!document.body.contains(canvas)) return;
            requestAnimationFrame(drawFrame);

            // Skip work while tab/section is hidden
            if (document.hidden || canvas.offsetParent === null) return;
            if (startTime === null) startTime = now;

            var elapsed = (now - startTime) * 0.001;
            var rotY = (elapsed * 0.85) % (Math.PI * 2);
            var floatY = Math.sin(elapsed * 2.1) * 2.8;

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, cssW, cssH);

            var cx = cssW * 0.5;
            var cy = cssH * 0.56 + floatY;
            var scale = Math.min(cssW, cssH) * 0.38;

            var glowGrad = ctx.createRadialGradient(
                cx, cy + scale * 0.58 - floatY * 0.4, 1,
                cx, cy + scale * 0.58 - floatY * 0.4, scale * 0.96
            );
            glowGrad.addColorStop(0, "rgba(180, 105, 14, 0.30)");
            glowGrad.addColorStop(0.55, "rgba(253, 224, 71, 0.16)");
            glowGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
            ctx.fillStyle = glowGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy + scale * 0.58 - floatY * 0.4, scale * 0.96, scale * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();

            var primitives = [];
            var rTop = 1.02;
            var rBot = 0.95;
            var bandTop = 0.06;
            var bandBot = 0.54;
            var segs = 48;
            var stepA = (Math.PI * 2) / segs;
            var overlapA = 0.012; // prevents sub-pixel hairline gaps without shimmering strokes
            var spikeCount = 8;

            // Royal maroon velvet inner cushion
            var velvetTop = project(0, bandTop - 0.18, 0, cx, cy, scale);
            var velvetBaseL = project(-0.78, bandTop + 0.1, 0, cx, cy, scale);
            var velvetBaseR = project(0.78, bandTop + 0.1, 0, cx, cy, scale);
            primitives.push({
                z: -0.05,
                type: "velvet",
                cx: cx,
                topY: velvetTop.y,
                baseY: velvetBaseL.y,
                rx: (velvetBaseR.x - velvetBaseL.x) * 0.5
            });

            // Smooth tapered circular gold base band
            for (var i = 0; i < segs; i++) {
                var a0 = rotY + i * stepA - overlapA;
                var a1 = rotY + (i + 1) * stepA + overlapA;
                var am = rotY + (i + 0.5) * stepA;

                var pTL = project(Math.sin(a0) * rTop, bandTop, Math.cos(a0) * rTop, cx, cy, scale);
                var pTR = project(Math.sin(a1) * rTop, bandTop, Math.cos(a1) * rTop, cx, cy, scale);
                var pBR = project(Math.sin(a1) * rBot, bandBot, Math.cos(a1) * rBot, cx, cy, scale);
                var pBL = project(Math.sin(a0) * rBot, bandBot, Math.cos(a0) * rBot, cx, cy, scale);

                var nx = Math.sin(am), nz = Math.cos(am);
                var isFront = nz > -0.08;
                var keyLight = Math.max(0, nx * -0.55 + nz * 0.78);
                var rimLight = Math.max(0, nx * 0.65 + nz * 0.35) * 0.55;
                var spec = Math.pow(Math.max(0, nx * -0.35 + nz * 0.93), 10) * 0.45;
                var lightVal = 0.28 + keyLight * 0.56 + rimLight + spec;

                primitives.push({
                    z: (pTL.z + pTR.z + pBR.z + pBL.z) * 0.25,
                    type: "quad",
                    pts: [pTL, pTR, pBR, pBL],
                    fill: goldColor(lightVal, !isFront)
                });
            }

            // Two raised horizontal ribbed gold rings
            var ribYs = [bandTop + 0.1, bandBot - 0.07];
            for (var rIdx = 0; rIdx < ribYs.length; rIdx++) {
                var ryCenter = ribYs[rIdx];
                var ribR = (rIdx === 0 ? rTop : rBot) * 1.045;
                var ribHalfH = 0.04;
                for (var j = 0; j < segs; j++) {
                    var ram = rotY + (j + 0.5) * stepA;
                    var rnx = Math.sin(ram), rnz = Math.cos(ram);
                    if (rnz < -0.1) continue;

                    var ra0 = rotY + j * stepA - overlapA;
                    var ra1 = rotY + (j + 1) * stepA + overlapA;
                    var rx0 = Math.sin(ra0) * ribR, rz0 = Math.cos(ra0) * ribR;
                    var rx1 = Math.sin(ra1) * ribR, rz1 = Math.cos(ra1) * ribR;

                    var qTL = project(rx0, ryCenter - ribHalfH, rz0, cx, cy, scale);
                    var qTR = project(rx1, ryCenter - ribHalfH, rz1, cx, cy, scale);
                    var qBR = project(rx1, ryCenter + ribHalfH, rz1, cx, cy, scale);
                    var qBL = project(rx0, ryCenter + ribHalfH, rz0, cx, cy, scale);

                    var rLight = 0.36 + Math.max(0, rnx * -0.45 + rnz * 0.88) * 0.64;
                    primitives.push({
                        z: (qTL.z + qTR.z + qBR.z + qBL.z) * 0.25 + 0.02,
                        type: "quad",
                        pts: [qTL, qTR, qBR, qBL],
                        fill: goldColor(rLight, false)
                    });
                }
            }

            // 8 Curved Spikes + Band Jewels + Spherical Gold Ball Finials
            var spikeHalfSpan = (Math.PI / spikeCount) * 0.92;
            var tipY = -0.72;
            var tipR = rTop * 1.07;

            for (var k = 0; k < spikeCount; k++) {
                var centerA = rotY + (k / spikeCount) * Math.PI * 2;
                var leftA = centerA - spikeHalfSpan;
                var rightA = centerA + spikeHalfSpan;

                var bL = project(Math.sin(leftA) * rTop, bandTop + 0.02, Math.cos(leftA) * rTop, cx, cy, scale);
                var bM = project(Math.sin(centerA) * rTop, bandTop + 0.01, Math.cos(centerA) * rTop, cx, cy, scale);
                var bR = project(Math.sin(rightA) * rTop, bandTop + 0.02, Math.cos(rightA) * rTop, cx, cy, scale);
                var tip = project(Math.sin(centerA) * tipR, tipY, Math.cos(centerA) * tipR, cx, cy, scale);

                var snx = Math.sin(centerA), snz = Math.cos(centerA);
                var sFront = snz >= -0.05;
                var sLight = 0.32 + Math.max(0, snx * -0.5 + snz * 0.84) * 0.64 + Math.pow(Math.max(0, snz), 6) * 0.18;

                var midL = project(
                    Math.sin((leftA + centerA) * 0.5) * (rTop * 1.01),
                    (bandTop + tipY) * 0.42,
                    Math.cos((leftA + centerA) * 0.5) * (rTop * 1.01),
                    cx, cy, scale
                );
                var midR = project(
                    Math.sin((rightA + centerA) * 0.5) * (rTop * 1.01),
                    (bandTop + tipY) * 0.42,
                    Math.cos((rightA + centerA) * 0.5) * (rTop * 1.01),
                    cx, cy, scale
                );

                primitives.push({
                    z: (bM.z + tip.z) * 0.5,
                    type: "spike",
                    bL: bL, bM: bM, bR: bR, midL: midL, midR: midR, tip: tip,
                    fill: goldColor(sLight, !sFront),
                    border: sFront ? "rgba(128, 76, 12, 0.42)" : "rgba(72, 40, 6, 0.48)"
                });

                var ballPos = project(Math.sin(centerA) * tipR, tipY - 0.06, Math.cos(centerA) * tipR, cx, cy, scale);
                primitives.push({
                    z: ballPos.z + 0.04,
                    type: "orb",
                    x: ballPos.x,
                    y: ballPos.y,
                    r: Math.max(2.3, scale * 0.112 * ballPos.p),
                    isFront: sFront
                });

                // Smoothly fade jewels around the horizon instead of popping
                if (snz > 0.04) {
                    var gemAlpha = Math.min(1, (snz - 0.04) * 5);
                    var gemPos = project(
                        Math.sin(centerA) * ((rTop + rBot) * 0.515),
                        (bandTop + bandBot) * 0.52,
                        Math.cos(centerA) * ((rTop + rBot) * 0.515),
                        cx, cy, scale
                    );
                    primitives.push({
                        z: gemPos.z + 0.05,
                        type: "gem",
                        x: gemPos.x,
                        y: gemPos.y,
                        r: Math.max(1.7, scale * 0.068 * gemPos.p),
                        isRuby: k % 2 === 0,
                        alpha: gemAlpha
                    });
                }
            }

            primitives.sort(function (a, b) {
                return a.z - b.z;
            });

            for (var pIdx = 0; pIdx < primitives.length; pIdx++) {
                var prim = primitives[pIdx];
                if (prim.type === "velvet") {
                    var vg = ctx.createRadialGradient(prim.cx, prim.topY + 4, 1, prim.cx, prim.baseY, prim.rx);
                    vg.addColorStop(0, "#9E1B3B");
                    vg.addColorStop(0.55, "#5B0F23");
                    vg.addColorStop(1, "#2A030D");
                    ctx.fillStyle = vg;
                    ctx.beginPath();
                    ctx.ellipse(prim.cx, prim.baseY, Math.max(4, prim.rx), Math.max(4, (prim.baseY - prim.topY) * 1.05), 0, Math.PI, Math.PI * 2);
                    ctx.fill();
                } else if (prim.type === "quad") {
                    ctx.beginPath();
                    ctx.moveTo(prim.pts[0].x, prim.pts[0].y);
                    ctx.lineTo(prim.pts[1].x, prim.pts[1].y);
                    ctx.lineTo(prim.pts[2].x, prim.pts[2].y);
                    ctx.lineTo(prim.pts[3].x, prim.pts[3].y);
                    ctx.closePath();
                    ctx.fillStyle = prim.fill;
                    ctx.fill();
                } else if (prim.type === "spike") {
                    ctx.beginPath();
                    ctx.moveTo(prim.bL.x, prim.bL.y);
                    ctx.quadraticCurveTo(prim.midL.x, prim.midL.y, prim.tip.x, prim.tip.y);
                    ctx.quadraticCurveTo(prim.midR.x, prim.midR.y, prim.bR.x, prim.bR.y);
                    ctx.lineTo(prim.bM.x, prim.bM.y);
                    ctx.closePath();
                    ctx.fillStyle = prim.fill;
                    ctx.fill();
                    ctx.strokeStyle = prim.border;
                    ctx.lineWidth = 0.75;
                    ctx.stroke();
                } else if (prim.type === "orb") {
                    var og = ctx.createRadialGradient(
                        prim.x - prim.r * 0.32,
                        prim.y - prim.r * 0.34,
                        prim.r * 0.08,
                        prim.x,
                        prim.y,
                        prim.r
                    );
                    if (prim.isFront) {
                        og.addColorStop(0, "#FFFFFF");
                        og.addColorStop(0.28, "#FFF3B8");
                        og.addColorStop(0.68, "#D49B2A");
                        og.addColorStop(1, "#6E4309");
                    } else {
                        og.addColorStop(0, "#FFE99B");
                        og.addColorStop(0.45, "#B77C1E");
                        og.addColorStop(1, "#4E2D05");
                    }
                    ctx.beginPath();
                    ctx.arc(prim.x, prim.y, prim.r, 0, Math.PI * 2);
                    ctx.fillStyle = og;
                    ctx.fill();
                    ctx.strokeStyle = "rgba(105, 62, 10, 0.45)";
                    ctx.lineWidth = 0.6;
                    ctx.stroke();
                } else if (prim.type === "gem") {
                    ctx.save();
                    ctx.globalAlpha = prim.alpha;
                    var gg = ctx.createRadialGradient(
                        prim.x - prim.r * 0.3,
                        prim.y - prim.r * 0.3,
                        prim.r * 0.1,
                        prim.x,
                        prim.y,
                        prim.r
                    );
                    if (prim.isRuby) {
                        gg.addColorStop(0, "#FFD1D1");
                        gg.addColorStop(0.35, "#E11D48");
                        gg.addColorStop(1, "#5B0A1F");
                    } else {
                        gg.addColorStop(0, "#D1F4FF");
                        gg.addColorStop(0.35, "#0284C7");
                        gg.addColorStop(1, "#172554");
                    }
                    ctx.beginPath();
                    ctx.arc(prim.x, prim.y, prim.r, 0, Math.PI * 2);
                    ctx.fillStyle = gg;
                    ctx.fill();
                    ctx.strokeStyle = "#FFF1C1";
                    ctx.lineWidth = 0.65;
                    ctx.stroke();
                    ctx.restore();
                }
            }
        }

        requestAnimationFrame(drawFrame);
    }

    function bootCrowns() {
        document.querySelectorAll("canvas[data-crown-3d]").forEach(initCrownCanvas);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bootCrowns);
    } else {
        bootCrowns();
    }
})();
