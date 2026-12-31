(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };
  var card = $("card");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));
  var forms = { login: $("form-login"), signup: $("form-signup") };

  /* ---------- abas ---------- */
  function setMode(mode, focus) {
    card.dataset.mode = mode;
    tabs.forEach(function (t) {
      var on = t.dataset.mode === mode;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    Object.keys(forms).forEach(function (k) {
      var f = forms[k], show = k === mode;
      if (show && f.hidden) { f.hidden = false; f.style.animation = "none"; void f.offsetWidth; f.style.animation = ""; }
      if (!show) f.hidden = true;
    });
    document.title = mode === "login" ? "EasyTrack Login" : "EasyTrack Criar conta";
    if (focus) { var first = forms[mode].querySelector("input:not([type=radio])"); if (first) first.focus(); }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { setMode(t.dataset.mode, false); });
    t.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      setMode(n.dataset.mode, false); n.focus();
    });
  });
  document.querySelectorAll("[data-go]").forEach(function (b) {
    b.addEventListener("click", function () { setMode(b.dataset.go, true); });
  });
  if (location.hash === "#criar") setMode("signup", false);

  /* ---------- mostrar / ocultar senha ---------- */
  document.querySelectorAll(".eye").forEach(function (b) {
    b.addEventListener("click", function () {
      var input = $(b.dataset.target), show = input.type === "password";
      input.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", show ? "true" : "false");
      b.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
    });
  });

  /* ---------- validação ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function fail(input, errId, msg) {
    var e = $(errId);
    if (input) input.setAttribute("aria-invalid", "true");
    e.textContent = msg; e.classList.remove("on"); void e.offsetWidth; e.classList.add("on");
  }
  function ok(input, errId) {
    if (input) input.removeAttribute("aria-invalid");
    var e = $(errId); e.textContent = ""; e.classList.remove("on");
  }
  function check(input, errId, valid, msg) { if (valid) { ok(input, errId); return true; } fail(input, errId, msg); return false; }

  var rules = {
    "l-email": function (v) { return !v ? "Digite seu e-mail." : !EMAIL.test(v) ? "Digite um e-mail válido, como voce@clube.com." : ""; },
    "l-pass": function (v) { return !v ? "Digite sua senha." : ""; },
    "s-name": function (v) { return v.trim().split(/\s+/).filter(Boolean).length < 2 ? "Digite nome e sobrenome." : ""; },
    "s-email": function (v) { return !v ? "Digite seu e-mail." : !EMAIL.test(v) ? "Digite um e-mail válido, como voce@clube.com." : ""; },
    "s-pass": function (v) { return v.length < 8 ? "A senha precisa ter pelo menos 8 caracteres." : ""; }
  };
  function validate(id) {
    var input = $(id), msg = rules[id](input.value);
    return check(input, id + "-err", !msg, msg);
  }
  Object.keys(rules).forEach(function (id) {
    var input = $(id);
    input.addEventListener("blur", function () { if (input.value) validate(id); });
    input.addEventListener("input", function () { if (input.hasAttribute("aria-invalid")) validate(id); });
  });

  /* ---------- força da senha ---------- */
  var meter = $("meter"), meterTxt = $("meterTxt");
  var LEVELS = ["Use letras, números e um símbolo.", "Fraca. Acrescente mais caracteres.", "Razoável. Acrescente números ou símbolos.", "Boa. Falta pouco.", "Forte."];
  $("s-pass").addEventListener("input", function () {
    var v = this.value, s = 0;
    if (v.length >= 8) s++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
    if (/\d/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v) && v.length >= 8) s++;
    if (!v) s = 0; else if (s === 0) s = 1;
    meter.dataset.level = s; meterTxt.textContent = LEVELS[s];
  });

  /* ---------- código da pulseira ---------- */
  $("s-band").addEventListener("input", function () {
    var v = this.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (v.indexOf("ET") === 0) v = v.slice(2);
    v = v.replace(/[^0-9]/g, "").slice(0, 4);
    this.value = v ? "ET-" + v : (this.value.toUpperCase().indexOf("E") === 0 ? "ET" : "");
  });

  /* ---------- aviso ---------- */
  var toast = $("toast"), toastTimer;
  function say(msg) {
    toast.textContent = msg; toast.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove("on"); }, 3600);
  }
  $("forgot").addEventListener("click", function () {
    var input = $("l-email");
    if (!validate("l-email")) { input.focus(); return; }
    say("Se esse e-mail tiver conta, enviaremos um link para redefinir a senha.");
  });

  /* ---------- envio (protótipo) ---------- */
  function finish(form, text) {
    var btn = form.querySelector(".submit"), label = btn.querySelector(".btn-txt");
    btn.classList.add("loading");
    setTimeout(function () {
      btn.classList.remove("loading"); btn.classList.add("done"); label.textContent = text;
      say(text + ". Abrindo o painel…");
      setTimeout(function () { window.location.href = "index.html"; }, reduce ? 300 : 1100);
    }, reduce ? 100 : 900);
  }
  forms.login.addEventListener("submit", function (e) {
    e.preventDefault();
    var a = validate("l-email"), b = validate("l-pass");
    if (!a) return $("l-email").focus();
    if (!b) return $("l-pass").focus();
    finish(forms.login, "Tudo certo");
  });
  forms.signup.addEventListener("submit", function (e) {
    e.preventDefault();
    var results = ["s-name", "s-email", "s-pass"].map(validate);
    var terms = $("s-terms");
    var t = check(null, "s-terms-err", terms.checked, "Aceite os termos para criar a conta.");
    var firstBad = ["s-name", "s-email", "s-pass"].filter(function (id, i) { return !results[i]; })[0];
    if (firstBad) return $(firstBad).focus();
    if (!t) return terms.focus();
    finish(forms.signup, "Conta criada");
  });
  $("s-terms").addEventListener("change", function () { if (this.checked) ok(null, "s-terms-err"); });
})();
