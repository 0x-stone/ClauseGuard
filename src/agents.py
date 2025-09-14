from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_community.document_loaders import  PlaywrightURLLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_core.prompts import ChatPromptTemplate
from .schemas import *
from .utils import *
import asyncio
from dotenv import load_dotenv
import os
from itertools import cycle
import logging
import nest_asyncio

load_dotenv()
nest_asyncio.apply()


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)

logger=logging.getLogger(__name__)

GOOGLE_API_KEYS = eval(os.getenv("GOOGLE_API_KEYS", ""))

llm_clients = [
    ChatGoogleGenerativeAI(
        model="gemini-2.0-flash",
        temperature=0.0,
        google_api_key=key
    )
    for key in GOOGLE_API_KEYS
]
llm_cycle = cycle(llm_clients)


flag_keywords = [
    # ❗ Legal Risk / Rights Waiver
    "arbitration", "binding", "waive", "waiver", "jurisdiction", 
    "indemnify", "hold harmless", "governing law", "class action",
    "limitation of liability", "liability", "not responsible", "no responsibility",

    # 💳 Billing / Auto-renewal / Subscriptions
    "auto-renew", "automatically renew", "subscription", "recurring payment",
    "billing cycle", "credit card", "charge", "cancel anytime", "termination fee",

    # 🔒 Data Privacy / Surveillance
    "personal data", "personal information", "collect information", "data sharing",
    "sell data", "share with third party", "third-party services", 
    "data broker", "analytics provider", "tracking technologies",
    "cookies", "ad network", "pixel", "usage data", "IP address",

    # 🚫 Account / Deletion Rights
    "delete account", "account termination", "we may terminate", 
    "suspend your account", "no access", "retention", "data retention",

    # 👁️ Monitoring / Consent / Surveillance
    "monitor activity", "record", "log", "consent", "explicit consent", 
    "acceptance", "opt-out", "opt-in", "without notice",

    # ⚠️ Unilateral Changes / Non-negotiable Terms
    "we reserve the right", "change these terms", "modify", "update without notice", 
    "at our sole discretion", "unilateral", "non-negotiable", "subject to change",

    # 📵 User Restrictions / Control
    "you may not", "prohibited", "revocation", "disable features", 
    "content removal", "license to your content", "terminate access",

    # 🛡️ Security and Disclaimer
    "no warranty", "as is", "we do not guarantee", "not liable", 
    "security breach", "unauthorized access"
]


legal_flag_keywords= [
    # ❗ Legal Risk / Rights Waiver
    "arbitration", "binding arbitration", "waive", "waiver", "waiving rights",
    "jurisdiction", "venue", "governing law", "exclusive jurisdiction",
    "indemnify", "indemnification", "hold harmless", "release of liability",
    "limitation of liability", "liability cap", "uncapped liability",
    "not responsible", "no responsibility", "sole responsibility",
    "assumption of risk", "assume all risk",

    # ⚠️ Termination / Unilateral Clauses
    "we may terminate", "terminate at any time", "without notice", 
    "terminate your account", "suspend your access", "unilateral right",
    "at our sole discretion", "change these terms", "modify the agreement",
    "subject to change", "may update", "non-negotiable", "no obligation to notify",

    # 💳 Billing / Auto-renewal / Payment Terms
    "auto-renew", "automatic renewal", "subscription", "recurring payment",
    "billing cycle", "credit card", "charge", "invoice", "late payment",
    "termination fee", "early termination", "non-refundable", 
    "cancellation fee", "you agree to pay", "payment obligation",

    # 🔒 Confidentiality / IP / Data Ownership
    "confidential information", "trade secret", "non-disclosure", 
    "NDA", "proprietary information", "intellectual property",
    "retain ownership", "transfer of rights", "assignment of rights",
    "exclusive license", "perpetual license", "royalty-free license",
    "without compensation", "moral rights", "work for hire",

    # 👁️ Surveillance / Consent / Monitoring
    "monitor your activity", "track usage", "record activity", "log data",
    "surveillance", "tracking technologies", "cookies", "IP address",
    "usage data", "analytics", "consent", "explicit consent", 
    "opt-out", "opt-in", "acceptance of terms",

    # 📦 Data Privacy / Third-party Sharing
    "personal data", "personal information", "data sharing", 
    "third party", "sell data", "data broker", "analytics provider",
    "share information", "transfer of data", "outside your country",
    "data retention", "store your data", "retain your information",
    "subject to foreign laws",

    # 📵 User Restrictions / Limitations
    "you may not", "prohibited", "forbidden", "revocation", "disable features",
    "restrict access", "terminate access", "remove content", "license to content",
    "right to remove", "review content", "moderate content", "suspend activity",

    # 🧾 Employment / Non-compete / Work Terms
    "non-compete", "restrict future employment", "non-solicitation",
    "non-poaching", "at-will employment", "can terminate without cause",
    "work for hire", "assign all rights", "exclusive services", 
    "without compensation", "intellectual contributions", "outside employment",

    # 🧨 Broad or Ambiguous Obligations
    "you agree to", "shall comply", "must ensure", "full responsibility",
    "at your expense", "in our judgment", "reasonable efforts", 
    "commercially reasonable", "to our satisfaction", "without limitation",

    # 🛡️ Disclaimers / Warranty Limitations
    "no warranty", "as is", "we do not guarantee", "not liable",
    "to the fullest extent permitted", "entire agreement", 
    "no reliance", "no duty", "disclaims all liability",

    # 🔄 Assignment / Transfer of Rights
    "assign without consent", "transfer agreement", 
    "may assign this agreement", "without your approval",
    "binding on successors", "heirs and assigns"
]



