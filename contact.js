// Sends the contact form to the Cloudflare Worker without leaving the page.
(function () {
  var form = document.getElementById("contact-form");
  if (!form) return;
  var status = document.getElementById("form-status");
  var button = form.querySelector("button[type=submit]");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!form.checkValidity()) {
      status.textContent = "Please add your name, a valid email and a message.";
      form.reportValidity();
      return;
    }
    button.disabled = true;
    status.textContent = "Sending...";
    fetch(form.dataset.endpoint, { method: "POST", body: new FormData(form) })
      .then(function (res) { return res.json().catch(function () { return { ok: false }; }); })
      .then(function (data) {
        if (data.ok) {
          form.reset();
          status.textContent = "Thanks! Your message is on its way. I'll write back soon.";
        } else {
          status.textContent = "That didn't go through. Please try again, or email becca@gebhardtechnology.com.";
        }
      })
      .catch(function () {
        status.textContent = "That didn't go through. Please try again, or email becca@gebhardtechnology.com.";
      })
      .finally(function () {
        button.disabled = false;
        if (window.turnstile) window.turnstile.reset();
      });
  });
})();
