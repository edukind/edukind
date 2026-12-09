document.documentElement.classList.remove("no-js");

// Mobile menu
const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
const menuIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

function setMenu(open) {
  nav.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  toggle.innerHTML = open ? closeIcon : menuIcon;
}
if (toggle && nav) {
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
}

// Header shadow on scroll
const header = document.querySelector(".site-header");
const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Reveal on scroll
const revealEls = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("in"));
}

// Donation widget
const donateBtn = document.getElementById("donate-btn");
if (donateBtn) {
  let frequency = "monthly";
  let amount = 1500;
  let presetAmount = 1500;
  const otherInput = document.getElementById("donate-other");
  const note = document.querySelector("#donate-note span");
  const amountInput = document.getElementById("donate-amount");
  const frequencyInput = document.getElementById("donate-frequency");
  const notes = {
    monthly: "Monthly gifts help us plan a child's support for the whole school year.",
    once: "A one-time gift goes straight to school fees, books or tutoring where it's needed most.",
  };
  const fmt = (n) => "₹" + n.toLocaleString("en-IN");
  const render = () => {
    donateBtn.textContent = `Donate ${fmt(amount)}${frequency === "monthly" ? " monthly" : ""}`;
    note.textContent = notes[frequency];
    if (amountInput) amountInput.value = String(amount);
    if (frequencyInput) frequencyInput.value = frequency;
  };
  document.querySelectorAll("[data-frequency]").forEach((b) => b.addEventListener("click", () => {
    frequency = b.dataset.frequency;
    document.querySelectorAll("[data-frequency]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    // Any amount: from 500 a month for sponsorships, from 100 for one-time gifts.
    if (otherInput) {
      const once = frequency === "once";
      otherInput.min = once ? "100" : "500";
      const range = document.getElementById("other-amount-range");
      if (range) range.textContent = once ? "(₹100 to ₹5,00,000)" : "(₹500 to ₹5,00,000 a month)";
    }
    render();
  }));
  const selectPreset = (value) => {
    presetAmount = amount = value;
    document.querySelectorAll("[data-amount]").forEach((x) => x.setAttribute("aria-pressed", String(Number(x.dataset.amount) === value)));
  };
  document.querySelectorAll("[data-amount]").forEach((b) => b.addEventListener("click", () => {
    if (otherInput) otherInput.value = "";
    selectPreset(Number(b.dataset.amount));
    render();
  }));
  if (otherInput) otherInput.addEventListener("input", () => {
    const value = Math.floor(Number(otherInput.value));
    if (otherInput.value && value > 0) {
      amount = value;
      document.querySelectorAll("[data-amount]").forEach((x) => x.setAttribute("aria-pressed", "false"));
    } else {
      selectPreset(presetAmount);
    }
    render();
  });
}

// "Start fundraising" preselects that option in the volunteer form
document.querySelectorAll("[data-interest]").forEach((a) => a.addEventListener("click", () => {
  const select = document.getElementById("volunteer-interest");
  if (select) select.value = a.dataset.interest;
}));

// Website forms. Each submission reaches Salesforce, where a flow creates the
// supporter and their sponsorship, gift or volunteer follow-up.
// Donations: when online payment is switched on (data-razorpay-key is set), the
// form asks EduKind's Salesforce site for a Razorpay order or subscription and
// opens Razorpay Checkout. Otherwise, or if that fails, it falls back to
// Web-to-Lead and the team follows up to collect the payment.
let razorpayScript;
const loadRazorpay = () => razorpayScript || (razorpayScript = new Promise((resolve, reject) => {
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = () => resolve(window.Razorpay);
  s.onerror = () => { razorpayScript = null; reject(new Error("checkout.js failed to load")); };
  document.head.appendChild(s);
}));

const startPayment = async (form, data) => {
  const key = form.dataset.razorpayKey;
  const api = form.dataset.paymentApi;
  if (!key || !api) return null;
  const body = {
    firstName: (data.get("first_name") || "").trim(),
    lastName: (data.get("last_name") || "").trim(),
    email: (data.get("email") || "").trim(),
    phone: (data.get("phone") || "").trim(),
    amount: Number(data.get("00NkO00000EXeLH")),
    frequency: data.get("00NkO00000EUNKJ"),
  };
  const [Razorpay, res] = await Promise.all([
    loadRazorpay(),
    // Sent as a plain form post so the browser makes a "simple" cross-site
    // request (no preflight); Salesforce reads the fields from it.
    fetch(api, { method: "POST", body: new URLSearchParams(body) }),
  ]);
  const result = await res.json();
  if (!result.ok) {
    // A validation message from Salesforce is shown to the donor as is.
    if (res.status === 400) return { error: result.error };
    throw new Error(result.error || "payment setup failed");
  }
  return new Promise((resolve) => {
    const options = {
      key,
      name: "EduKind",
      description: body.frequency === "monthly" ? "Monthly child sponsorship" : "Donation",
      prefill: { name: `${body.firstName} ${body.lastName}`.trim(), email: body.email, contact: body.phone },
      theme: { color: "#1f5f6b" },
      handler: () => resolve({ paid: true }),
      modal: { ondismiss: () => resolve({ paid: false }) },
    };
    if (result.kind === "subscription") options.subscription_id = result.id;
    else { options.order_id = result.id; options.amount = result.amount * 100; options.currency = "INR"; }
    const checkout = new Razorpay(options);
    checkout.on("payment.failed", () => {}); // Checkout shows the error and lets the donor retry.
    checkout.open();
  });
};

const paymentForm = document.querySelector("form[data-razorpay-key]");
const secureText = paymentForm && paymentForm.querySelector(".secure-text");
if (paymentForm && paymentForm.dataset.razorpayKey && secureText) {
  secureText.textContent = "Pay securely with UPI, card or netbanking via Razorpay";
}

const goToThankYou = (kind, firstName, amount, frequency) => {
  const params = new URLSearchParams({ kind, name: firstName });
  if (amount) params.set("amount", amount);
  if (frequency) params.set("frequency", frequency);
  window.location.href = `thank-you.html?${params}`;
};

document.querySelectorAll("form.sf-form").forEach((form) => {
  const status = form.querySelector(".form-status");
  const button = form.querySelector('button[type="submit"]');
  const clear = () => form.querySelectorAll('input:not([type="hidden"])').forEach((i) => { i.value = ""; });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new URLSearchParams(new FormData(form));
    const firstName = (data.get("first_name") || "").trim();
    button.disabled = true;
    status.classList.remove("error");
    status.textContent = "Sending…";
    try {
      // Volunteers: sent to EduKind's Salesforce site, which records the sign-up and
      // answers, so the visitor only sees "thank you" once it has really been saved.
      if (form.dataset.kind === "volunteer" && form.dataset.signupApi) {
        const body = {
          firstName: firstName,
          lastName: (data.get("last_name") || "").trim(),
          email: (data.get("email") || "").trim(),
          phone: (data.get("phone") || "").trim(),
          interest: data.get("00NkO00000EVMwM") || "",
        };
        const res = await fetch(form.dataset.signupApi, { method: "POST", body: new URLSearchParams(body) });
        let result = {};
        try { result = await res.json(); } catch (e) { /* not JSON: treated as a failure below */ }
        if (!res.ok || !result.ok) {
          status.classList.add("error");
          status.textContent = result.error || "Sorry, that didn't go through. Please try again or email hello@edukind.org.";
          return;
        }
        goToThankYou("volunteer", firstName);
        return;
      }
      if (form.dataset.kind === "donation") {
        let payment = null;
        try {
          payment = await startPayment(form, data);
        } catch (err) {
          console.warn("EduKind: online payment unavailable, sending as a pledge instead.", err);
          payment = null; // fall back to Web-to-Lead below
        }
        if (payment && payment.error) {
          status.classList.add("error");
          status.textContent = payment.error;
          return;
        }
        if (payment) {
          if (payment.paid) {
            goToThankYou("paid", firstName, data.get("00NkO00000EXeLH"), data.get("00NkO00000EUNKJ"));
          } else {
            status.textContent = "Payment not completed. You can try again whenever you're ready.";
          }
          return;
        }
      }
      // Salesforce does not send CORS headers, so the response can't be read;
      // a resolved request means it was delivered.
      await fetch(form.action, { method: "POST", mode: "no-cors", body: data });
      if (form.dataset.kind === "volunteer") goToThankYou("volunteer", firstName);
      else goToThankYou("pledge", firstName, data.get("00NkO00000EXeLH"), data.get("00NkO00000EUNKJ"));
    } catch (err) {
      status.classList.add("error");
      status.textContent = "Sorry, that didn't go through. Please try again or email hello@edukind.org.";
    } finally {
      button.disabled = false;
    }
  });
});