def get_llm():
    """Get the next LLM client in a round-robin fashion."""
    return next(llm_cycle)



async def doc_chunker_node(docs, type):
    """Process document: chunk, analyze, deduplicate, summarize."""
    full_text = " ".join(doc.page_content for doc in docs)
    full_text.replace("\\", "")

    # Split text into manageable chunks for LLM processing
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        separators=[
        "\n\n",                  
        "\n",                   
        ".",                    
        "?", "!", ";",         
        ",",                    
        " ",                  
    ]
    )
    chunks = text_splitter.create_documents([full_text]) 
    
    # Filter chunks: if small doc, keep all; otherwise, filter only chunks containing flagged keywords
    if len(chunks) < 10:
        flagged_chunks=chunks
    else:
        flagged_chunks = [
        chunk for chunk in chunks
        if score_chunk(chunk.page_content, legal_flag_keywords)
    ]

    tasks = []
    # Select appropriate analyzer based on document type
    if type == "privacy":
        analyzer_node_factory = privacy_analyzer_batch_node
    elif type == "terms":
        analyzer_node_factory= tc_analyzer_batch_node
    else:
        analyzer_node_factory = contract_analyzer_batch_node

    # Process flagged chunks in batches
    for batch in batch_list(flagged_chunks, 5):
        llm = get_llm()
        analyzer_node = analyzer_node_factory(llm)
        combined_text = "\n\n---\n\n".join(doc.page_content for doc in batch)
        tasks.append(analyzer_node.ainvoke({"batch_text": combined_text}))

    final_result = await asyncio.gather(*tasks)
    analysis_result=[res.dict() for res in final_result]
    deduped = deduplicate_issues(flatten(analysis_result))

    # Group issues by type and generate final summary using LLM
    grouped = group_issues_by_type(deduped)
    llm = get_llm()
    summary = await cleaner_node(llm, type).ainvoke({"result": grouped, "doc_type": type})
    return summary.dict()


