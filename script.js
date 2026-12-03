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
    render();
  }));
  document.querySelectorAll("[data-amount]").forEach((b) => b.addEventListener("click", () => {
    amount = Number(b.dataset.amount);
    document.querySelectorAll("[data-amount]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    render();
  }));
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
    fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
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
      if (form.dataset.kind === "donation") {
        let payment = null;
        try {
          payment = await startPayment(form, data);
        } catch (err) {
          payment = null; // fall back to Web-to-Lead below
        }
        if (payment && payment.error) {
          status.classList.add("error");
          status.textContent = payment.error;
          return;
        }
        if (payment) {
          if (payment.paid) {
            clear();
            status.textContent = `Thank you, ${firstName}! Your payment was successful. A receipt is on its way to your email.`;
          } else {
            status.textContent = "Payment not completed. You can try again whenever you're ready.";
          }
          return;
        }
      }
      // Salesforce does not send CORS headers, so the response can't be read;
      // a resolved request means it was delivered.
      await fetch(form.action, { method: "POST", mode: "no-cors", body: data });
      clear();
      status.textContent = form.dataset.kind === "volunteer"
        ? `Thank you, ${firstName}! Our volunteer team will call you within two days.`
        : `Thank you, ${firstName}! We've received your pledge and will contact you to complete your payment.`;
    } catch (err) {
      status.classList.add("error");
      status.textContent = "Sorry, that didn't go through. Please try again or email hello@edukind.org.";
    } finally {
      button.disabled = false;
    }
  });
});

// Footer year
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();
