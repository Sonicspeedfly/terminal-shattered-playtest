/* ============================================================
   TERMINAL: SHATTERED — playtest feedback: where surveys go
   ------------------------------------------------------------
   TELEMETRY_ENDPOINT_URL — optional webhook: Google Apps Script web app that
   collects surveys into a Google Sheet (tools/SETUP_FEEDBACK.md).
   Leave it "" and surveys stay in the player's browser and go to
   the local server only (/api/feedback, when serve.js runs).

   It is sent as text/plain, a "simple" request: no CORS preflight,
   so it works from GitHub Pages or itch.io as it is.
   ============================================================ */

    window.FEEDBACK_CONFIG = {
        TELEMETRY_ENDPOINT_URL: "",
        /* static hosting (GitHub Pages): the survey is e-mailed through formsubmit.co.
           The first report sends an activation letter to this address — confirm it once.
           After that the address may be replaced by the random alias from that letter,
           so it is not readable here. "" switches e-mail delivery off. */
        FORMSUBMIT_EMAIL: "696e7d17-8fc4-4698-838a-04089e550748",
        LOCAL_ENDPOINT: "api/feedback",
        BUILD: "playtest-1"
    };