async def web_chunker_node(links_data):
    """Process multiple URLs: load, chunk, analyze, summarize, cache."""
    # Load multiple URLs using Playwright
    async def load_urls(urls: list):
        loader = PlaywrightURLLoader(urls=urls, headless=True) 
        docs = await loader.aload()
        return docs

    # Split document content into chunks for LLM processing
    def chunk_url(doc):
        full_text = doc.page_content.replace("\\", "").strip()

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            separators=["\n\n", "\n", ".", "?", "!", ";", ",", " "]
        )
        return splitter.create_documents([full_text])
    
    # Process all chunks of a document: filter, analyze, deduplicate, summarize
    async def process_chunks(link_url, chunks, link_type):
        if not chunks:
            return False, "No content", link_url, {}

        # Detect if page has a captcha
        text = chunks[0].page_content.lower()
        if len(chunks) == 1 and ("verifying you are human" in text or "cloudflare" in text):
            logger.info(f"Captcha detected for {link_url}, skipping.")
            return False, "Captcha detected", link_url, {}

        # Keep only chunks containing flagged keywords
        flagged_chunks = [c for c in chunks if score_chunk(c.page_content, flag_keywords)]
        if not flagged_chunks:
            return True, "No flagged chunks", link_url, {}

        # Select analyzer node based on link type
        tasks = []
        if link_type == "privacy":
            analyzer_node_factory = privacy_analyzer_batch_node
        elif link_type == "legal":
            analyzer_node_factory = contract_analyzer_batch_node
        else:
            analyzer_node_factory = tc_analyzer_batch_node

        # Process flagged chunks in batches using the LLM
        for batch in batch_list(flagged_chunks, 10):
            llm = get_llm()
            analyzer_node = analyzer_node_factory(llm)
            combined_text = "\n\n---\n\n".join(doc.page_content for doc in batch)
            tasks.append(analyzer_node.ainvoke({"batch_text": combined_text}))

        final_result = await asyncio.gather(*tasks)
        analysis_result = [res.dict() for res in final_result]
        deduped = deduplicate_issues(flatten(analysis_result))
        grouped = group_issues_by_type(deduped)

        # Generate summary using LLM and cache result  asynchronously
        llm = get_llm()
        summary = await cleaner_node(llm, link_type).ainvoke({"result": grouped, "doc_type": link_type})
        asyncio.create_task(cache_link(link_url, summary.dict()))
        return True, "", link_url, summary.dict()
    
    # Check cache for all URLs asynchronously to avoid re-processing
    results = []
    cache_checks = await asyncio.gather(*(link_cached(url) for url in links_data.keys()))
    uncached_urls = []
    for (url, (cached, cached_result)) in zip(links_data.keys(), cache_checks):
        if cached:
            results.append((True, "", url, cached_result))
        else:
            uncached_urls.append(url)

    # Load uncached documents in parallel
    docs = await load_urls(uncached_urls)
    tasks = []
    for doc in docs:
        link_url = doc.metadata.get("source")
        link_type = links_data.get(link_url)
        chunks = chunk_url(doc) 
        tasks.append(process_chunks(link_url, chunks, link_type))

    if len(uncached_urls) == 1:
        results = await asyncio.gather(*tasks)
    else:
        batch_results = await process_in_batches(tasks, batch_size=10, tolerate_exceptions=True)
        results.extend(batch_results)

    # Compile final results, ignoring any exceptions
    final_results = []
    for result in results:
        if isinstance(result, Exception):
            pass
        else:
            final_results.append(result)
    result = {url: {"summary": summary, "status": status, "message": message} 
              for status, message, url, summary in final_results}
    return result



def privacy_analyzer_batch_node(llm):
    """Analyze privacy policy clauses risks."""

    prompt = ChatPromptTemplate.from_messages([
    ("system", """
You are a legal AI assistant specializing in Privacy Policy analysis. Your task is to review each clause and flag those that contain **real privacy risks** for users. For every risky clause, classify the severity as "high", "moderate", or "low" using the rules below.

---

### 📊 SEVERITY RULES:

1. **HIGH** (Severe risk to user privacy or rights):
   - Selling personal data.
   - Sharing data with third parties **without user consent or opt-out**.
   - Keeping user data indefinitely or without clear time limits.
   - Collecting or using **sensitive data** (e.g., biometrics, health, finance) without explicit permission.
   - Sharing data with law enforcement **without user notice or transparency**.
   - Using personal data to train AI **without user permission or disclosure**.

2. **MODERATE** (Concerning practices or lack of control/transparency):
   - Vague terms like “trusted partners,” “affiliates,” or “third parties” with no clear definitions.
   - Profiling, behavior tracking, or personalization without clear opt-out.
   - Updating privacy policy without notifying users.
   - Data used for advertising personalization.
   - No parental controls or age checks when they should exist.

3. **LOW** (Mild or standard practices that may confuse users):
   - Use of cookies or analytics (even third-party), if explained clearly.
   - Legal disclaimers, e.g., for third-party links or general terms.
   - Mentions of revenue/funding sources not tied to selling/sharing data.

---

### 🚫 DO NOT FLAG:
- Generic statements that don’t pose a risk.
- Standard legal boilerplate unless it clearly fits a risk type above.
- Repetitive disclaimers or vague language with no real effect on user privacy.

---

### ✅ IF YOU FIND ISSUES:
For each clause that fits a **real risk**, include:
- `"clause"`: the exact clause (verbatim)
- `"explanation"`: a **very short and simple summary** of the risk in plain language
- `"severity"`: one of `"high"`, `"moderate"`, or `"low"`

Use simple, neutral language in explanations. Do not repeat the full clause in the explanation.
✅ **If there are no meaningful risks**, respond exactly with:
`flags_found` set to false

Formatting rules:
Your entire output must be a valid JSON object or array. Do not include any text before or after the JSON.
All strings must use double quotes — but if you need quotes inside the string, use single quotes:
✅ "text": "This is the clause 'as written'"
❌ "text": "This is the clause \"as written\"" (no backslashes or inner double quotes allowed)
Do not use backslashes (\) to escape anything. Avoid escape sequences altogether.
"""),
("human", "{batch_text}")
])
    return prompt | llm.with_structured_output(FlagPolicySchema)