// Apply for support (apply.html): sent to EduKind's Salesforce site, which records the
// application and answers, so the family only sees "thank you" once it has been saved.
const applyForm = document.getElementById("apply-form");
if (applyForm && applyForm.dataset.applyApi) {
  const status = applyForm.querySelector(".form-status");
  const button = applyForm.querySelector('button[type="submit"]');
  applyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!applyForm.reportValidity()) return;
    const data = new FormData(applyForm);
    const body = new URLSearchParams();
    data.forEach((value, key) => body.set(key, String(value).trim()));
    button.disabled = true;
    status.classList.remove("error");
    status.textContent = "Sending…";
    try {
      const res = await fetch(applyForm.dataset.applyApi, { method: "POST", body });
      let result = {};
      try { result = await res.json(); } catch (e) { /* not JSON: treated as a failure below */ }
      if (!res.ok || !result.ok) {
        status.classList.add("error");
        status.textContent = result.error || "Sorry, that didn't go through. Please try again or call +91 77084 61858.";
        return;
      }
      const params = new URLSearchParams({ kind: "application", name: body.get("guardianName") || "", child: body.get("childFirst") || "" });
      window.location.href = `thank-you.html?${params}`;
    } catch (err) {
      status.classList.add("error");
      status.textContent = "Sorry, that didn't go through. Please try again or call +91 77084 61858.";
    } finally {
      button.disabled = false;
    }
  });
}

