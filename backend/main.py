import asyncio
import logging
import os
import re

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

try:
    from hindsight_client import Hindsight
except Exception:  # package missing: the app still runs without memory
    Hindsight = None

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------
load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ContentMind")


def env(name, default=""):
    return (os.getenv(name) or default).strip()


YT = env("YOUTUBE_API_KEY")
META = env("META_ACCESS_TOKEN")
IG = env("IG_BUSINESS_ID")
GROQ = env("GROQ_API_KEY")
HS_URL = env("HINDSIGHT_BASE_URL")
HS_KEY = env("HINDSIGHT_API_KEY")
BANK = env("HINDSIGHT_BANK_ID", "contentmind")

GRAPH = "https://graph.facebook.com/v21.0"
YTAPI = "https://www.googleapis.com/youtube/v3"

# If GROQ_MODELS is set in .env it overrides this list, so remove it from .env unless you need it.
GROQ_MODELS = [
    m.strip()
    for m in env("GROQ_MODELS", "llama-3.3-70b-versatile,openai/gpt-oss-120b,llama-3.1-8b-instant").split(",")
    if m.strip()
]

origins = [
    o.strip()
    for o in env("CORS_ORIGINS", "http://localhost:5500,http://127.0.0.1:5500").split(",")
    if o.strip()
]