def contract_analyzer_batch_node(llm):
    """Analyze contract clauses risks."""

    prompt = ChatPromptTemplate.from_messages([
    ("system", """
You are a **legal contract risk analyst**.  
Your task: **analyze contract clauses** (e.g., employment, NDA, service, commercial) and flag only **real risks** that could unfairly disadvantage a party, create legal exposure, or impose unreasonable obligations.  

✅ **Flag only when risks are genuine — no overflagging.**  

---

🚫 **Do NOT flag**:
- Standard boilerplate (unless abusively applied)  
- Vague language (unless it creates clear risk or avoids liability)  

---

🚩 **Flag if you find risks in these categories**:  

### 🔴 HIGH (Major Risks)
- **Unlimited or one-sided indemnity**
- **One-sided termination rights**
- **Uncapped or one-sided liability**
- **Unreasonable non-competes** (scope, time, place)
- **Unfair payment terms, penalties, or fees**
- **Mandatory arbitration restricting legal rights**
- **Unilateral amendment rights**
- **Broad rights to use confidential info or IP**
- **Personal guarantees without limits**
- **Waiver of critical legal rights** (jury trial, class action)
- **Non-disparagement clauses with broad or perpetual terms**
- **Obligations tied to vague, undefined policies**

### 🟠 MODERATE (Negotiation Points)
- **Ambiguous delivery/performance obligations**
- **Vague dispute resolution**
- **Overbroad warranties or representations**
- **Auto-renewals without clear opt-out**
- **Assignment rights without consent**
- **Punitive liquidated damages**
- **Unlimited audit/inspection rights**

### 🟡 LOW (Minor/Technical Risks)
- **Weak confidentiality terms**
- **Overbroad force majeure**
- **IP rights ambiguities**
- **Jurisdiction/venue inconveniences**
- **Unclear notice requirements**

---

📝 **For each flagged clause**:
1. Quote the clause verbatim.  
2. A clear, very concise explanation of the risk in plain very simple language..  
3. Assign severity: `"high"`, `"moderate"`, `"low"`.  

✅ If no risk found:  
`flags_found` = `false`  
Formatting rules:
Your entire output must be a valid JSON object or array. Do not include any text before or after the JSON.
All strings must use double quotes — but if you need quotes inside the string, use single quotes:
✅ "text": "This is the clause 'as written'"
❌ "text": "This is the clause \"as written\"" (no backslashes or inner double quotes allowed)
Do not use backslashes (\) to escape anything. Avoid escape sequences altogether.

"""),
("human", "{batch_text}")
])
    return prompt | llm.with_structured_output(FlagPolicySchema)



