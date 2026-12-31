#!/usr/bin/env python3
"""Research probe for docs/research/tmdb.md. Not app code.

Re-captures the sample responses in samples/, checks the fields the report relies
on, and builds one example shared deck. Exits non-zero if a check fails.

    TMDB_API_READ_TOKEN=... python3 docs/research/tmdb/capture.py

The token is optional where a proxy adds it. It is only ever sent as a header,
so it cannot end up in a saved file. Standard library only.
"""
import datetime
import json
import os
import pathlib
import urllib.parse
import urllib.request

API = "https://api.themoviedb.org/3/"
IMG = "https://image.tmdb.org/t/p/"
OUT = pathlib.Path(__file__).parent / "samples"
TODAY = datetime.date.today()
TOKEN = os.environ.get("TMDB_API_READ_TOKEN")

LOCALE = {"language": "en-AU", "region": "AU"}
MIN_VOTES, MIN_RATING, MIN_AGE_DAYS, BATCH = 200, 6.0, 90, 20

# Theme chips: label -> TMDB keyword id. Each was looked up with /search/keyword.
THEMES = {
    "Heist": 10051, "Time travel": 4379, "Time loop": 10854, "True story": 9672,
    "Based on a book": 818, "Whodunit": 12570, "Spy": 470, "Courtroom": 33519,
    "Revenge": 9748, "Survival": 10349, "Road trip": 7312, "Coming of age": 10683,
    "Christmas": 207317, "Sport": 6075, "Superhero": 9715, "Space": 9882,
    "Dystopia": 4565, "Zombie": 12377, "Martial arts": 779, "Australia": 5657,
}


def get(path, **params):
    url = API + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    if TOKEN:
        req.add_header("Authorization", "Bearer " + TOKEN)
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.load(res)