// Thank-you page: personalise the message from the link the forms send people to
const thanksTitle = document.getElementById("thanks-title");
if (thanksTitle) {
  const q = new URLSearchParams(window.location.search);
  const name = (q.get("name") || "").trim().slice(0, 40);
  const amount = Number(q.get("amount")) || 0;
  const monthly = q.get("frequency") === "monthly";
  const rupees = amount ? "₹" + amount.toLocaleString("en-IN") : "";
  const messages = {
    paid: monthly
      ? `Your ${rupees} monthly sponsorship is set up. It covers a child's school fees, books and tutoring all year round, and we'll send you updates on their progress.`
      : `Your ${rupees} gift has been received. A receipt is on its way to your email.`,
    pledge: `We've received your ${monthly ? `${rupees} monthly sponsorship` : `${rupees} gift`} pledge. Our team will be in touch shortly to help you complete your payment.`,
    volunteer: "We've received your details. Our volunteer team will call you within two days to talk about how you'd like to help.",
    application: `We've received your application${(q.get("child") || "").trim() ? ` for ${(q.get("child") || "").trim().slice(0, 40)}` : ""}. Our team will look at it and call you within a week to arrange the next step.`,
  };
  const kind = messages[q.get("kind")] ? q.get("kind") : "paid";
  if (kind === "application") {
    thanksTitle.textContent = name ? `Thank you, ${name}.` : "Thank you.";
  } else if (name) thanksTitle.firstChild.textContent = `Thank you, ${name}, for your `;
  document.getElementById("thanks-message").textContent = messages[kind].replace(/\s+/g, " ");
  document.getElementById("thanks-eyebrow").textContent =
    kind === "application" ? "Application received" :
    kind === "volunteer" ? "Welcome to the team" : kind === "pledge" ? "Pledge received" : "Payment successful";
  document.title = name ? `Thank you, ${name} | EduKind` : document.title;
}

// Footer year
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();
