"""Robot des vols pour la Chine.
Chaque matin : cherche, pour chaque jour de départ de la période, le vol le moins cher (2 adultes)
à l'aller et au retour, dans les deux sens du circuit (arriver à Pékin et repartir du sud, ou l'inverse),
calcule le meilleur total aller-retour et envoie une notification sur l'iPhone (ntfy) quand il baisse.
Les prix viennent de Google Flights, lus par un service Apify (clé dans le secret APIFY_TOKEN)."""
import json, os, sys, time, urllib.request, urllib.parse, datetime as dt

TOKEN = os.environ.get("APIFY_TOKEN", "")
ACTEUR = "fairfetch~google-flights-scraper"
API = "https://api.apify.com/v2"
DOSSIER = os.path.dirname(os.path.abspath(__file__))


def appel(methode, chemin, corps=None, attente=60):
    url = API + chemin + ("&" if "?" in chemin else "?") + "token=" + TOKEN
    data = json.dumps(corps).encode() if corps is not None else None
    req = urllib.request.Request(url, data=data, method=methode, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=attente) as r:
        return json.loads(r.read().decode() or "null")


def lancer(entree):
    run = appel("POST", "/acts/" + ACTEUR + "/runs", entree)["data"]
    rid = run["id"]
    for _ in range(120):                     # 20 min au plus
        time.sleep(10)
        run = appel("GET", "/actor-runs/" + rid)["data"]
        if run["status"] not in ("READY", "RUNNING"):
            break
    items = appel("GET", "/datasets/" + run["defaultDatasetId"] + "/items?clean=true&format=json", attente=120)
    return run, items


if __name__ == "__main__":
    if not TOKEN:
        sys.exit("APIFY_TOKEN manquant")
    base = {"adults": 2, "currency": "EUR", "language": "fr", "country": "fr"}
    essais = [
        dict(base, mode="cheapest_dates", origin="BRU", destination="PEK", departureDate="2027-10-25", calendarDays=3),
        dict(base, mode="flights", origin="CDG", destination="PEK", departureDate="2027-10-28", maxResultsPerSearch=5, sortBy="price"),
        dict(base, mode="cheapest_dates", origin="CDG", destination="PEK", departureDate="2027-02-10", calendarDays=3),
        dict(base, mode="flights", origin="CDG,BRU", destination="PEK,PKX,HKG,CAN", departureDate="2027-10-28", maxResultsPerSearch=5, sortBy="price"),
    ]
    sortie = []
    for e in essais:
        run, items = lancer(e)
        print("statut", run["status"], "coût $", run.get("usageTotalUsd"), "lignes", len(items), e)
        sortie.append({"entree": e, "statut": run["status"], "cout": run.get("usageTotalUsd"), "items": items[:6]})
    json.dump(sortie, open(os.path.join(DOSSIER, "brut.json"), "w"), ensure_ascii=False, indent=1)