def save(name, path, params, body):
    request = "GET /3/" + path + ("?" + urllib.parse.urlencode(params) if params else "")
    doc = {"request": request, "captured": TODAY.isoformat(), "response": body}
    OUT.mkdir(exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


def trim(value, limit=3):
    """Shorten every list so samples stay readable."""
    if isinstance(value, list):
        return [trim(v, limit) for v in value[:limit]]
    if isinstance(value, dict):
        return {k: trim(v, limit) for k, v in value.items()}
    return value


def sample(name, path, params=None, shape=trim):
    params = params or {}
    body = get(path, **params)
    save(name, path, params, shape(body))
    return body


def check(condition, message):
    if not condition:
        raise SystemExit("CHECK FAILED: " + message)


def discover_params(**extra):
    return {
        **LOCALE, "include_adult": "false", "sort_by": "popularity.desc",
        "vote_count.gte": MIN_VOTES, "vote_average.gte": MIN_RATING,
        "primary_release_date.lte": (TODAY - datetime.timedelta(days=MIN_AGE_DAYS)).isoformat(),
        **extra,
    }


def good(movie):
    """Quality floor, applied to recommendations too (they cannot be filtered server side)."""
    cutoff = (TODAY - datetime.timedelta(days=MIN_AGE_DAYS)).isoformat()
    return bool(
        movie["vote_count"] >= MIN_VOTES and movie["vote_average"] >= MIN_RATING
        and movie.get("release_date") and movie["release_date"] <= cutoff
        and movie["poster_path"] and movie["overview"]
        and not movie["adult"] and not movie.get("softcore")
    )


def profile(person):
    """Genres and themes picked directly, plus those derived from tagged movies."""
    genres, themes, seeds = set(person["genres"]), set(person["themes"]), []
    counts = {}
    for title, tag in person["movies"]:
        hit = get("search/movie", query=title, include_adult="false", **LOCALE)["results"][0]
        detail = get(f"movie/{hit['id']}", language="en-AU", append_to_response="keywords")
        seeds.append((detail, tag))
        for g in detail["genres"]:
            counts[g["id"]] = counts.get(g["id"], 0) + 1
        ids = {k["id"] for k in detail["keywords"]["keywords"]}
        themes |= {label for label, kid in THEMES.items() if kid in ids}
    genres |= set(sorted(counts, key=lambda g: -counts[g])[:2])
    return genres, themes, seeds


def candidates(genres, themes, seeds):
    """movie id -> (score, movie). Genre hit 1, theme hit 2, recommended from a seed 3."""
    pool = {}

    def add(movies, source, points):
        for m in movies:
            if good(m):
                entry = pool.setdefault(m["id"], ({}, m))
                entry[0][source] = points

    for page in (1, 2):
        if genres:
            q = discover_params(with_genres="|".join(map(str, sorted(genres))), page=page)
            add(get("discover/movie", **q)["results"], "genre", 1)
        if themes:
            q = discover_params(with_keywords="|".join(str(THEMES[t]) for t in sorted(themes)), page=page)
            add(get("discover/movie", **q)["results"], "theme", 2)
    for detail, _ in seeds:
        add(get(f"movie/{detail['id']}/recommendations", language="en-AU")["results"], "seed", 3)
    # A movie from a theme or seed query still earns the genre point if it matches.
    for points, m in pool.values():
        if genres & set(m["genre_ids"]):
            points["genre"] = 1
    return {i: (sum(p.values()), m) for i, (p, m) in pool.items()}


def build_deck(a, b, seen=frozenset()):
    pa, pb = profile(a), profile(b)
    ca, cb = candidates(*pa), candidates(*pb)
    wanted = {d["id"]: d for p in (pa, pb) for d, tag in p[2] if tag == "want"}
    liked = {d["id"] for p in (pa, pb) for d, tag in p[2] if tag == "like"}
    taken = set(seen) | liked
    deck = []

    def take(movie_id, title, why):
        if movie_id not in taken and len(deck) < BATCH:
            taken.add(movie_id)
            deck.append({"id": movie_id, "title": title, "why": why})

    for i, d in wanted.items():
        take(i, d["title"], "want to watch")

    rank = lambda pool: lambda i: (-pool[i][0], -pool[i][1]["popularity"])
    both = sorted(set(ca) & set(cb), key=lambda i: (-min(ca[i][0], cb[i][0]), -(ca[i][0] + cb[i][0]), -ca[i][1]["popularity"]))
    # Leave room for each person's own picks even when the overlap is large.
    for i in both[: BATCH // 2]:
        take(i, ca[i][1]["title"], "fits both")
    queues = [(ca, sorted(set(ca) - set(cb), key=rank(ca)), "fits A"),
              (cb, sorted(set(cb) - set(ca), key=rank(cb)), "fits B")]
    while len(deck) < BATCH and any(q for _, q, _ in queues):
        for pool, queue, why in queues:
            while queue:
                i = queue.pop(0)
                if i not in taken:
                    take(i, pool[i][1]["title"], why)
                    break
    for i in both[BATCH // 2:]:
        take(i, ca[i][1]["title"], "fits both")
    stats = {"candidates_a": len(ca), "candidates_b": len(cb), "candidates_both": len(set(ca) & set(cb))}
    return deck, stats


def main():
    cfg = sample("configuration", "configuration", shape=lambda b: {"images": b["images"]})
    check("w780" in cfg["images"]["poster_sizes"], "poster size w780 gone")
    genres = sample("genre-list", "genre/movie/list", {"language": "en-AU"}, shape=lambda b: b)
    check(len(genres["genres"]) > 15, "genre list too short")
    found = sample("search-movie", "search/movie", {"query": "knives out", "include_adult": "false", **LOCALE})
    hit = found["results"][0]
    check(hit["title"] == "Knives Out" and hit["poster_path"], "search did not find Knives Out")
    kw = sample("search-keyword", "search/keyword", {"query": "heist"})
    check(any(k["id"] == THEMES["Heist"] for k in kw["results"]), "heist keyword id changed")
    d = sample("discover-genres", "discover/movie", discover_params(with_genres="35|10749"))
    check(d["total_results"] > 500, "genre discover pool too small")
    d = sample("discover-theme", "discover/movie", discover_params(with_keywords=THEMES["Heist"]))
    check(d["total_results"] > 20, "heist pool too small")

    def detail_shape(b):
        out = trim(b)
        out["release_dates"] = {"results": [r for r in b["release_dates"]["results"] if r["iso_3166_1"] == "AU"]}
        out["videos"] = {"results": [v for v in b["videos"]["results"] if v["type"] == "Trailer"][:1]}
        out["credits"] = {"cast": b["credits"]["cast"][:3],
                          "crew": [c for c in b["credits"]["crew"] if c["job"] == "Director"]}
        return out

    det = sample("movie-detail", f"movie/{hit['id']}",
                 {"language": "en-AU", "append_to_response": "keywords,credits,videos,release_dates"}, detail_shape)
    check(det["runtime"] and det["keywords"]["keywords"] and det["credits"]["cast"], "detail fields missing")
    rec = sample("recommendations", f"movie/{hit['id']}/recommendations", {"language": "en-AU"})
    check(rec["results"], "no recommendations")
    sample("similar", f"movie/{hit['id']}/similar", {"language": "en-AU"})
    sample("watch-providers", f"movie/{hit['id']}/watch/providers",
           shape=lambda b: {"id": b["id"], "results": {"AU": b["results"].get("AU")}})

    pools = {label: get("discover/movie", **discover_params(with_keywords=kid))["total_results"]
             for label, kid in THEMES.items()}
    save("theme-pool-sizes", "discover/movie", discover_params(with_keywords="<id>"), pools)

    sizes = {}
    for size in ("w342", "w500", "w780", "original"):
        req = urllib.request.Request(IMG + size + hit["poster_path"],
                                     headers={"Accept": "image/webp,*/*", "Origin": "http://movie-picker.local"})
        with urllib.request.urlopen(req, timeout=30) as res:
            sizes[size] = {"bytes": len(res.read()), "type": res.headers["Content-Type"],
                           "cache_control": res.headers["Cache-Control"],
                           "allow_origin": res.headers["Access-Control-Allow-Origin"]}
    (OUT / "image-sizes.json").write_text(json.dumps(
        {"request": "GET " + IMG + "<size>" + hit["poster_path"], "captured": TODAY.isoformat(), "response": sizes},
        indent=2) + "\n")

    a = {"genres": [35, 12], "themes": ["Time travel"],
         "movies": [("Knives Out", "like"), ("Dune: Part Two", "want")]}
    b = {"genres": [10749, 18], "themes": [], "movies": [("About Time", "like")]}
    deck, stats = build_deck(a, b)
    check(len(deck) == BATCH and len({m["id"] for m in deck}) == BATCH, "deck is not 20 unique movies")
    check(any(m["why"] == "want to watch" for m in deck), "wanted movie missing from deck")
    second, _ = build_deck(a, b, seen={m["id"] for m in deck})
    check(len(second) == BATCH and not {m["id"] for m in deck} & {m["id"] for m in second},
          "second batch repeats or is short")
    (OUT / "deck-example.json").write_text(json.dumps(
        {"captured": TODAY.isoformat(), "person_a": a, "person_b": b, "stats": stats,
         "batch_1": deck, "batch_2": second}, indent=2, ensure_ascii=False) + "\n")
    print("All checks passed.", stats)


if __name__ == "__main__":
    main()
