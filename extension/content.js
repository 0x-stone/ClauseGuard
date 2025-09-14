
const AUTH_KEYWORDS = [
  // General auth
  "login",
  "log-in",
  "signin",
  "sign-in",
  "sign_in",
  "signon",
  "sign-on",
  "sign_on",
  "auth",
  "authorize",
  "authentication",
  "session",
  "register",
  "registeration",
  "registration",

  // Account creation
  "signup",
  "sign-up",
  "sign_up",
  "register",
  "create-account",
  "create_account",
  "open-account",
  "open_account",
  "get-started",
  "get_started",
  "start-trial",
  "start_trial",
  "account",
  "identification",

  // Business and org onboarding
  "business/create",
  "business-signup",
  "business-register",
  "business-registration",
  "create-business",
  "create_business",
  "partners/signup",
  "partners/register",
  "enterprise/signup",
  "workspace/signup",
  "org-signup",
  "organization-signup",
  "vendor/register",
  "merchant/signup",
  "reseller/signup",
  "account-setup",
  "setup-account",
  "team/onboarding",
  "team-registration",
  "free-trial",
  "trial/start",
  "agency-signup",
  "dashboard/signup",
  "business",
  "team/onboarding",
  "team-registration",
  "free-trial",
  "trial/start",
  "create-your-account",
  "register-now",
  "signup-now",
  "get-account",
  "new-account",
  "complete-registration",
  "new-user",
  "free-signup",
  "join-now",
  "start-now",
  "create-profile",
  "open-an-account",
  "enroll",
  "enrollment",
  "start-here"
]


  const legalKeywords = [
    "terms", "term", "privacy", "policy", "agrrement", "legal", "terms of use", "terms of service", "terms & conditions", "t&c", "terms and conditions",
    "privacy policy", "privacy notice", "user agreement", "service agreement", "data privacy policy",
    "cookie policy", "disclaimer", "legal notice", "conditions", "eula", "gdpr",
    "data policy", "data protection", "acceptable use policy", "license agreement",
    "by signing up", "by creating an account", "by registering", "by continuing",
    "i agree", "i accept", "i consent", "agree to", "accept terms",
    "terms apply", "subject to terms", "governed by", "binding agreement",
    "our policy", "our policies", "legal terms", "privacy statement", "data usage",
    "do not sell my personal information", "privacy rights", "license", "licensing"
  ];

const PAGE_LEGAL_KEYWORDS=[
  "terms", "term", "privacy", "policy", "agreement", "legal", "terms of use", "terms of service", "terms & conditions", "t&c"
]

const MAX_RETRIES = 5;
const INITIAL_WAIT_TIME_MS = 1000;
const TC_BACKEND_URL=`https://clauseguard.0xstone.xyz/v3`


window.__termsScanStatus = 'running';

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse){
  if (request.action === "scan") {
    (async () => {
      try {
        const scan_status = await runScanner("popup");
        sendResponse({ status: scan_status.status });
      } catch (err) {
        sendResponse({ status: 'error', message: err.toString() });
      }
    })();
    return true;
  }
});




function isPartOfAnalysisPopup(element) {
  // Check if the element itself or any of its parents is part of the popup
  let current = element;
  while (current && current !== document) {
    if (current.id === 'tc-analyzer-popup' || 
        current.id === 'tc-analyzer-backdrop' ||
        current.id === 'smart-analyze-btn' ||
        current.hasAttribute('data-tc-popup-element')) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}


async function scanSingleLink(link) {
  //Scan a single link for terms/privacy/legal keywords and analyze if found.
  console.log(`Scanning single link: ${link}`);
  flaggedLinks={}
  const url = new URL(link);
  const href = url.href.toLowerCase();
  const pathname = url.pathname.toLowerCase();
  const hash = url.hash.toLowerCase();
  let type = "terms";
  if (href.includes("privacy") || pathname.includes("privacy") || hash.includes("privacy")) {
    type = "privacy";
  } else if (href.includes("legal") || pathname.includes("legal") || hash.includes("legal")) {
    type = "legal";
  }
   console.log(`Flagging link: ${href} as ${type}`);
      flaggedLinks[href]=type;
      console.log(`Flagged link for analysis: ${JSON.stringify(flaggedLinks)} (${type})`);
      try{
      analysisData=await sendFlaggedLinksBatch(flaggedLinks)
      console.log(`Received analysis data:`, analysisData)
      if (analysisData) {
      window.__termsScanStatus = 'completed';
      renderAnalysisPopup(analysisData);
      return { status: 'success' };
    }} catch(err){
      window.__termsScanStatus = 'idle';
      return { status: 'error' };
    }
    }
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }


function pageMatchesAuthKeywords() {
  // Check if current page URL or title contains any auth-related keywords
  const url = window.location.href.toLowerCase();
  const title = document.title.toLowerCase();
  return AUTH_KEYWORDS.some(keyword => 
    url.includes(keyword) || title.includes(keyword))
  ;
}


function pageMatchesLegalKeywords() {
  // Check if current page URL or title contains any legal-related keywords
  const url = window.location.href.toLowerCase();
  const title = document.title.toLowerCase();
  console.log(`Checking legal keywords on page: ${url} / ${title}`)
  return PAGE_LEGAL_KEYWORDS.some(keyword => 
    url.includes(keyword) || title.includes(keyword))
  ;}

const EXCLUDED_DOMAINS = [
  "google.com"
];

const currentHost = window.location.hostname;

const isExcluded = EXCLUDED_DOMAINS.some(domain =>
  currentHost === domain || currentHost.endsWith("." + domain)
);


