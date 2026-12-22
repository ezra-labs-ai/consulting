(function () {
  var allowed = {
    general: true,
    "full-ai-integration": true,
    "one-on-one-sessions": true,
    "team-training": true,
    "setup-and-custom-tooling": true,
    "ai-agent-intervention": true,
    "second-opinion": true
  };
  var params = new URLSearchParams(location.search);
  var service = params.get("service");
  var select = document.getElementById("service");
  if (select && service && allowed[service]) {
    select.value = service;
  }

  var status = document.getElementById("contactStatus");
  if (!status) return;
  if (params.get("sent") === "1") {
    status.hidden = false;
    status.textContent = "Got it! We'll get back to you soon.";
  } else if (params.get("error") === "1") {
    status.hidden = false;
    status.textContent = "Something went wrong on our end. Please try again, or email us directly at contact@ezralabsai.dev.";
  }
})();
