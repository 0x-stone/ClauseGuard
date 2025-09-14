document.addEventListener('DOMContentLoaded', function () {
  // Element references
  const tabButtons = document.querySelectorAll('.tab-button');
  const tabContents = document.querySelectorAll('.tab-content');
  const scanButton = document.getElementById('scan-btn');
  const scanIcon = document.querySelector('.scan-icon');
  const termsList = document.getElementById('terms-list');
  const emptyState = document.getElementById('empty-state');
  const fileInput = document.getElementById('file-input');
  const fileLabel = document.getElementById('file-label');
  const fileName = document.getElementById('file-name');
  const urlInput = document.getElementById('url-input');
  const documentTypeSection = document.getElementById('document-type-section');
  const documentTypeOptions = document.querySelectorAll('.document-type-option');
  const TC_BACKEND_URL = `https://clauseguard.0xstone.xyz/v3`;

  let currentTab = 'page';
  let selectedFile = null;
  let selectedDocumentType = null;

  const legalKeywords = [
    'terms', 'privacy', 'policy', 'agreement', 'legal', 'condition', 'term',
    'terms-of-service', 'privacy-policy', 'user-agreement', 'tos', 'condition', 'help', 'condition-of-use', 'condition_of_use',
    'data-protection', 'cookie-policy', 'disclaimer', 'acceptable-use', 'eula', 'gdpr', 'ccpa'
  ];

  // Send flagged links to backend for analysis
  const sendFlaggedLinks = async (flaggedLinks) => {
    if (Object.keys(flaggedLinks).length === 0) return null;
    const response = await fetch(`${TC_BACKEND_URL}/analyze/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ links: flaggedLinks })
    });
    const data = await response.json();
    return data;
  };

  // Check if text contains any legal keywords
  const containsLegalKeyword = (text) => {
    if (!text || typeof text !== 'string') return false;
    const lower = text.toLowerCase().trim();
    return legalKeywords.some((keyword) => {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const isSingleWord = !keyword.includes(' ');
      const pattern = isSingleWord ? `\\b${escaped}\\b` : escaped;
      const regex = new RegExp(pattern, 'i');
      return regex.test(lower);
    });
  };

  // Scan a single URL
  async function scanSingleLink(link) {
    const flaggedLinks = {};
    const url = new URL(link);
    const href = url.href.toLowerCase();
    const pathname = url.pathname.toLowerCase();
    const hash = url.hash.toLowerCase();

    const hasKeyword = containsLegalKeyword(href) || containsLegalKeyword(pathname) || containsLegalKeyword(hash);

    if (!hasKeyword) {
      return { status: 'error', message: 'The link you provided doesn’t appear to point to a legal page like a Privacy Policy or Terms of Service.' };
    }

  let type = "terms";
  if (href.includes("privacy") || pathname.includes("privacy") || hash.includes("privacy")) {
    type = "privacy";
  } else if (href.includes("legal") || pathname.includes("legal") || hash.includes("legal")) {
    type = "legal";
  }
    
    flaggedLinks[href] = type;
    
    try {
      const analysisData = await sendFlaggedLinks(flaggedLinks);
      if (analysisData) {
        return { status: 'success', data: analysisData, sourceUrl: href };
      } else {
        return { status: 'error', message: 'We couldn’t retrieve any analysis for this link. Please try again or use a different one..' };
      }
    } catch (err) {
      console.error('Error analyzing link:', err);
      return { status: 'error', message: 'Something went wrong while analyzing the link. Please try again later.' };
    }
  }

  // Display results in the popup
  function displayResults(results) {
    termsList.innerHTML = '';
    emptyState.style.display = 'none';

    if (results.status == 'error') {
      termsList.innerHTML = `
<div class="error-message" 
     style="color: #4B0082; padding: 16px; text-align: center; background: #f9f5ff; border: 1px solid #d1b3ff; border-radius: 8px; margin: 8px 0;">
  <strong>⚠️ Analysis Incomplete</strong><br>
  ${results.message || 'The scan couldn’t finish. Please try again or check the page manually.'}
</div>
      `;
      return;
    } else if (results.data && results.data[Object.keys(results.data)[0]].status == false) {
            termsList.innerHTML = `
<div class="error-message" 
     style="color: #4B0082; padding: 16px; text-align: center; background: #f9f5ff; border: 1px solid #d1b3ff; border-radius: 8px; margin: 8px 0;">
  <strong>⚠️ Manual Review Required</strong><br>
  ${results.message || 'This page is protected by CAPTCHA, so it can’t be scanned automatically.'}
</div>
      `;
      return;
    }

    if (!results.data) {
      emptyState.style.display = 'flex';
      return;
    }

    const data = results.data;
    let documentTitle = '';
    let analysisResult = null;

    if (results.sourceUrl) {
      documentTitle = results.sourceUrl;
      analysisResult = data[Object.keys(data)[0]];
    } else {
      const keys = Object.keys(data);
      if (keys.length > 0) {
        documentTitle = keys[0];
        analysisResult = data[keys[0]];
      }
    }

    if (!analysisResult) {
      emptyState.style.display = 'flex';
      return;
    }

    // Create summary card
    const summaryCard = createSummaryCard(documentTitle, analysisResult.summary);
    termsList.appendChild(summaryCard);
  }

  // Create a summary card element
  function createSummaryCard(title, analysis) {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.style.cssText = `
      background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%);
      border-radius: 16px;
      padding: 20px;
      margin-bottom: 16px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
      border: 1px solid rgba(102, 126, 234, 0.2);
      transition: all 0.3s ease;
    `;

    const riskLevel = analysis.overall_risk_level || 'unknown';
    const riskColor = getRiskColor(riskLevel);
    const riskIcon = getRiskIcon(riskLevel);

    card.innerHTML = `
      <div class="result-header" style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
        <div class="risk-badge" style="
          background: ${riskColor};
          color: white;
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          display: flex;
          align-items: center;
          gap: 6px;
        ">
          ${riskIcon} ${riskLevel} Risk
        </div>
      </div>

      <h3 class="document-title" style="
        font-size: 14px;
        font-weight: 600;
        color: #2d3748;
        margin-bottom: 12px;
        word-break: break-word;
        line-height: 1.4;
      ">${title}</h3>

      <div class="summary-section" style="margin-bottom: 16px;">
        <p class="summary-text" style="
          font-size: 13px;
          color: #4a5568;
          line-height: 1.5;
          margin-bottom: 12px;
        ">${analysis.summary || 'No summary available'}</p>
      </div>

      <div class="top-issues" style="margin-bottom: 16px;">
        <h4 style="font-size: 13px; font-weight: 600; color: #2d3748; margin-bottom: 8px;">
          🚨 Top Issues:
        </h4>
        <div class="issues-list" style="display: flex; flex-wrap: wrap; gap: 6px;">
          ${(analysis.top_issues || []).map(issue => `
            <span class="issue-tag" style="
              background: rgba(102, 126, 234, 0.1);
              color: #667eea;
              padding: 4px 8px;
              border-radius: 12px;
              font-size: 11px;
              font-weight: 500;
            ">${issue}</span>
          `).join('')}
        </div>
      </div>

      <button class="view-details-btn" style="
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        padding: 10px 16px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.3s ease;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 12px rgba(102, 126, 234, 0.3)'"
         onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">
        📋 View Detailed Report
      </button>
    `;

    // Add click event for detailed view
    const viewDetailsBtn = card.querySelector('.view-details-btn');
    viewDetailsBtn.addEventListener('click', () => {
      showDetailedReport(title, analysis);
    });

    return card;
  }

  // Get color based on risk level
  function getRiskColor(riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'high': return '#e53e3e';
      case 'medium': case 'moderate': return '#dd6b20';
      case 'low': return '#38a169';
      default: return '#718096';
    }
  }

  // Get icon based on risk level
  function getRiskIcon(riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'high': return '🔴';
      case 'medium': case 'moderate': return '🟡';
      case 'low': return '🟢';
      default: return '⚪';
    }
  }

  // Show detailed report in a modal
  function showDetailedReport(title, analysis) {
    // Create a modal or new view for detailed report
    const modal = document.createElement('div');
    modal.className = 'detailed-modal';
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    `;

    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
      background: white;
      border-radius: 16px;
      padding: 24px;
      max-width: 90vw;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
    `;

    let detailedHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <h2 style="font-size: 18px; font-weight: 700; color: #2d3748;">Detailed Analysis Report</h2>
        <button class="close-modal" style="
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #718096;
          padding: 4px;
        ">×</button>
      </div>

      <div class="document-info" style="
        background: #f7fafc;
        padding: 16px;
        border-radius: 12px;
        margin-bottom: 20px;
        border-left: 4px solid #667eea;
      ">
        <h3 style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">Document:</h3>
        <p style="font-size: 13px; color: #4a5568; word-break: break-word;">${title}</p>
      </div>

      <div class="overall-summary" style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; font-weight: 600; margin-bottom: 12px; color: #2d3748;">
          📊 Overall Assessment
        </h3>
        <div style="
          background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%);
          padding: 16px;
          border-radius: 12px;
          border: 1px solid rgba(102, 126, 234, 0.1);
        ">
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
            <span style="
              background: ${getRiskColor(analysis.overall_risk_level || 'unknown')};
              color: white;
              padding: 6px 12px;
              border-radius: 20px;
              font-size: 12px;
              font-weight: 600;
              text-transform: uppercase;
            ">
              ${getRiskIcon(analysis.overall_risk_level || 'unknown')} ${analysis.overall_risk_level || 'Unknown'} Risk
            </span>
          </div>
          <p style="font-size: 13px; color: #4a5568; line-height: 1.5;">
            ${analysis.summary || 'No summary available'}
          </p>
        </div>
      </div>
    `;

    // Add detailed issues if available
    if (analysis.cleaned_grouped_issues) {
      detailedHTML += `
        <div class="detailed-issues" style="margin-bottom: 24px;">
          <h3 style="font-size: 16px; font-weight: 600; margin-bottom: 16px; color: #2d3748;">
            🔍 Detailed Issues Analysis
          </h3>
      `;

      Object.entries(analysis.cleaned_grouped_issues).forEach(([category, issues]) => {
        detailedHTML += `
          <div class="issue-category" style="
            background: white;
            border: 1px solid rgba(102, 126, 234, 0.1);
            border-radius: 12px;
            padding: 16px;
            margin-bottom: 16px;
          ">
            <h4 style="
              font-size: 14px;
              font-weight: 600;
              color: #2d3748;
              margin-bottom: 12px;
              text-transform: capitalize;
            ">${category}</h4>
        `;

        issues.forEach((issue, index) => {
          const severityColor = getSeverityColor(issue.severity);
          detailedHTML += `
            <div class="issue-item" style="
              background: rgba(102, 126, 234, 0.02);
              border-left: 4px solid ${severityColor};
              padding: 12px;
              margin-bottom: 12px;
              border-radius: 8px;
            ">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                <span style="
                  background: ${severityColor};
                  color: white;
                  padding: 2px 8px;
                  border-radius: 12px;
                  font-size: 11px;
                  font-weight: 600;
                  text-transform: uppercase;
                ">${issue.severity}</span>
                <span style="font-size: 13px; font-weight: 600; color: #2d3748;">
                  ${issue.type || 'Issue'}
                </span>
              </div>
              
              ${issue.quote ? `
                <div style="
                  background: rgba(102, 126, 234, 0.1);
                  padding: 8px 12px;
                  border-radius: 6px;
                  margin-bottom: 8px;
                  font-style: italic;
                  font-size: 12px;
                  color: #4a5568;
                ">
                  "${issue.quote}"
                </div>
              ` : ''}
              
              <p style="font-size: 12px; color: #4a5568; line-height: 1.4;">
                ${issue.explanation || 'No explanation available'}
              </p>
            </div>
          `;
        });

        detailedHTML += '</div>';
      });

      detailedHTML += '</div>';
    }

    modalContent.innerHTML = detailedHTML;
    modal.appendChild(modalContent);
    document.body.appendChild(modal);

    // Close modal functionality
    const closeBtn = modalContent.querySelector('.close-modal');
    closeBtn.addEventListener('click', () => {
      document.body.removeChild(modal);
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });
  }

  // Get color based on severity
  function getSeverityColor(severity) {
    switch (severity?.toLowerCase()) {
      case 'high': return '#e53e3e';
      case 'medium': case 'moderate': return '#dd6b20';
      case 'low': return '#38a169';
      default: return '#718096';
    }
  }

  // Tab switching
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tabName = button.dataset.tab;
      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));
      button.classList.add('active');
      document.getElementById(`${tabName}-tab`).classList.add('active');
      currentTab = tabName;
      updateScanButton();
    });
  });

  // Document type selection
  documentTypeOptions.forEach(option => {
    option.addEventListener('click', () => {
      documentTypeOptions.forEach(opt => opt.classList.remove('selected'));
      option.classList.add('selected');
      selectedDocumentType = option.dataset.type;
      updateScanButton();
    });
  });

  // File upload
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      selectedFile = file;
      fileName.textContent = file.name;
      fileName.style.display = 'block';
      fileLabel.innerHTML = '<span>✅</span><span>File selected</span>';
      documentTypeSection.classList.add('show');
      documentTypeOptions.forEach(opt => opt.classList.remove('selected'));
      selectedDocumentType = null;
      updateScanButton();
    }
  });

  // Drag and drop file
  fileLabel.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileLabel.classList.add('drag-over');
  });

  fileLabel.addEventListener('dragleave', () => {
    fileLabel.classList.remove('drag-over');
  });

  fileLabel.addEventListener('drop', (e) => {
    e.preventDefault();
    fileLabel.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) {
      selectedFile = file;
      fileName.textContent = file.name;
      fileName.style.display = 'block';
      fileLabel.innerHTML = '<span>✅</span><span>File selected</span>';
      documentTypeSection.classList.add('show');
      documentTypeOptions.forEach(opt => opt.classList.remove('selected'));
      selectedDocumentType = null;
      updateScanButton();
    }
  });

  urlInput.addEventListener('input', updateScanButton);

  // Update scan button state
  function updateScanButton() {
    const scanText = scanButton.querySelector('span:last-child');
    let isEnabled = false;

    switch (currentTab) {
      case 'page':
        scanText.textContent = 'Scan Current Page';
        isEnabled = true;
        break;
      case 'url':
        scanText.textContent = 'Scan URL';
        isEnabled = urlInput.value.trim() !== '';
        break;
      case 'file':
        scanText.textContent = 'Scan File';
        isEnabled = selectedFile !== null && selectedDocumentType !== null;
        break;
    }

    scanButton.disabled = !isEnabled;
  }

  scanButton.addEventListener('click', async () => {
    if (scanButton.disabled) return;

    const originalContent = scanButton.innerHTML;
    scanIcon.classList.add('loading');
    scanButton.disabled = true;
    termsList.innerHTML = '';
    emptyState.style.display = 'none';
    scanButton.innerHTML = "Scanning...";
    
    try {
      let results = [];
      switch (currentTab) {
        case 'page':
          results = await scanCurrentPage();
          break;
        case 'url':
          results = await scanSingleLink(urlInput.value.trim());
          break;
        case 'file':
          results = await scanFile(selectedFile, selectedDocumentType);
          break;
      }

      // Display results regardless of success/error
      displayResults(results);
      
      scanIcon.classList.remove('loading');
      scanButton.innerHTML = results.status === 'success' ? '✅ Scan Complete!' : '❌ Scan Failed';
      scanButton.style.backgroundColor = results.status === 'success' ? '#28a745' : '#dc3545';
      scanButton.style.borderColor = results.status === 'success' ? '#28a745' : '#dc3545';
      scanButton.style.color = 'white';
      
      // Auto-close after delay only on success
      if (results.status == 'success') {
                setTimeout(() => {
          scanButton.innerHTML = originalContent;
          scanButton.disabled = false;
          scanButton.style.backgroundColor = '';
          scanButton.style.borderColor = '';
          scanButton.style.color = '';
        }, 5000);
      } else {
        // Reset button on error after delay
        setTimeout(() => {
          scanButton.innerHTML = originalContent;
          scanButton.disabled = false;
          scanButton.style.backgroundColor = '';
          scanButton.style.borderColor = '';
          scanButton.style.color = '';
        }, 3000);
      }

    } catch (error) {
      console.error('Scan error:', error);
      
      displayResults({ status: 'error', message: error.message || 'Scan failed' });
      
      scanButton.innerHTML = '❌ Scan Failed';
      scanButton.style.backgroundColor = '#dc3545';
      scanButton.style.borderColor = '#dc3545';
      scanButton.style.color = 'white';
      scanIcon.classList.remove('loading');
      
      setTimeout(() => {
        scanButton.innerHTML = originalContent;
        scanButton.disabled = false;
        scanButton.style.backgroundColor = '';
        scanButton.style.borderColor = '';
        scanButton.style.color = '';
      }, 3000);
    }
  });

  // Scan the current active tab
  async function scanCurrentPage() {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Scan timeout - no response after 60 seconds'));
      }, 60000);

      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        if (tabs.length === 0) {
          clearTimeout(timeout);
          return reject(new Error('No active tab found'));
        }
        const tabId = tabs[0].id;

        chrome.scripting.executeScript({
          target: { tabId },
          files: ['content.js']
        }, () => {
          if (chrome.runtime.lastError) {
            clearTimeout(timeout);
            return reject(new Error(chrome.runtime.lastError.message));
          }

          chrome.tabs.sendMessage(tabId, { action: "scan" }, function (response) {
            clearTimeout(timeout);
            
            if (chrome.runtime.lastError) {
              return reject(new Error(chrome.runtime.lastError.message));
            }
            
            if (!response) {
              console.log('No response from content script');
              return reject(new Error('No response from content script'));
            }

            if (response.status === 'success' || response.status !== 'error') {
              resolve(response);
            } else {
              console.log('Scan failed with response:', response);
              reject(new Error(response.message || 'An unknown error occurred during the scan.'));
            }
          });
        });
      });
    });
  }

  // Scan uploaded file
  async function scanFile(file, documentType) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('doc_type', documentType);

    try {
      const response = await fetch(`${TC_BACKEND_URL}/analyze/doc`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        return { status: 'error', message: 'File analysis failed. Please try again or make sure the file is in a supported format (PDF or TXT).' };
      }

      const result = await response.json();
      return { status: 'success', data: result };
    } catch (error) {
      console.error('Error sending file to backend:', error);
      return { status: 'error', message: 'Unable to connect to the server. Please check your internet connection and try again.' };
    }
  }

  updateScanButton();
});