const sendFlaggedLinksBatch = async (flaggedLinks) => {
  // Send flagged links to backend for analysis
  if (Object.keys(flaggedLinks).length === 0) return null;
    const response = await fetch(`${TC_BACKEND_URL}/analyze/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ links: flaggedLinks })
    });
    const data = await response.json();
    return data; 
};


function injectSmartAnalyzeIcon() {
  // Inject floating "Analyze" button on bottom-right of page
  if (document.getElementById("smart-analyze-btn")) return;

  const btn = document.createElement("div");
  btn.id = "smart-analyze-btn";
  btn.title = "Analyze this page?";
  btn.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 60px;
    height: 60px;
    background: #ffffffee;
    border-radius: 50%;
    border: 1px solid #ccc;
    box-shadow: 0 4px 10px rgba(0,0,0,0.2);
    cursor: pointer;
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.5s ease;
  `;

  // Main scan icon
  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL("icons/scan.svg");
  icon.style.cssText = `
    width: 32px;
    height: 32px;
    pointer-events: none;
  `;
  btn.appendChild(icon);

  // Close button (×), hidden by default
  const closeBtn = document.createElement("div");
  closeBtn.innerHTML = "&times;";
  closeBtn.style.cssText = `
    position: absolute;
    top: -6px;
    right: -6px;
    width: 18px;
    height: 18px;
    background: #f44336;
    color: white;
    font-size: 14px;
    font-weight: bold;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    opacity: 0;
    transition: opacity 0.2s ease;
  `;
  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation(); // don’t trigger scanner
    btn.remove();
  });
  btn.appendChild(closeBtn);

  // Reveal close button only on hover
  btn.addEventListener("mouseenter", () => {
    btn.style.transform = "scale(1.2)";
    btn.style.boxShadow = "0 6px 14px rgba(0,0,0,0.25)";
    closeBtn.style.opacity = "1";
  });

  btn.addEventListener("mouseleave", () => {
    btn.style.transform = "scale(1)";
    btn.style.boxShadow = "0 4px 10px rgba(0,0,0,0.2)";
    closeBtn.style.opacity = "0";
  });

  // Clicking main button triggers scanner
  btn.addEventListener("click", () => {
    btn.remove();
    runScanner();
  });

  document.body.appendChild(btn);

  // Entry bounce animation
  btn.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.15)' },
    { transform: 'scale(1)' }
  ], {
    duration: 600,
    iterations: 2
  });

  // Auto-remove after 30s with fade out
  setTimeout(() => {
    if (document.body.contains(btn)) {
      btn.style.opacity = "0";
      setTimeout(() => btn.remove(), 500);
    }
  }, 30000);
}


const containsLegalKeyword = (text) => {
  // Check if text contains any legal-related keywords
  if (!text || typeof text !== 'string') return false;

  const lower = text.toLowerCase().trim();

  return legalKeywords.some((keyword) => {
    // Escape special regex characters
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Use full word boundary only if keyword is a single word
    const isSingleWord = !keyword.includes(' ');
    const pattern = isSingleWord
      ? `\\b${escaped}\\b`
      : escaped; // don't add word boundary around phrases like "terms of service"

    const regex = new RegExp(pattern, 'i');
    return regex.test(lower);
  });
};



if (isExcluded || !pageMatchesAuthKeywords()) {
}else{
  function scanLinks() {
    // Scan all links on the page for legal-related keywords
  let linksFlagged = 0;
  const anchors = Array.from(document.getElementsByTagName('a'));

  for (const link of anchors) {
    if (link.getAttribute("data-terms-flagged")) continue;
    if (isPartOfAnalysisPopup(link)) continue;
    const linkText = (link.textContent || "").trim().toLowerCase();
    const href = (link.href || "").toLowerCase();

    if (containsLegalKeyword(linkText) || containsLegalKeyword(href)) {
      const type = href.includes("privacy") || linkText.includes("privacy") ? "privacy"
                 : href.includes("terms") || linkText.includes("terms") ? "terms"
                 : "terms";
      linksFlagged++;
    }
  }
  return linksFlagged >0
}

  let retryCount = 0;
    let linksFound = false;

    while (!linksFound && retryCount < MAX_RETRIES) {
      
      linksFound = scanLinks();
      
      if (linksFound >0) {
        injectSmartAnalyzeIcon();
        break;
      } else {
        retryCount++;
        if (retryCount < MAX_RETRIES) {
          const waitTime = INITIAL_WAIT_TIME_MS * Math.pow(3, retryCount);
          console.warn(`⚠️ No relevant links found yet. Retrying in ${waitTime / 1000} seconds...`);
          sleep(waitTime);
        } else {
          //console.log(`ℹ️ Completed ${MAX_RETRIES} scan attempts. No terms-related links found outside of footers.`);
        }
      }
    }

}

