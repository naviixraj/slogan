(function () {
    "use strict";

    async function checkProfileSetup() {
        try {
            const res = await fetch("/api/me", { credentials: "same-origin", cache: "no-store" });
            if (!res.ok) return;
            const data = await res.json();
            if (!data) return;
            if (data.candidate) {
                const email = String(data.candidate.email || "").trim().toLowerCase();
                let avatarSrc = (data.candidate.picture || data.candidate.avatarUrl) || "";
                if (!avatarSrc && email && window.crypto && window.crypto.subtle) {
                    const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
                    const hash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
                    avatarSrc = `https://gravatar.com/avatar/${hash}?s=160&d=404`;
                }
                if (avatarSrc) {
                    const name = String(data.candidate.name || data.candidate.userId || "ST").trim();
                    const inits = name.split(/\s+/).map(w => w[0]).join("").toUpperCase().slice(0, 2) || "ST";
                    ["mobileProfileAvatar", "adminMobileAvatar", "sidebarAvatar", "profileAvatar"].forEach(id => {
                        const el = document.getElementById(id);
                        if (el) {
                            const img = document.createElement("img");
                            img.src = avatarSrc;
                            img.alt = "Profile";
                            img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;";
                            img.onerror = () => { el.textContent = inits; };
                            el.innerHTML = "";
                            el.appendChild(img);
                        }
                    });
                }
            }
            if (!data.needsProfileSetup) return;
            showProfileSetupModal(data.candidate || {});
        } catch (_) {}
    }

    function showProfileSetupModal(candidate) {
        if (document.getElementById("oneTimeProfileSetupOverlay")) return;

        const overlay = document.createElement("div");
        overlay.id = "oneTimeProfileSetupOverlay";
        overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(20,2,8,0.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;";

        overlay.innerHTML = `
            <div style="width:100%;max-width:440px;background:#fffaf5;border:1.5px solid #E2B887;border-radius:22px;padding:26px 24px;box-shadow:0 24px 60px rgba(20,2,8,0.45);font-family:inherit;color:#2E1416;">
                <div style="font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#7C1B34;margin-bottom:6px;">One-Time Account Verification</div>
                <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#3A010D;">Complete Your Profile</h2>
                <p style="margin:0 0 18px;font-size:13px;color:#6E4A4E;line-height:1.5;">
                    Enter your name, email, and phone number. These details can only be set once and will be locked after OTP verification.
                </p>

                <div style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Full Name</label>
                        <input id="psNameInput" type="text" placeholder="Enter your full name" value="" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                    </div>

                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Phone Number</label>
                        <input id="psPhoneInput" type="tel" placeholder="Enter your phone number" value="" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                    </div>

                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Email ID</label>
                        <div style="display:flex;gap:8px;">
                            <input id="psEmailInput" type="email" placeholder="Enter your email address" value="" style="flex:1;min-width:0;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                            <button id="psSendOtpBtn" type="button" style="padding:10px 14px;border:none;border-radius:12px;background:#7C1B34;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Send OTP</button>
                        </div>
                    </div>

                    <div id="psOtpRow" style="display:none;">
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Email OTP</label>
                        <input id="psOtpInput" type="text" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit OTP" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;letter-spacing:3px;font-weight:700;">
                    </div>

                    <div id="psStatusMsg" style="font-size:12.5px;font-weight:600;min-height:18px;color:#7C1B34;"></div>

                    <button id="psSubmitBtn" type="button" disabled style="width:100%;padding:12px;border:none;border-radius:14px;background:linear-gradient(135deg,#7C1B34 0%,#5B1024 100%);color:#fff;font-size:14px;font-weight:800;cursor:pointer;opacity:0.55;">
                        Verify & Lock Profile
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const nameEl = document.getElementById("psNameInput");
        const phoneEl = document.getElementById("psPhoneInput");
        const emailEl = document.getElementById("psEmailInput");
        const sendOtpBtn = document.getElementById("psSendOtpBtn");
        const otpRow = document.getElementById("psOtpRow");
        const otpEl = document.getElementById("psOtpInput");
        const statusEl = document.getElementById("psStatusMsg");
        const submitBtn = document.getElementById("psSubmitBtn");

        if (candidate && candidate.name && candidate.name !== "Master Administrator" && candidate.name !== "For checking") {
            nameEl.value = candidate.name;
        }

        sendOtpBtn.addEventListener("click", async () => {
            const email = emailEl.value.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                statusEl.style.color = "#b91c1c";
                statusEl.textContent = "Please enter a valid email address.";
                return;
            }
            sendOtpBtn.disabled = true;
            sendOtpBtn.textContent = "Sending...";
            statusEl.textContent = "";
            try {
                const res = await fetch("/api/account/profile-setup/send-otp", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ email })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Failed to send OTP.");
                otpRow.style.display = "block";
                submitBtn.disabled = false;
                submitBtn.style.opacity = "1";
                statusEl.style.color = "#166534";
                statusEl.textContent = "OTP sent to " + email + ". Check your inbox.";
                sendOtpBtn.textContent = "Resend OTP";
            } catch (err) {
                statusEl.style.color = "#b91c1c";
                statusEl.textContent = err.message || "Failed to send OTP.";
                sendOtpBtn.textContent = "Send OTP";
            } finally {
                sendOtpBtn.disabled = false;
            }
        });

        submitBtn.addEventListener("click", async () => {
            const name = nameEl.value.trim();
            const phone = phoneEl.value.trim();
            const email = emailEl.value.trim();
            const otp = otpEl.value.trim();
            if (!name || !phone || !email || !otp) {
                statusEl.style.color = "#b91c1c";
                statusEl.textContent = "Please fill in all fields and enter the OTP.";
                return;
            }
            submitBtn.disabled = true;
            submitBtn.textContent = "Verifying...";
            statusEl.textContent = "";
            try {
                const res = await fetch("/api/account/profile-setup/complete", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ name, email, phone, otp })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Verification failed.");
                statusEl.style.color = "#166534";
                statusEl.textContent = "Profile verified and locked!";
                setTimeout(() => window.location.reload(), 600);
            } catch (err) {
                statusEl.style.color = "#b91c1c";
                statusEl.textContent = err.message || "Verification failed.";
                submitBtn.disabled = false;
                submitBtn.textContent = "Verify & Lock Profile";
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", checkProfileSetup);
    } else {
        checkProfileSetup();
    }
})();
