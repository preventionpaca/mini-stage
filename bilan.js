// === À RENSEIGNER APRÈS DÉPLOIEMENT DU WEBAPP APPS SCRIPT ===
const WEBAPP_URL = "COLLEZ_ICI_L_URL_DU_WEBAPP"; // ex: https://script.google.com/macros/s/XXXXXXXX/exec

function qs(name) {
  const u = new URL(location.href);
  return u.searchParams.get(name) || "";
}

function jsonp(url, cbName="cb") {
  return new Promise((resolve, reject) => {
    const cb = `__ms_${Math.random().toString(16).slice(2)}`;
    window[cb] = (data) => { resolve(data); cleanup(); };
    const s = document.createElement("script");
    const u = new URL(url);
    u.searchParams.set("callback", cb);
    s.src = u.toString();
    s.onerror = () => { reject(new Error("JSONP error")); cleanup(); };
    document.head.appendChild(s);
    function cleanup(){
      delete window[cb];
      s.remove();
    }
  });
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val || "—";
}

function normalizeCode(v){
  return String(v || "").replace(/\D/g,"").slice(0,8);
}

async function prefill(sid){
  if (!sid) return;
  const url = `${WEBAPP_URL}?a=prefill&sid=${encodeURIComponent(sid)}`;
  const data = await jsonp(url);
  if (!data || !data.ok) return;

  setText("vEleve", data.eleve || "—");
  setText("vFiliere", data.filiere || "—");
  setText("vCreneau", data.creneau || "—");
  setText("vSalleProf", data.salleProf || "—");
}

async function checkCode(sid, code){
  const url = `${WEBAPP_URL}?a=check&sid=${encodeURIComponent(sid)}&code=${encodeURIComponent(code)}`;
  const data = await jsonp(url);
  return !!(data && data.ok);
}

(function init(){
  const sid = qs("sid");
  document.getElementById("vSid").textContent = `SID: ${sid || "—"}`;

  // Form action = WebApp URL
  const form = document.getElementById("bilanForm");
  form.action = WEBAPP_URL;

  // Hidden SID
  document.getElementById("sidField").value = sid;

  // Prefill
  if (!WEBAPP_URL || WEBAPP_URL.includes("COLLEZ_ICI")) {
    setText("vEleve", "⚠️ WEBAPP_URL non renseignée");
    return;
  }
  prefill(sid).catch(()=>{ /* silencieux */ });

  // Unlock
  const btn = document.getElementById("btnUnlock");
  const codeDob = document.getElementById("codeDob");
  const err = document.getElementById("unlockError");
  const ok = document.getElementById("unlockOk");

  btn.addEventListener("click", async () => {
    err.hidden = true; ok.hidden = true;

    const code = normalizeCode(codeDob.value);
    codeDob.value = code;

    if (!sid || code.length !== 8) {
      err.textContent = "Veuillez saisir un SID valide et un code JJMMAAAA.";
      err.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = "Vérification…";

    try {
      const allowed = await checkCode(sid, code);
      if (!allowed) {
        err.textContent = "Code incorrect.";
        err.hidden = false;
        return;
      }
      // OK : on déverrouille le formulaire
      document.getElementById("bilanForm").classList.add("unlocked");
      ok.hidden = false;

      // on met le code dans le champ hidden (le serveur revérifie à l’envoi)
      document.getElementById("codeField").value = code;

    } catch(e){
      err.textContent = "Erreur technique (vérification).";
      err.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Déverrouiller";
    }
  });

  // Empêche l'envoi si pas déverrouillé
  form.addEventListener("submit", (e) => {
    const unlocked = form.classList.contains("unlocked");
    if (!unlocked) {
      e.preventDefault();
      err.textContent = "Veuillez déverrouiller avec le code avant d’envoyer.";
      err.hidden = false;
      return;
    }
  });
})();