function renderAnalysisPopup(results) {
  // Render the analysis results in a popup
  if (document.getElementById("tc-analyzer-popup")) {
    return; // already open
  }

  // Inject modern styles for popup + accordion
  const style = document.createElement("style");
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    
    #tc-analyzer-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.4);
      backdrop-filter: blur(8px);
      z-index: 9999998;
      opacity: 0;
      transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    
    #tc-analyzer-backdrop.show {
      opacity: 1;
    }
    
    #tc-analyzer-popup {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.95);
      width: 90vw;
      max-width: 900px;
      max-height: 85vh;
      background: #ffffff;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.05);
      border-radius: 24px;
      overflow: hidden;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      z-index: 9999999;
      color: #1f2937;
      user-select: text;
      opacity: 0;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
    }
    
    #tc-analyzer-popup.show {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
    
    .popup-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 32px 32px 24px;
      position: relative;
      overflow: hidden;
      flex-shrink: 0;
    }
    
    .popup-header::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="50" cy="50" r="1" fill="white" opacity="0.1"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');
      pointer-events: none;
    }
    
    .popup-header h2 {
      margin: 0;
      font-size: 28px;
      font-weight: 700;
      text-align: center;
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }
    
    .popup-header .shield-icon {
      width: 32px;
      height: 32px;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
    }
    
    .close-btn {
      position: absolute;
      top: 20px;
      right: 20px;
      background: rgba(255, 255, 255, 0.2);
      border: none;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      font-size: 20px;
      font-weight: 600;
      cursor: pointer;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
      z-index: 2;
      backdrop-filter: blur(10px);
    }
    
    .close-btn:hover {
      background: rgba(255, 255, 255, 0.3);
      transform: scale(1.05);
    }
    
    .stats-overview {
      background: #f8fafc;
      padding: 24px 32px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      gap: 24px;
      justify-content: center;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    
    .stat-item {
      text-align: center;
      min-width: 120px;
    }
    
    .stat-number {
      font-size: 24px;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 4px;
    }
    
    .stat-label {
      font-size: 14px;
      color: #64748b;
      font-weight: 500;
    }
    
    .popup-content {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
    }
    
    .popup-content::-webkit-scrollbar {
      width: 8px;
    }
    
    .popup-content::-webkit-scrollbar-track {
      background: #f1f5f9;
    }
    
    .popup-content::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 4px;
    }
    
    .popup-content::-webkit-scrollbar-thumb:hover {
      background: #94a3b8;
    }
    
    .accordion {
      padding: 0;
    }
    
    .accordion-item {
      border-bottom: 1px solid #e2e8f0;
      transition: all 0.2s ease;
    }
    
    .accordion-item:last-child {
      border-bottom: none;
    }
    
    .accordion-header {
      cursor: pointer;
      padding: 24px 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: white;
      user-select: none;
      transition: all 0.2s ease;
      position: relative;
    }
    
    .accordion-header:hover {
      background: #f8fafc;
    }
    
    .accordion-header.active {
      background: #f1f5f9;
    }
    
    // .accordion-header.failed {
    //   background: linear-gradient(135deg, #fef7f0 0%, #fef2f2 100%);
    //   border-left: 4px solid #ff9615;
    // }
    
    // .accordion-header.failed:hover {
    //   background: linear-gradient(90deg, #fefdf2ff 0%, #ff9615ff 100%);
    // }
    
    .item-section {
      flex-grow: 1;
      min-width: 0;
      margin-right: 16px;
    }
    
    .item-link {
      color: #3b82f6;
      text-decoration: none;
      font-weight: 500;
      font-size: 16px;
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 4px;
      transition: color 0.2s ease;
    }
    
    .item-link:hover {
      color: #2563eb;
    }
    
    .item-link.failed {
      color: #3b82f6;
    }
    
    .item-link.failed:hover {
         color: #2563eb;
}


    
    
    .item-title {
      color: #1e293b;
      font-weight: 500;
      font-size: 16px;
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 4px;
    }
    
    .item-title.failed {
      color: #4a494dff;
    }
    
    .item-subtitle {
      font-size: 13px;
      color: #64748b;
      font-weight: 400;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    .item-type-badge {
      background: #e2e8f0;
      color: #475569;
      padding: 2px 6px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .item-type-badge.url {
      background: #dbeafe;
      color: #1e40af;
    }
    
    .item-type-badge.file {
      background: #dcfce7;
      color: #166534;
    }
    
    .item-type-badge.failed {
      background: #dbeafe;
      color: #1e40af;
    }
    
    .risk-section {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
    }
    
    .risk-badge {
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 20px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      min-width: 100px;
      text-align: center;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    
    .risk-high {
      background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
      color: #dc2626;
      border: 1px solid #fecaca;
    }
    
    .risk-moderate {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      color: #d97706;
      border: 1px solid #fed7aa;
    }
    
    .risk-low {
      background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
      color: #16a34a;
      border: 1px solid #bbf7d0;
    }
    
    .risk-failed {
    background: linear-gradient(135deg, #f0fdf4 0%, #bfc8d0ff 100%);
      color: #475569;
      border: 1px solid #a1a6aeff;
    }
    
    .overall-risk-level {
      font-size: 18px;
      font-weight: 700;
      color: #1e293b;
    }
    
    .expand-icon {
      width: 20px;
      height: 20px;
      margin-left: 16px;
      transition: transform 0.2s ease;
      opacity: 1;
    }
    
    .expand-icon.rotated {
      transform: rotate(180deg);
    }
    
    .accordion-content {
      overflow: hidden;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      background: #fafbfc;
      border-top: 1px solid #e2e8f0;
      max-height: 0;
    }
    
    .accordion-content.open {
      max-height: none;
    }
    
    .content-inner {
      padding: 24px 32px;
    }
    
    .summary-section {
      background: white;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    
    .failed-section {
      border: 1px solid #475569;;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(239, 68, 68, 0.1);
      }
    
    .failed-icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 16px;
      display: block;
      color: #475569;;
    }
    
    .failed-title {
      font-size: 18px;
      font-weight: 600;
      text-align: center;
      margin-bottom: 12px;
    }
    
    .failed-message {
      font-size: 15px;
      line-height: 1.6;
      color: rgb(53, 45, 45);
      text-align: center;
      margin-bottom: 16px;
    }
    
    .retry-info {
      background: rgba(255, 255, 255, 0.7);
      border-radius: 8px;
      padding: 12px 16px;
      margin-top: 16px;
    }
    
    .retry-info-title {
      font-size: 14px;
      font-weight: 600;
      color: #92400e;
      margin-bottom: 6px;
    }
    
    .retry-info-text {
      font-size: 13px;
      color: rgb(53, 45, 45);
      line-height: 1.4; 
    }
    
    .manual-check-btn {
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      margin-top: 16px;
      display: block;
      width: 100%;
    }
    
    .manual-check-btn:hover {
      background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
      transform: translateY(-1px);
    }
    
    .summary-text {
      font-size: 15px;
      line-height: 1.6;
      color: #374151;
      margin: 0 0 16px 0;
      font-weight: 500;
    }
    
    .top-issues-list {
      background: #f8fafc;
      border-radius: 8px;
      padding: 12px 16px;
      margin: 16px 0;
    }
    
    .top-issues-title {
      font-size: 14px;
      font-weight: 600;
      color: #1e293b;
      margin-bottom: 8px;
    }
    
    .top-issues-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    
    .issue-tag {
      background: #e2e8f0;
      color: #475569;
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }
    
    .issues-by-category {
      margin-top: 24px;
    }
    
    .category-section {
      margin-bottom: 24px;
    }
    
    .category-title {
      font-weight: 600;
      font-size: 16px;
      margin-bottom: 12px;
      color: #1e293b;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
      background: rgba(255, 255, 255, 0.8);
      border-radius: 8px;
      border-left: 4px solid #3b82f6;
    }
    
    .category-count {
      background: rgba(59, 130, 246, 0.1);
      color: #3b82f6;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 12px;
      min-width: 20px;
      text-align: center;
      margin-left: auto;
    }
    
    .issues-grid {
      display: grid;
      gap: 12px;
    }
    
    .issue-item {
      background: white;
      border-radius: 10px;
      padding: 0;
      margin: 0;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      transition: all 0.2s ease;
    }
    
    .issue-item:hover {
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
      transform: translateY(-1px);
    }
    
    .issue-header {
      background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
      padding: 12px 16px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .severity-badge {
      font-size: 10px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .severity-high {
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }
    
    .severity-moderate {
      background: #fffbeb;
      color: #d97706;
      border: 1px solid #fed7aa;
    }
    
    .severity-low {
      background: #f0fdf4;
      color: #16a34a;
      border: 1px solid #bbf7d0;
    }
    
    .issue-clause {
      background: white;
      border: none;
      margin: 0;
      padding: 16px;
      font-style: italic;
      color: #1e293b;
      font-size: 14px;
      line-height: 1.5;
      border-bottom: 1px solid #e2e8f0;
      position: relative;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    
    .issue-clause::before {
      content: '"';
      position: absolute;
      left: 6px;
      top: 12px;
      font-size: 20px;
      color: #64748b;
      font-weight: 700;
    }
    
    .issue-clause::after {
      content: '"';
      position: absolute;
      right: 6px;
      bottom: 6px;
      font-size: 20px;
      color: #64748b;
      font-weight: 700;
    }
    
    .issue-explanation {
      margin: 0;
      color: #374151;
      font-size: 14px;
      line-height: 1.5;
      padding: 16px;
      background: white;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    
    .show-details-btn {
      background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      margin-top: 16px;
    }
    
    .show-details-btn:hover {
      background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
      transform: translateY(-1px);
    }
    
    .details-container {
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      transition: all 0.3s ease;
    }
    
    .details-container.hidden {
      display: none;
    }
    
    /* Responsive Design */
    @media (max-width: 768px) {
      #tc-analyzer-popup {
        width: 95vw;
        max-height: 90vh;
        border-radius: 16px;
      }
      
      .popup-header {
        padding: 24px 20px 20px;
      }
      
      .popup-header h2 {
        font-size: 24px;
      }
      
      .close-btn {
        top: 16px;
        right: 16px;
        width: 36px;
        height: 36px;
      }
      
      .stats-overview {
        padding: 20px;
        gap: 16px;
      }
      
      .accordion-header {
        padding: 20px;

      }
      
      .content-inner {
        padding: 20px;
      }
      
      .item-link,
      .item-title {
        font-size: 15px;
      }
      
      .overall-risk-level {
        font-size: 16px;
      }
      
      .top-issues-tags {
        flex-direction: column;
      }
      
      .issue-tag {
        align-self: flex-start;
      }
    }
    
    /* Animation keyframes */
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    
    .accordion-item {
      animation: fadeInUp 0.3s ease forwards;
    }
    
    /* Smooth scrolling for all elements */
    * {
      scroll-behavior: smooth;
    }
  `;
  document.head.appendChild(style);

  // Create backdrop
  const backdrop = document.createElement("div");
  backdrop.id = "tc-analyzer-backdrop";
  backdrop.setAttribute('data-tc-popup-element', 'true');
  backdrop.onclick = (e) => {
    if (e.target === backdrop) {
      closePopup();
    }
  };

  // Create popup container
  const popup = document.createElement("div");
  popup.id = "tc-analyzer-popup";

  // Header section
  const header = document.createElement("div");
  header.className = "popup-header";
  
  const headerTitle = document.createElement("h2");
  headerTitle.innerHTML = `
    <svg class="shield-icon" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
      <path d="M9 12l2 2 4-4" stroke="white" stroke-width="2" fill="none"/>
    </svg>
    Terms & Privacy Analysis
  `;
  header.appendChild(headerTitle);

  // Close button
  const closeBtn = document.createElement("button");
  closeBtn.textContent = "×";
  closeBtn.className = "close-btn";
  closeBtn.title = "Close report";
  closeBtn.onclick = closePopup;
  header.appendChild(closeBtn);

  popup.appendChild(header);

  // Calculate statistics
  const totalItems = Object.keys(results).length;
  let totalIssues = 0;
  let highRiskItems = 0;
  let lowRiskItems = 0;
  let failedItems = 0;
  let successfulItems = 0;

  Object.values(results).forEach(data => {
    // Check if this is a failed verification
    if (data.status === false) {
      failedItems++;
      return;
    }
    
    successfulItems++;
    const riskLevel = data.summary.overall_risk_level?.toLowerCase();
    if (riskLevel === 'high') {
      highRiskItems++;
    } else if (riskLevel === 'low') {
      lowRiskItems++;
    }
    
    // Count issues from cleaned_grouped_issues
    if (data.summary.cleaned_grouped_issues) {
      Object.values(data.summary.cleaned_grouped_issues).forEach(issues => {
        if (Array.isArray(issues)) {
          totalIssues += issues.length;
        }
      });
    }
  });

  // Stats overview
  const statsOverview = document.createElement("div");
  statsOverview.className = "stats-overview";
  statsOverview.innerHTML = `
    <div class="stat-item">
      <div class="stat-number">${totalItems}</div>
      <div class="stat-label">Items Analyzed</div>
    </div>
    <div class="stat-item">
      <div class="stat-number">${successfulItems}</div>
      <div class="stat-label">Automatically Analyzed</div>
    </div>
    <div class="stat-item">
      <div class="stat-number">${failedItems}</div>
      <div class="stat-label">Manual Review Required</div>
    </div>
    <div class="stat-item">
      <div class="stat-number">${totalIssues}</div>
      <div class="stat-label">Issues Found</div>
    </div>
    <div class="stat-item">
      <div class="stat-number">${highRiskItems}</div>
      <div class="stat-label">High Risk Items</div>
    </div>
  `;
  popup.appendChild(statsOverview);

  // Content container
  const content = document.createElement("div");
  content.className = "popup-content";

  // Accordion container
  const accordion = document.createElement("div");
  accordion.className = "accordion";


  const getRiskClass = (level) => {
    // Map risk level to CSS class
    switch(level?.toLowerCase()) {
      case 'high': return 'risk-high';
      case 'moderate': return 'risk-moderate';
      case 'low': return 'risk-low';
      default: return 'risk-moderate';
    }
  };

  const getRiskLabel = (level) => {
    // Map risk level to human-readable label
    switch(level?.toLowerCase()) {
      case 'high': return 'High Risk';
      case 'moderate': return 'Moderate Risk';
      case 'low': return 'Low Risk';
      default: return 'Unknown Risk';
    }
  };

  const getDomainFromUrl = (url) => {
    // Extract domain from URL, fallback to full URL if invalid
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  };

  const getSeverityClass = (severity) => {
    // Map severity to CSS class
    switch(severity?.toLowerCase()) {
      case 'high': return 'severity-high';
      case 'moderate': return 'severity-moderate';
      case 'low': return 'severity-low';
      default: return 'severity-moderate';
    }
  };

  const isUrl = (str) => {
    try {
      new URL(str);
      return true;
    } catch {
      return false;
    }
  };

  const getFailureReason = (message) => {
    // Map common error messages to user-friendly reasons
    if (!message) return "Unknown error occurred";
    
    const lowerMessage = message.toLowerCase();
    if (lowerMessage.includes('captcha')) {
      return "This page is protected by Captcha, so it couldn't be scanned automatically. Please review it manually.";
    } else if (lowerMessage.includes('timeout')) {
      return "Request timeout";
    } else if (lowerMessage.includes('blocked')) {
      return "Access blocked";
    } else if (lowerMessage.includes('rate limit')) {
      return "Rate limit exceeded";
    } else if (lowerMessage.includes('403')) {
      return "Access forbidden";
    } else if (lowerMessage.includes('404')) {
      return "Page not found";
    } else if (lowerMessage.includes('500')) {
      return "Server error";
    }
    return message;
  };

  // Create accordion items - separate failed and successful items
  const failedEntries = [];
  const successfulEntries = [];

  Object.entries(results).forEach(([key, data]) => {
    if (data.status === false) {
      failedEntries.push([key, data]);
    } else {
      successfulEntries.push([key, data]);
    }
  });

  // Process failed items first
  failedEntries.forEach(([key, data], index) => {
    const item = document.createElement("div");
    item.className = "accordion-item";
    item.style.animationDelay = `${index * 0.1}s`;

    // Header
    const headerDiv = document.createElement("div");
    headerDiv.className = "accordion-header failed";

    // Item section (URL or file)
    const itemSection = document.createElement("div");
    itemSection.className = "item-section";

    const itemIsUrl = isUrl(key);
    
    if (itemIsUrl) {
      // URL item
      const urlLink = document.createElement("a");
      urlLink.href = key;
      urlLink.target = "_blank";
      urlLink.rel = "noopener noreferrer";
      urlLink.className = "item-link failed";
      urlLink.title = key;
      urlLink.textContent = key;

      const urlSubtitle = document.createElement("div");
      urlSubtitle.className = "item-subtitle";
      urlSubtitle.innerHTML = `
        <span class="item-type-badge failed">Url</span>
        <span>${getDomainFromUrl(key)} • ${getFailureReason(data.message)}</span>
      `;

      itemSection.appendChild(urlLink);
      itemSection.appendChild(urlSubtitle);
    } else {
      // File item
      const fileTitle = document.createElement("div");
      fileTitle.className = "item-title failed";
      fileTitle.title = key;
      fileTitle.textContent = key;

      const fileSubtitle = document.createElement("div");
      fileSubtitle.className = "item-subtitle";
      
      // Extract file extension if present
      const fileExtension = key.includes('.') ? key.split('.').pop().toUpperCase() : 'FILE';
      
      fileSubtitle.innerHTML = `
        <span class="item-type-badge failed">Warning</span>
        <span>${fileExtension} Document • ${getFailureReason(data.message)}</span>
      `;

      itemSection.appendChild(fileTitle);
      itemSection.appendChild(fileSubtitle);
    }

    // Risk section for failed items
    const riskSection = document.createElement("div");
    riskSection.className = "risk-section";

    const riskBadge = document.createElement("div");
    riskBadge.className = "risk-badge risk-failed";
    riskBadge.textContent = "Manual Review";

    riskSection.appendChild(riskBadge);

    // Expand icon
    const expandIcon = document.createElement("svg");
    expandIcon.className = "expand-icon";
    expandIcon.viewBox = "0 0 20 20";
    expandIcon.innerHTML = '<path fill="currentColor" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>';

    headerDiv.appendChild(itemSection);
    headerDiv.appendChild(riskSection);
    headerDiv.appendChild(expandIcon);

    // Content for failed items
    const contentDiv = document.createElement("div");
    contentDiv.className = "accordion-content";

    const contentInner = document.createElement("div");
    contentInner.className = "content-inner";

    // Failed section
    const failedSection = document.createElement("div");
    failedSection.className = "failed-section";


    // Toggle functionality for failed items
    headerDiv.addEventListener("click", (e) => {
      if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return;
      
      const isOpen = contentDiv.classList.contains("open");
      
      // Close all others
      accordion.querySelectorAll(".accordion-content.open").forEach(openDiv => {
        openDiv.classList.remove("open");
      });
      accordion.querySelectorAll(".accordion-header.active").forEach(activeHeader => {
        activeHeader.classList.remove("active");
        activeHeader.querySelector(".expand-icon").classList.remove("rotated");
      });
      
      if (!isOpen) {
        contentDiv.classList.add("open");
        headerDiv.classList.add("active");
        expandIcon.classList.add("rotated");
      }
    });

    item.appendChild(headerDiv);
    item.appendChild(contentDiv);
    accordion.appendChild(item);
  });

  // Process successful items
  successfulEntries.forEach(([key, data], index) => {
    const item = document.createElement("div");
    item.className = "accordion-item";
    item.style.animationDelay = `${(failedEntries.length + index) * 0.1}s`;

    const riskLevel = data.summary.overall_risk_level || 'moderate';
    const riskClass = getRiskClass(riskLevel);
    const riskLabel = getRiskLabel(riskLevel);

    // Header
    const headerDiv = document.createElement("div");
    headerDiv.className = "accordion-header";

    // Item section (URL or file)
    const itemSection = document.createElement("div");
    itemSection.className = "item-section";

    const itemIsUrl = isUrl(key);
    
    if (itemIsUrl) {
      // URL item
      const urlLink = document.createElement("a");
      urlLink.href = key;
      urlLink.target = "_blank";
      urlLink.rel = "noopener noreferrer";
      urlLink.className = "item-link";
      urlLink.title = key;
      urlLink.textContent = key;

      const urlSubtitle = document.createElement("div");
      urlSubtitle.className = "item-subtitle";
      urlSubtitle.innerHTML = `
        <span class="item-type-badge url">URL</span>
        <span>${getDomainFromUrl(key)}</span>
      `;

      itemSection.appendChild(urlLink);
      itemSection.appendChild(urlSubtitle);
    } else {
      // File item
      const fileTitle = document.createElement("div");
      fileTitle.className = "item-title";
      fileTitle.title = key;
      fileTitle.textContent = key;

      const fileSubtitle = document.createElement("div");
      fileSubtitle.className = "item-subtitle";
      
      // Extract file extension if present
      const fileExtension = key.includes('.') ? key.split('.').pop().toUpperCase() : 'FILE';
      
      fileSubtitle.innerHTML = `
        <span class="item-type-badge file">FILE</span>
        <span>${fileExtension} Document</span>
      `;

      itemSection.appendChild(fileTitle);
      itemSection.appendChild(fileSubtitle);
    }

    // Risk section
    const riskSection = document.createElement("div");
    riskSection.className = "risk-section";

    const riskBadge = document.createElement("div");
    riskBadge.className = `risk-badge ${riskClass}`;
    riskBadge.textContent = riskLabel;

    riskSection.appendChild(riskBadge);

    // Expand icon
    const expandIcon = document.createElement("svg");
    expandIcon.className = "expand-icon";
    expandIcon.viewBox = "0 0 20 20";
    expandIcon.innerHTML = '<path fill="currentColor" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>';

    headerDiv.appendChild(itemSection);
    headerDiv.appendChild(riskSection);
    headerDiv.appendChild(expandIcon);

    // Content
    const contentDiv = document.createElement("div");
    contentDiv.className = "accordion-content";

    const contentInner = document.createElement("div");
    contentInner.className = "content-inner";

    // Summary section
    const summarySection = document.createElement("div");
    summarySection.className = "summary-section";

    if (data.summary.summary) {
      const summaryText = document.createElement("p");
      summaryText.className = "summary-text";
      summaryText.textContent = data.summary.summary;
      summarySection.appendChild(summaryText);
    }

    // Top issues section
    if (data.summary.top_issues && Array.isArray(data.summary.top_issues) && data.summary.top_issues.length > 0) {
      const topIssuesDiv = document.createElement("div");
      topIssuesDiv.className = "top-issues-list";

      const topIssuesTitle = document.createElement("div");
      topIssuesTitle.className = "top-issues-title";
      topIssuesTitle.textContent = "Main Concerns:";

      const topIssuesTags = document.createElement("div");
      topIssuesTags.className = "top-issues-tags";

      data.summary.top_issues.forEach(issue => {
        const tag = document.createElement("span");
        tag.className = "issue-tag";
        tag.textContent = issue;
        topIssuesTags.appendChild(tag);
      });

      topIssuesDiv.appendChild(topIssuesTitle);
      topIssuesDiv.appendChild(topIssuesTags);
      summarySection.appendChild(topIssuesDiv);
    }

    // Show details button
    const showDetailsBtn = document.createElement("button");
    showDetailsBtn.className = "show-details-btn";
    showDetailsBtn.textContent = "Show Detailed Issues";

    const detailsContainer = document.createElement("div");
    detailsContainer.className = "details-container hidden";

    // Process cleaned_grouped_issues
    if (data.summary.cleaned_grouped_issues) {
      const issuesByCategory = document.createElement("div");
      issuesByCategory.className = "issues-by-category";

      Object.entries(data.summary.cleaned_grouped_issues).forEach(([categoryName, issues]) => {
        if (Array.isArray(issues) && issues.length > 0) {
          const categorySection = document.createElement("div");
          categorySection.className = "category-section";

          const categoryTitle = document.createElement("div");
          categoryTitle.className = "category-title";
          categoryTitle.innerHTML = `
            <span>${categoryName}</span>
            <span class="category-count">${issues.length}</span>
          `;

          const issuesGrid = document.createElement("div");
          issuesGrid.className = "issues-grid";

          issues.forEach(issue => {
            const issueItem = document.createElement("div");
            issueItem.className = "issue-item";

            const issueHeader = document.createElement("div");
            issueHeader.className = "issue-header";

            const issueType = document.createElement("span");
            issueType.textContent = issue.type || categoryName;
            issueType.style.fontWeight = "500";
            issueType.style.fontSize = "13px";

            const severityBadge = document.createElement("span");
            severityBadge.className = `severity-badge ${getSeverityClass(issue.severity)}`;
            severityBadge.textContent = (issue.severity || 'moderate').toUpperCase();

            issueHeader.appendChild(issueType);
            issueHeader.appendChild(severityBadge);

            const issueClause = document.createElement("div");
            issueClause.className = "issue-clause";
            issueClause.textContent = issue.quote || "No quote available";

            const issueExplanation = document.createElement("div");
            issueExplanation.className = "issue-explanation";
            issueExplanation.textContent = issue.explanation || "No explanation available";

            issueItem.appendChild(issueHeader);
            issueItem.appendChild(issueClause);
            issueItem.appendChild(issueExplanation);

            issuesGrid.appendChild(issueItem);
          });

          categorySection.appendChild(categoryTitle);
          categorySection.appendChild(issuesGrid);
          issuesByCategory.appendChild(categorySection);
        }
      });

      detailsContainer.appendChild(issuesByCategory);
    }

    // Toggle details functionality
    let detailsVisible = false;
    showDetailsBtn.onclick = () => {
      detailsVisible = !detailsVisible;
      detailsContainer.style.display = detailsVisible ? "block" : "none";
      showDetailsBtn.textContent = detailsVisible ? "Hide Detailed Issues" : "Show Detailed Issues";
    };

    summarySection.appendChild(showDetailsBtn);
    summarySection.appendChild(detailsContainer);
    contentInner.appendChild(summarySection);

    contentDiv.appendChild(contentInner);

    // Toggle functionality
    headerDiv.addEventListener("click", (e) => {
      if (e.target.tagName === 'A') return; // Don't toggle if clicking the link
      
      const isOpen = contentDiv.classList.contains("open");
      
      // Close all others
      accordion.querySelectorAll(".accordion-content.open").forEach(openDiv => {
        openDiv.classList.remove("open");
      });
      accordion.querySelectorAll(".accordion-header.active").forEach(activeHeader => {
        activeHeader.classList.remove("active");
        activeHeader.querySelector(".expand-icon").classList.remove("rotated");
      });
      
      if (!isOpen) {
        contentDiv.classList.add("open");
        headerDiv.classList.add("active");
        expandIcon.classList.add("rotated");
      }
    });

    item.appendChild(headerDiv);
    item.appendChild(contentDiv);
    accordion.appendChild(item);
  });

  content.appendChild(accordion);
  popup.appendChild(content);

  // Close function
  function closePopup() {
    popup.classList.remove("show");
    backdrop.classList.remove("show");
    
    setTimeout(() => {
      if (backdrop.parentNode) backdrop.remove();
      if (popup.parentNode) popup.remove();
    }, 700);
  }

  // Add keyboard support
  document.addEventListener("keydown", function escapeHandler(e) {
    if (e.key === "Escape") {
      closePopup();
      document.removeEventListener("keydown", escapeHandler);
    }
  });

  // Append to DOM and show
  document.body.appendChild(backdrop);
  document.body.appendChild(popup);

  // Trigger animations
  requestAnimationFrame(() => {
    backdrop.classList.add("show");
    popup.classList.add("show");
  });
}

// Main scanning function
async function runScanner(scanner_type) {
  if (scanner_type == "popup" && pageMatchesLegalKeywords()){
  console.log(`Checking legal keywords on page...`)
  return scanSingleLink(window.location.href)
  }
  const flaggedLinks = {};
  window.__termsScanStatus = 'running';
  const highlightElement = async (el, type = "legal") => {
    flaggedLinks[el.href] = type;
    // Optionally add visual highlight here:
    el.setAttribute("data-terms-flagged", "true");
    el.style.outline = "2px solid #12f36cff";
    el.style.outlineOffset = "2px";
  };

  const scanLinks = async () => {
    let linksFlagged = 0;
    const anchors = Array.from(document.getElementsByTagName('a'));

    for (const link of anchors) {
      if (link.getAttribute("data-terms-flagged")) continue;
      const linkText = (link.textContent || "").trim().toLowerCase();
      const href = (link.href || "").toLowerCase();
      if (
    href.includes("google.com") ||
    href.includes("accounts.google.com") ||
    href.includes("policies.google.com")
  ) {
    continue;
  }

      if (containsLegalKeyword(linkText) || containsLegalKeyword(href)) {
        let type = "terms";
  if (href.includes("privacy") || linkText.includes("privacy")) {
    type = "privacy";
  } else if (href.includes("legal") || linkText.includes("legal")) {
    type = "legal";
  }

        await highlightElement(link, type);
        linksFlagged++;
      }
    }

    if (linksFlagged > 0) {
      try {
        const analysisData = await sendFlaggedLinksBatch(flaggedLinks);
        if (analysisData) {
          renderAnalysisPopup(analysisData);
          return true;
        } else {
          throw new Error("No analysis data received.");
        }
      } catch (err) {
        console.error("❌ Error in sendFlaggedLinksBatch:", err);
        throw new Error("We couldn't analyze the flagged links. Please try again.");
      }
    }

    return false;
  };

  const scanPage = async () => {
    let retryCount = 0;
    let linksFound = false;

    while (!linksFound && retryCount < MAX_RETRIES) {
      try {
        linksFound = await scanLinks();
        if (linksFound) {
          return { status: 'success' };
        } else {
          retryCount++;
          if (retryCount < MAX_RETRIES) {
            const waitTime = INITIAL_WAIT_TIME_MS * Math.pow(3, retryCount);
            console.warn(`⚠️ No relevant links found. Retrying in ${waitTime / 1000} seconds...`);
            await sleep(waitTime);
          }
        }
      } catch (err) {
        console.error("❌ Scan error:", err);
        return { status: 'error', message: err.message || 'Unknown scan error' };
      }
    }

    return { status: 'error', message: 'No terms or privacy links found on this page.' };
  };

  function showScanStatus(status = 'loading', message = '') {
  let existing = document.getElementById('terms-scan-status');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'terms-scan-status';
    existing.style = `
      position: fixed;
      top: 16px;
      right: 16px;
      background: white;
      border: 1px solid #ccc;
      border-radius: 8px;
      padding: 8px 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-family: sans-serif;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 999999;
    `;

    const icon = document.createElement('img');
    icon.src = chrome.runtime.getURL('icons/scan.svg');
    icon.id = 'scan-status-icon';
    icon.style = 'width: 20px; height: 20px;';

    const text = document.createElement('span');
    text.id = 'scan-status-text';

    existing.appendChild(icon);
    existing.appendChild(text);
    document.body.appendChild(existing);
  }

  const icon = existing.querySelector('#scan-status-icon');
  const text = existing.querySelector('#scan-status-text');

  if (status === 'loading') {
    icon.style.filter = 'grayscale(0%)';
    icon.style.animation = 'spin 1s linear infinite';
    text.textContent = 'Scanning links...';
  } else if (status === 'error') {
    icon.style.filter = 'grayscale(100%) brightness(50%) sepia(100%) hue-rotate(-50deg)';
    icon.style.animation = '';
    text.textContent = message || 'Error occurred during scan.';
  } else if (status === 'success') {
    icon.style.filter = 'grayscale(0%) brightness(100%)';
    icon.style.animation = '';
    text.textContent = 'Scan complete.';
    setTimeout(() => existing.remove(), 3000);
  }

  // Add spinner animation
  if (!document.getElementById('scan-status-style')) {
    const style = document.createElement('style');
    style.id = 'scan-status-style';
    style.textContent = `
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
}


  try {
    let result;
  if (!scanner_type) {
    window.clearTermsFlags();
    showScanStatus('loading');
    result = await scanPage();
    if (result.status == "success") {
      showScanStatus('success');
    }
    else{
      showScanStatus('error', result.message);
    }
  } else {
      document.querySelectorAll("[data-terms-flagged]").forEach(el => {
    el.style.outline = "";
    el.style.outlineOffset = "";
    el.style.position = "";
    el.removeAttribute("data-terms-flagged");
  });
    result = await scanPage();
  }
    window.__termsScanStatus = 'idle';
    return result;
  } catch (err) {
    console.error("❌ Unexpected error during scanning:", err);
    window.__termsScanStatus = 'idle';
    return { status: 'error', message: 'Unexpected scan failure.' };
  }
}

// Observe DOM changes to detect dynamically added links
const observer = new MutationObserver((mutations) => {
  let shouldScan = false;
  
  for (const mutation of mutations) { 
    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (isPartOfAnalysisPopup(node)) continue;
          if (node.tagName === 'A' || (node.querySelector && node.querySelector('a'))) {
            const links = node.tagName === 'A' ? [node] : Array.from(node.querySelectorAll('a'));
            for (const link of links) {
                const linkText = (link.textContent || "").trim();
                const href = link.href || "";
                if (containsLegalKeyword(linkText) || containsLegalKeyword(href)) {
                  shouldScan = true;
                  break;
                
              }
            }
          }
        }
      }
    }
    if (shouldScan) break; 
  }
  
  if (shouldScan) {
    clearTimeout(window.__termsScanTimeout);
    window.__termsScanTimeout = setTimeout(() => {
      if (window.__termsScanStatus !== 'running') {
        runScanner().catch(err => console.error("Rescan error:", err));
      }
    }, 200);
  }
});

observer.observe(document.body, { 
  childList: true, 
  subtree: true,
  attributes: false 
});

// Expose functions globally
window.scanTerms = runScanner;

window.clearTermsFlags = () => {
  document.querySelectorAll("[data-terms-flagged]").forEach(el => {
    el.style.outline = "";
    el.style.outlineOffset = "";
    el.style.position = "";
    el.removeAttribute("data-terms-flagged");
  });

};
