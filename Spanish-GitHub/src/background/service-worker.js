/* Service worker MV3 de Spanish Github. Sin imports ni dependencias externas. */
let sgBackgroundTranslator = null;
let sgBackgroundTranslatorPromise = null;

async function sgGetBackgroundTranslator() {
  if (sgBackgroundTranslator) return sgBackgroundTranslator;
  if (sgBackgroundTranslatorPromise) return sgBackgroundTranslatorPromise;

  sgBackgroundTranslatorPromise = (async () => {
    try {
      const api = globalThis.Translator;
      if (!api || typeof api.create !== "function") return null;

      if (typeof api.availability === "function") {
        const status = await api.availability({
          sourceLanguage: "en",
          targetLanguage: "es"
        });
        if (status === "unavailable") return null;
      }

      sgBackgroundTranslator = await api.create({
        sourceLanguage: "en",
        targetLanguage: "es"
      });
      return sgBackgroundTranslator;
    } catch (error) {
      console.warn("Spanish Github: Translator API no disponible.", error);
      return null;
    } finally {
      sgBackgroundTranslatorPromise = null;
    }
  })();

  return sgBackgroundTranslatorPromise;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "SG_TRANSLATE_TEXT" || typeof message.text !== "string") {
    return false;
  }

  (async () => {
    const translator = await sgGetBackgroundTranslator();
    if (!translator) return null;
    return translator.translate(message.text);
  })()
    .then(translation => sendResponse({ translation: typeof translation === "string" ? translation : null }))
    .catch(error => {
      console.warn("Spanish Github: error al traducir.", error);
      sendResponse({ translation: null });
    });

  return true;
});