app = FastAPI(title="ContentMind API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

# --------------------------------------------------
# HINDSIGHT MEMORY
# --------------------------------------------------
hs = None
if Hindsight and HS_URL and HS_KEY:
    try:
        hs = Hindsight(base_url=HS_URL, api_key=HS_KEY)
        logger.info("Hindsight initialized successfully")
    except Exception as e:
        logger.error("Hindsight initialization failed: %s", e)
else:
    logger.warning("Hindsight is not configured")


def bank(user):
    clean = re.sub(r"[^a-z0-9]", "", (user or "").lower())[:30]
    if not clean:
        raise ValueError("Invalid user identifier")
    return BANK + "-" + clean


def remember(user, kind, content):
    if not hs or not content or not content.strip():
        return False
    try:
        hs.retain(bank_id=bank(user), content=content.strip(), tags=["type:" + kind])
        return True
    except Exception as e:
        logger.error("Memory storage failed: %s", e)
        return False


def recall(user, query):
    if not hs or not query or not query.strip():
        return []
    try:
        result = hs.recall(bank_id=bank(user), query=query, budget="mid")
        items = getattr(result, "results", result) or []
        out = [getattr(i, "text", None) or str(i) for i in items]
        return [t for t in out if t][:8]
    except Exception as e:
        logger.error("Memory retrieval failed: %s", e)
        return []


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------
class Connect(BaseModel):
    platform: str = Field(min_length=1, max_length=30)
    handle: str = Field(min_length=1, max_length=300)


class Event(BaseModel):
    user: str = Field(min_length=1, max_length=100)
    kind: str = Field(min_length=1, max_length=50)
    text: str = Field(min_length=1, max_length=10000)


class Turn(BaseModel):
    role: str
    content: str


class Ask(BaseModel):
    user: str = Field(min_length=1, max_length=100)
    question: str = Field(min_length=1, max_length=3000)
    context: str = Field(default="", max_length=15000)
    memory_on: bool = True
    history: list[Turn] = Field(default_factory=list)
    tone: str = Field(default="Friendly", max_length=50)


# --------------------------------------------------
# HELPERS
# --------------------------------------------------
def fail(msg, code=400):
    return JSONResponse({"error": msg}, status_code=code)


def norm(handle):
    handle = handle.strip()
    m = re.search(r"youtube\.com/(?:channel/)?(@?[\w.\-]+)", handle)
    if m:
        handle = m.group(1)
    m = re.search(r"(?:instagram|facebook)\.com/([\w.\-]+)", handle)
    if m:
        handle = m.group(1)
    return handle.lstrip("@").strip("/")


def iso_secs(duration):
    m = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", duration or "")
    if not m:
        return 0
    h, mi, s = [int(x or 0) for x in m.groups()]
    return h * 3600 + mi * 60 + s


def fix_ts(ts):
    return re.sub(r"([+-]\d\d)(\d\d)$", r"\1:\2", ts or "")


async def get_json(client, url, params=None):
    r = await client.get(url, params=params)
    r.raise_for_status()
    data = r.json()
    if "error" in data:
        raise RuntimeError("External API returned an error")
    return data


# --------------------------------------------------
# YOUTUBE
# --------------------------------------------------
def yt_name(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


async def channel_by_id(client, cid):
    data = await get_json(client, YTAPI + "/channels",
                          {"part": "snippet,statistics,contentDetails", "id": cid, "key": YT})
    items = data.get("items", [])
    return items[0] if items else None


async def find_channel(client, raw):
    text = (raw or "").strip()

    m = re.search(r"youtube\.com/channel/(UC[\w-]+)", text)
    if m:
        return await channel_by_id(client, m.group(1))
    if text.startswith("UC") and len(text) == 24:
        return await channel_by_id(client, text)

    m = re.search(r"youtube\.com/@([\w.\-]+)", text)
    handle = m.group(1) if m else text.lstrip("@").strip()
    if not handle:
        return None

    if " " not in handle:  # exact handle lookup
        data = await get_json(client, YTAPI + "/channels", {
            "part": "snippet,statistics,contentDetails", "forHandle": "@" + handle, "key": YT})
        if data.get("items"):
            return data["items"][0]

    found = await get_json(client, YTAPI + "/search",
                           {"part": "snippet", "type": "channel", "q": handle, "maxResults": 5, "key": YT})
    ids = [i["snippet"]["channelId"] for i in found.get("items", []) if i.get("snippet", {}).get("channelId")]
    if not ids:
        return None

    details = await get_json(client, YTAPI + "/channels", {
        "part": "snippet,statistics,contentDetails", "id": ",".join(ids), "key": YT})

    want, partial = yt_name(handle), []
    for c in details.get("items", []):
        title, custom = yt_name(c["snippet"].get("title")), yt_name(c["snippet"].get("customUrl"))
        if want and want in (title, custom):
            return c
        if len(want) >= 5 and (want in title or want in custom):
            partial.append(c)
    if partial:
        return max(partial, key=lambda c: int(c["statistics"].get("subscriberCount", 0) or 0))
    return None


async def yt_data(handle):
    async with httpx.AsyncClient(timeout=20) as client:
        channel = await find_channel(client, handle)
        if not channel:
            return None

        uploads = channel["contentDetails"]["relatedPlaylists"]["uploads"]
        playlist = await get_json(client, YTAPI + "/playlistItems",
                                  {"part": "contentDetails", "playlistId": uploads, "maxResults": 25, "key": YT})
        ids = [i["contentDetails"]["videoId"] for i in playlist.get("items", [])]

        posts = []
        if ids:
            videos = await get_json(client, YTAPI + "/videos", {
                "part": "snippet,statistics,contentDetails", "id": ",".join(ids), "key": YT})
            for v in videos.get("items", []):
                s = v.get("statistics", {})
                posts.append({
                    "id": v["id"], "title": v["snippet"]["title"], "date": v["snippet"]["publishedAt"],
                    "views": int(s.get("viewCount", 0)), "likes": int(s.get("likeCount", 0)),
                    "comments": int(s.get("commentCount", 0)),
                    "secs": iso_secs(v["contentDetails"]["duration"]),
                    "url": "https://youtu.be/" + v["id"], "platform": "youtube",
                })
        posts.sort(key=lambda p: p["date"], reverse=True)

        st = channel.get("statistics", {})
        subs = None if st.get("hiddenSubscriberCount") else int(st.get("subscriberCount", 0))
        return {"name": channel["snippet"]["title"], "followers": subs, "posts": posts}


# --------------------------------------------------
# INSTAGRAM
# --------------------------------------------------
async def ig_data(handle):
    fields = ("business_discovery.username(" + handle + "){name,followers_count,"
              "media.limit(25){timestamp,like_count,comments_count,caption,permalink}}")
    async with httpx.AsyncClient(timeout=20) as client:
        data = await get_json(client, f"{GRAPH}/{IG}", {"fields": fields, "access_token": META})
    acc = data.get("business_discovery")
    if not acc:
        return None
    posts = [{
        "id": m.get("id", ""), "title": (m.get("caption") or "Instagram post")[:90],
        "date": fix_ts(m.get("timestamp")), "views": None,
        "likes": m.get("like_count", 0), "comments": m.get("comments_count", 0),
        "secs": None, "url": m.get("permalink", ""), "platform": "instagram",
    } for m in acc.get("media", {}).get("data", [])]
    return {"name": acc.get("name") or handle, "followers": acc.get("followers_count"), "posts": posts}


# --------------------------------------------------
# FACEBOOK
# --------------------------------------------------
async def fb_data(handle):
    fields = ("name,fan_count,posts.limit(25){created_time,message,permalink_url,"
              "likes.summary(true).limit(0),comments.summary(true).limit(0)}")
    async with httpx.AsyncClient(timeout=20) as client:
        data = await get_json(client, f"{GRAPH}/{handle}", {"fields": fields, "access_token": META})
    if "name" not in data:
        return None
    posts = [{
        "id": p.get("id", ""), "title": (p.get("message") or "Facebook post")[:90],
        "date": fix_ts(p.get("created_time")), "views": None,
        "likes": p.get("likes", {}).get("summary", {}).get("total_count", 0),
        "comments": p.get("comments", {}).get("summary", {}).get("total_count", 0),
        "secs": None, "url": p.get("permalink_url", ""), "platform": "facebook",
    } for p in data.get("posts", {}).get("data", [])]
    return {"name": data["name"], "followers": data.get("fan_count"), "posts": posts}


# --------------------------------------------------
# ROUTES: health, connect, memory
# --------------------------------------------------
@app.get("/api/health")
def health():
    return {"ok": True, "youtube": bool(YT), "meta": bool(META), "groq": bool(GROQ),
            "hindsight": bool(hs), "models": GROQ_MODELS}


@app.post("/api/connect")
async def connect(request: Connect):
    handle = norm(request.handle)
    platform = request.platform.lower().strip()
    if not handle:
        return fail("Enter a valid ID or handle.")

    demo = {"name": handle, "followers": None, "posts": [], "mode": "demo"}
    try:
        if platform == "youtube":
            if not YT:
                return demo
            data = await yt_data(handle)
            missing = "No YouTube channel found for that handle or ID."
        elif platform == "instagram":
            if not (META and IG):
                return demo
            data = await ig_data(handle)
            missing = "Instagram account not found. It must be a Business or Creator account."
        elif platform == "facebook":
            if not META:
                return demo
            data = await fb_data(handle)
            missing = "Facebook page not found or permissions are missing."
        else:
            return fail("Unknown platform.")
    except (httpx.HTTPError, KeyError, ValueError, RuntimeError) as e:
        logger.error("Social API request failed: %s %s", type(e).__name__, e)
        return fail("Could not read that account right now. Check API permissions and try again.", 502)

    if not data:
        return fail(missing, 404)
    data["mode"] = "live"
    return data


@app.post("/api/event")
async def event(request: Event):
    if not hs:
        return {"ok": False, "hindsight": False}
    ok = await asyncio.to_thread(remember, request.user, request.kind, request.text)
    return {"ok": ok, "hindsight": ok}


@app.get("/api/agent-memory")
async def agent_memory(user: str):
    if not user.strip():
        return fail("Valid user identifier required.")
    items = await asyncio.to_thread(
        recall, user, "What has this creator done, asked, accepted, rejected and preferred?")
    return {"hindsight": bool(hs), "items": items}


# --------------------------------------------------
# GROQ AI ASSISTANT (one copy only)
# --------------------------------------------------
async def groq(model, messages):
    body = {"model": model, "messages": messages, "max_tokens": 1500, "temperature": 0.6}
    if "gpt-oss" in model:
        body["reasoning_effort"] = "low"  # keeps thinking short so the answer is not cut off
    async with httpx.AsyncClient(timeout=40) as c:
        r = await c.post("https://api.groq.com/openai/v1/chat/completions",
                         headers={"Authorization": "Bearer " + GROQ}, json=body)
    try:
        j = r.json()
    except ValueError:
        raise RuntimeError(f"Groq returned status {r.status_code}: {r.text[:150]}")
    if r.status_code != 200:
        raise RuntimeError(j.get("error", {}).get("message", r.text[:200]))
    text = (j["choices"][0]["message"].get("content") or "")
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()
    if not text:
        raise RuntimeError("empty answer")
    return text


def smart_fallback(q):
    t = q.question.lower()
    if "plan" in t or "week" in t:
        tip = "Plan 3 posts this week: one value post, one behind-the-scenes, one question post."
    elif "follow" in t or "grow" in t or "subscri" in t:
        tip = "Reply to every comment in the first hour, post at a steady time, and collaborate with one creator your audience follows."
    elif "gap" in t or "idea" in t or "topic" in t:
        tip = "Make a part 2 of your best post and answer your audience's most common question."
    else:
        tip = "Pick one format, post consistently, and end every post with a question."
    return tip + " (This is a basic reply because the AI service did not answer.)"


@app.post("/api/ask")
async def ask(request: Ask):
    memories = []
    if request.memory_on and hs:
        memories = await asyncio.to_thread(recall, request.user, request.question)

    system = (
        "You are ContentMind, a practical content strategist for Indian creators. "
        f"Tone: {request.tone}. Answer the exact question asked in under 150 words, "
        "with specific, actionable steps, in plain text with no markdown tables. "
        "Use the creator's data and remembered history when relevant. Never repeat an earlier answer."
    )
    messages = [{"role": "system", "content": system}]
    messages += [{"role": t.role, "content": t.content[:1500]}
                 for t in request.history[-8:] if t.role in ("user", "assistant") and t.content]
    messages.append({"role": "user", "content": (
        f"Creator data: {request.context or 'none'}\n"
        f"Remembered history: {'; '.join(memories) or 'none'}\n"
        f"Question: {request.question}")})

    answer, error, used = None, None, None
    if not GROQ:
        error = "GROQ_API_KEY is missing in backend/.env (restart the backend after saving it)"
    else:
        for model in GROQ_MODELS:  # try the next model if one fails
            try:
                answer = await groq(model, messages)
                used = model
                break
            except Exception as e:
                error = f"{model}: {e}"
                logger.error("Groq model failed -> %s", error)

    if answer:
        if hs:
            await asyncio.to_thread(remember, request.user, "ask", "Creator asked: " + request.question)
        return {"answer": answer, "source": "groq", "model": used, "memories_used": memories}

    return {"answer": smart_fallback(request), "source": "fallback", "error": error, "memories_used": memories}