export const GOOGLE_ANALYTICS_MEASUREMENT_ID = 'G-1EFZKE8S00';

export const GOOGLE_ANALYTICS_SCRIPT_SRC =
  `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_MEASUREMENT_ID}`;

// Production-only loader: gtag.js is never requested on localhost, preview or any
// non-canonical host, so local review sessions cannot pollute GA / Clarity reports.
export function createGoogleAnalyticsBootstrap() {
  return `(function(){
var h = window.location && window.location.hostname;
if (h !== 'bigwalkwalkthrough.com') return;
var s = document.createElement('script');
s.async = true;
s.src = '${GOOGLE_ANALYTICS_SCRIPT_SRC}';
document.head.appendChild(s);
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${GOOGLE_ANALYTICS_MEASUREMENT_ID}');
})();`;
}