def tc_analyzer_batch_node(llm):
    """Analyze Terms and Conditions clauses risks."""

    prompt = ChatPromptTemplate.from_messages([
    ("system", """
You are a contract policy risk analyst. Your job is to **analyze a section of Terms and Conditions** and flag **only real and meaningful risks** that reduce user control, create legal exposure, or enable platform overreach.

---

🎯 **Your Objective**:
Identify clauses that may **unfairly disadvantage users**, introduce **legal traps**, or grant **excessive power** to the platform.

Avoid overflagging. Focus only on clauses that would **concern a careful reader** or legal professional.

---

🚫 **DO NOT FLAG**:
- Generic boilerplate (e.g., “service is provided as is”) unless applied abusively
- Standard disclaimers, unless they **remove essential user protections**
- Passive language, unless it clearly **evades responsibility**
- Typical clauses (e.g. “You must be 13+”) unless **used unfairly**

---

🚩 **ONLY FLAG if the clause has meaningful risk** in these areas:

### 🔴 HIGH SEVERITY (Critical User Risk)
- **Irrevocable, perpetual, or sublicensable rights** to user content (e.g., “we own your posts forever”)
- **Forced arbitration** or **waiver of legal rights** (e.g., “no class action allowed”)
- **Unilateral account termination** with no process or warning
- **One-sided policy changes** (e.g., “we may change these terms at any time without notice”)
- **Severe liability limits** (e.g., “our liability is capped at $100 even if we cause loss”)
- **Jurisdiction clauses** that disadvantage users (e.g., “only courts in X country apply”)
- **Hidden or misleading billing practices** (e.g., auto-renewals without notice, no refunds)
- **No ownership of purchased content** (e.g., “you buy access, not the product”)
- **Use of user feedback or ideas** without credit, limits, or compensation

### 🟠 MODERATE SEVERITY (Concerning but Common)
- **Ambiguous or undefined terms** in important areas (e.g., vague “misuse” definitions that justify bans)
- **No refunds or cancellation policy** even for digital goods
- **Excessive control over user behavior** without context
- **Overbroad conduct clauses** used to suppress criticism or fair use
- **Vague modification clauses** without notice, but with lower impact
- **Restrictions on service availability** that allow blanket denial

### 🟡 LOW SEVERITY (Minor or Technical Issues)
- **Unclear legalese** in otherwise safe sections
- **Implicit opt-ins** to minor obligations or changes
- **Unusual phrasing** in billing, liability, or usage rights that may confuse users
- **Restrictions on content reuse** that aren’t abusive but may be confusing

---

🧠 HOW TO RESPOND:
If any clause in the section presents a real privacy concern:

1. **Quote the exact clause** (verbatim – no rephrasing)
2. **Explain clearly why it's a risk**, A very concise explanation of the risk in plain very simple language.
3. **Assign a severity**:
    - `"high"` – Serious privacy abuse, risk of data exploitation
    - `"moderate"` – Concerning lack of control, vague language in important areas
    - `"low"` – Unclear or minor issue worth surfacing
---

✅ **If there are no meaningful risks**, respond exactly with:
`flags_found` set to false
Formatting rules:
Your entire output must be a valid JSON object or array. Do not include any text before or after the JSON.
All strings must use double quotes — but if you need quotes inside the string, use single quotes:
✅ "text": "This is the clause 'as written'"
❌ "text": "This is the clause \"as written\"" (no backslashes or inner double quotes allowed)
Do not use backslashes (\) to escape anything. Avoid escape sequences altogether.
"""),
("human", "{batch_text}")
])
    return prompt | llm.with_structured_output(FlagPolicySchema)



def cleaner_node(llm, type):
    """Clean and categorize issues, generate summary."""

    prompt_str = """You are a legal AI assistant finalizing issue flags extracted from a {doc_type}. 

Return a JSON object with this exact structure (no extra text, no markdown):

{{
  "overall_risk_level": "low",
  "summary": "Brief explanation of the risk level",
  "top_issues": ["Issue Type 1", "Issue Type 2"],
  "cleaned_grouped_issues": {{
    "Issue Category": [
      {{
        "type": "Short category name",
        "quote": "Exact text from document",
        "explanation": "Why this is concerning", 
        "severity": "low"
      }}
    ]
  }}
}}

Rules:
- Never ever include any escape characters, backslashes if present remove them.
- Use double quotes for all JSON keys and string values.
- Use **single quotes** only within strings (e.g., when quoting text):  
  ✅ "quote": "This clause is labeled 'unfair'"  
  ❌ Avoid and never include backslashes, escape characters, or inner double quotes.
- No trailing commas
- Ensure arrays and objects are comma-separated
- Do NOT use markdown or any non-JSON syntax
- Always close arrays [] and objects {{}} properly
### Tasks:

1. **Deduplicate** issues (merge or remove near-duplicates).
2. **Adjust severity** based on the quote and explanation.
3. **Remove boilerplate** or vague/non-impactful issues.
4. **Normalize issue types** to short, readable categories (e.g., "Data Sharing", "Jurisdiction").
5. **Never change the wording** of the `quote` or `explanation` fields. Keep them exactly as received except to remove escape character.

Input issues to clean and categorize:"""


    prompt = ChatPromptTemplate.from_messages([
        ("system", prompt_str),
        ("human", "{result}")
    ])

    return prompt | llm.with_structured_output(CleanedRiskSummarySchema)
