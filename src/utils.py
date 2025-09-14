from collections import defaultdict
from .database import scan_cache_table
from datetime import datetime, timezone, timedelta
import asyncio


def batch_list(lst, batch_size):
    """Yield successive n-sized chunks from lst."""
    for i in range(0, len(lst), batch_size):
        yield lst[i:i + batch_size]

def deduplicate_issues(issues):
    """Remove duplicates based on type + quote."""
    seen = set()
    unique = []
    for issue in issues:
        if not isinstance(issue, dict):
            continue
        key = (issue.get('type'), issue.get('quote'))
        if key not in seen:
            seen.add(key)
            unique.append(issue)
    return unique


def flatten(list_of_lists):
    """Flatten a list of lists of issues into a single list of issues."""
    return [item for sublist in list_of_lists for item in sublist.get("issues")]

def group_issues_by_type(issues):
    """Group issues by their type."""
    grouped = defaultdict(list)
    for issue in issues:
        grouped[issue["type"]].append(issue)
    return dict(grouped)

def score_chunk(text, keywords, threshold=2):
    """Score a text chunk based on the presence of keywords."""
    text = text.lower()
    score = sum(1 for kw in keywords if kw in text)
    return score >= threshold

async def process_in_batches(tasks, batch_size=10, tolerate_exceptions=True):
    """Process a list of async tasks in batches."""
    results = []
    for i in range(0, len(tasks), batch_size):
        batch = tasks[i:i+batch_size]
        if tolerate_exceptions:
            batch_results = await asyncio.gather(*batch, return_exceptions=True)
        else:
            batch_results = await asyncio.gather(*batch)
        results.extend(batch_results)
    return results

async def link_cached(link):
    """Check if the link is already cached in the database."""
    cached = await scan_cache_table.find_one({"link": link, "timestamp": {"$gte": datetime.now(timezone.utc) - timedelta(hours=24)}})
    if cached:
        return True, cached.get("data")
    else:
        return False, None

async def cache_link(link, data):
    """Cache the analysis result for a link in the database."""
    await scan_cache_table.update_one(
        {"link": link},
        {
            "$set": {
                "data": data,
                "timestamp": datetime.now(timezone.utc)
            }
        },
        upsert=True
    )