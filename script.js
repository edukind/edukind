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

// Website forms: each submission goes to Salesforce (Web-to-Lead), where a flow
// creates the supporter and their sponsorship, gift or volunteer follow-up.
document.querySelectorAll("form.sf-form").forEach((form) => {
  const status = form.querySelector(".form-status");
  const button = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new URLSearchParams(new FormData(form));
    const firstName = (data.get("first_name") || "").trim();
    button.disabled = true;
    status.classList.remove("error");
    status.textContent = "Sending…";
    try {
      // Salesforce does not send CORS headers, so the response can't be read;
      // a resolved request means it was delivered.
      await fetch(form.action, { method: "POST", mode: "no-cors", body: data });
      form.querySelectorAll('input:not([type="hidden"])').forEach((i) => { i.value = ""; });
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
