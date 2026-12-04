(function () {
    "use strict";

    function initAdminAccountEdit() {
        const btn = document.getElementById("adminEditAccountDetailsBtn");
        if (!btn) return;
        btn.addEventListener("click", openAdminAccountEditModal);
    }

    function openAdminAccountEditModal() {
        if (document.getElementById("adminAccountEditOverlay")) return;

        const overlay = document.createElement("div");
        overlay.id = "adminAccountEditOverlay";
        overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(20,2,8,0.7);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;";

        overlay.innerHTML = `
            <div style="width:100%;max-width:450px;background:#fffaf5;border:1.5px solid #E2B887;border-radius:22px;padding:26px 24px;box-shadow:0 24px 60px rgba(20,2,8,0.45);color:#2E1416;position:relative;">
                <button id="aaeCloseBtn" type="button" aria-label="Close" style="position:absolute;top:16px;right:16px;border:none;background:rgba(124,27,52,0.08);color:#4f0a1b;width:32px;height:32px;border-radius:50%;font-size:16px;font-weight:700;cursor:pointer;">✕</button>
                <div style="font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#7C1B34;margin-bottom:6px;">Master Admin Security</div>
                <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#3A010D;">Edit Account Details</h2>
                <p id="aaeSubtitle" style="margin:0 0 18px;font-size:13px;color:#6E4A4E;line-height:1.5;">
                    Enter your current password to unlock and edit your administrator account details.
                </p>

                <div id="aaeStep1" style="display:flex;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Current Password</label>
                        <input id="aaeCurrentPwd" type="password" placeholder="Enter current password" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                    </div>
                    <div id="aaeStep1Msg" style="font-size:12.5px;font-weight:600;min-height:18px;color:#b91c1c;"></div>
                    <button id="aaeVerifyPwdBtn" type="button" style="width:100%;padding:12px;border:none;border-radius:14px;background:linear-gradient(135deg,#7C1B34 0%,#5B1024 100%);color:#fff;font-size:14px;font-weight:800;cursor:pointer;">
                        Verify Password
                    </button>
                </div>

                <div id="aaeStep2" style="display:none;flex-direction:column;gap:12px;">
                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Full Name</label>
                        <input id="aaeNameInput" type="text" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                    </div>
                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Mobile Number</label>
                        <input id="aaePhoneInput" type="tel" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                    </div>
                    <div>
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Email ID</label>
                        <div style="display:flex;gap:8px;">
                            <input id="aaeEmailInput" type="email" style="flex:1;min-width:0;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;">
                            <button id="aaeSendOtpBtn" type="button" style="display:none;padding:10px 14px;border:none;border-radius:12px;background:#7C1B34;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Send OTP</button>
                        </div>
                    </div>
                    <div id="aaeOtpRow" style="display:none;">
                        <label style="display:block;font-size:12px;font-weight:700;color:#4f0a1b;margin-bottom:5px;">Email OTP</label>
                        <input id="aaeOtpInput" type="text" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit OTP" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #DFCFC0;border-radius:12px;font-size:14px;background:#fff;letter-spacing:3px;font-weight:700;">
                    </div>
                    <div id="aaeStep2Msg" style="font-size:12.5px;font-weight:600;min-height:18px;color:#7C1B34;"></div>
                    <button id="aaeSaveBtn" type="button" style="width:100%;padding:12px;border:none;border-radius:14px;background:linear-gradient(135deg,#7C1B34 0%,#5B1024 100%);color:#fff;font-size:14px;font-weight:800;cursor:pointer;">
                        Save Changes
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        let originalEmail = "";
        const closeBtn = document.getElementById("aaeCloseBtn");
        const step1 = document.getElementById("aaeStep1");
        const step2 = document.getElementById("aaeStep2");
        const subtitle = document.getElementById("aaeSubtitle");
        const pwdEl = document.getElementById("aaeCurrentPwd");
        const verifyBtn = document.getElementById("aaeVerifyPwdBtn");
        const msg1 = document.getElementById("aaeStep1Msg");

        const nameEl = document.getElementById("aaeNameInput");
        const phoneEl = document.getElementById("aaePhoneInput");
        const emailEl = document.getElementById("aaeEmailInput");
        const sendOtpBtn = document.getElementById("aaeSendOtpBtn");
        const otpRow = document.getElementById("aaeOtpRow");
        const otpEl = document.getElementById("aaeOtpInput");
        const msg2 = document.getElementById("aaeStep2Msg");
        const saveBtn = document.getElementById("aaeSaveBtn");

        closeBtn.addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });

        verifyBtn.addEventListener("click", async () => {
            const password = pwdEl.value;
            if (!password) {
                msg1.textContent = "Please enter your current password.";
                return;
            }
            verifyBtn.disabled = true;
            verifyBtn.textContent = "Verifying...";
            msg1.textContent = "";
            try {
                const res = await fetch("/api/admin/profile/verify-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ password })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Incorrect password.");
                const p = data.profile || {};
                nameEl.value = p.name || "";
                phoneEl.value = p.phone || "";
                emailEl.value = p.email || "";
                originalEmail = String(p.email || "").trim().toLowerCase();
                step1.style.display = "none";
                step2.style.display = "flex";
                subtitle.textContent = "Update your name, mobile number, or email address below.";
            } catch (err) {
                msg1.textContent = err.message || "Verification failed.";
                verifyBtn.disabled = false;
                verifyBtn.textContent = "Verify Password";
            }
        });

        emailEl.addEventListener("input", () => {
            const changed = emailEl.value.trim().toLowerCase() !== originalEmail;
            sendOtpBtn.style.display = changed ? "inline-block" : "none";
            if (!changed) otpRow.style.display = "none";
        });

        sendOtpBtn.addEventListener("click", async () => {
            const email = emailEl.value.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                msg2.style.color = "#b91c1c";
                msg2.textContent = "Please enter a valid email address.";
                return;
            }
            sendOtpBtn.disabled = true;
            sendOtpBtn.textContent = "Sending...";
            msg2.textContent = "";
            try {
                const res = await fetch("/api/admin/profile/send-email-otp", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ email })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Failed to send OTP.");
                otpRow.style.display = "block";
                msg2.style.color = "#166534";
                msg2.textContent = "OTP sent to " + email;
                sendOtpBtn.textContent = "Resend OTP";
            } catch (err) {
                msg2.style.color = "#b91c1c";
                msg2.textContent = err.message || "Failed to send OTP.";
                sendOtpBtn.textContent = "Send OTP";
            } finally {
                sendOtpBtn.disabled = false;
            }
        });

        saveBtn.addEventListener("click", async () => {
            const name = nameEl.value.trim();
            const phone = phoneEl.value.trim();
            const email = emailEl.value.trim();
            const otp = otpEl.value.trim();
            if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                msg2.style.color = "#b91c1c";
                msg2.textContent = "Please enter a valid name and email address.";
                return;
            }
            saveBtn.disabled = true;
            saveBtn.textContent = "Saving...";
            msg2.textContent = "";
            try {
                const res = await fetch("/api/admin/profile/update", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ name, phone, email, otp })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Failed to save changes.");
                msg2.style.color = "#166534";
                msg2.textContent = "Account details updated!";
                setTimeout(() => window.location.reload(), 600);
            } catch (err) {
                msg2.style.color = "#b91c1c";
                msg2.textContent = err.message || "Failed to save changes.";
                saveBtn.disabled = false;
                saveBtn.textContent = "Save Changes";
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initAdminAccountEdit);
    } else {
        initAdminAccountEdit();
    }
})();
