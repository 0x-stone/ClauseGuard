from fastapi import FastAPI, UploadFile, HTTPException, Form, File
from fastapi.responses import JSONResponse
from fastapi.requests import Request
from .schemas import TCSchema
from .agents import doc_chunker_node, web_chunker_node
from fastapi.middleware.cors import CORSMiddleware
from langchain_community.document_loaders import PyPDFLoader, TextLoader
import os
import tempfile
from urllib.parse import urlparse
import logging


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)


app=FastAPI(title="ClauseGuard API", version="0.0.3")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def is_valid_url(url: str) -> bool:
    try:
        result = urlparse(url)
        return all([result.scheme in ("https", "http"), result.netloc])
    except Exception:
        return False

@app.get("/")
async def home():
    return {"status": "ClauseGuard"}


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/v3/analyze/links")
async def tc_analyze(data: TCSchema):
    logger.info(f"Received new data for processing: {data.dict()}")
    
    # Validate and filter URLs
    unique_links = {}
    for url, link_type in data.links.items():
        if is_valid_url(url):
            unique_links[url] = link_type
        else:
            logger.warning(f"Skipping invalid URL: {url}")

    # Proceed only with unique valid URLs
    result = await web_chunker_node(unique_links)
    if len(unique_links) > 20:
        logger.warning("Received %d unique valid URLs, exceeding the 20 link cap.", len(unique_links))
        raise HTTPException(
            status_code=400,
            detail=f"Too many legal links ({len(unique_links)}). The maximum allowed is 20."
        )
    return JSONResponse(result)



@app.post("/v3/analyze/doc")
async def doc_analyze(file: UploadFile = File(),  doc_type: str = Form(...)):
    # Validate file type and size
    if file.content_type not in ["application/pdf", "text/plain"]:
        raise HTTPException(status_code=400, detail="Only PDF and plain text files are supported.")
    if file.size > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
    if doc_type not in ("terms", "legal", "privacy"):
        raise HTTPException(detail="Invalid doc_type. Must be one of: terms, legal, privacy", status_code=400)
    
    # Save the uploaded file to a temporary location
    with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        if file.content_type == "application/pdf":
            loader = PyPDFLoader(tmp_path)
        elif file.content_type == "text/plain":
            loader = TextLoader(tmp_path)

        docs= await loader.aload()

        analysis_result = await doc_chunker_node(docs, doc_type)

        return JSONResponse({str(file.filename):{"summary":analysis_result, "status":True, "message":""}})

    finally:
        os.remove(tmp_path)


