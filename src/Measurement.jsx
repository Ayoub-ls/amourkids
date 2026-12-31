import React, { useEffect, useLayoutEffect, useState } from "react";
import { choice, saveChoice, revoke, measure, canMeasure } from "./meta";

export function useMeasurement(path, p, live) {
  const [value, set] = useState(choice);
  const eligible = live && canMeasure(path);
  useEffect(() => {
    const sync = (event) => {
      if (event.key !== null && event.key !== "amour-meta-v1") return;
      const next = choice();
      if (next !== "on") revoke();
      set(next);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const enabled = eligible && value === "on";
  // Initialize before any checkout effect runs after a preference change.
  useLayoutEffect(() => {
    if (!enabled) return;
    measure("PageView");
    if (p) measure("ViewContent", [p], p.price);
  }, [enabled, path, p]);
  function choose(allow) {
    saveChoice(allow ? "on" : "off");
    set(choice());
  }
  return eligible ? { enabled, choose } : null;
}

export function AdPreference({ ads, t }) {
  if (!ads) return null;
  return (
    <section className="adPreference" aria-labelledby="metaPrivacy">
      <h4 id="metaPrivacy">
        {t("قياس الإعلانات عبر Meta", "Mesure des publicités Meta")}
      </h4>
      <p>
        {t(
          "إذا وافقتي، نستعملو ملفات تعريف الارتباط ونشاركو مع Meta نشاطك في المتجر، معرّفات المتصفح، رقم هاتفك بصيغة مجزّأة ومبلغ الطلبية المؤكدة. تقدري تبدّلي اختيارك هنا في أي وقت.",
          "Avec votre accord, nous utilisons des cookies et partageons avec Meta votre activité, les identifiants du navigateur, votre numéro de téléphone haché et le montant de la commande confirmée. Vous pouvez modifier ce choix ici à tout moment.",
        )}
      </p>
      <div>
        <button
          type="button"
          data-pref="off"
          aria-pressed={!ads.enabled}
          onClick={() => ads.choose(false)}
        >
          {t("تعطيل", "Désactiver")}
        </button>
        <button
          type="button"
          data-pref="on"
          aria-pressed={ads.enabled}
          onClick={() => ads.choose(true)}
        >
          {t("تفعيل", "Activer")}
        </button>
      </div>
    </section>
  );
}
