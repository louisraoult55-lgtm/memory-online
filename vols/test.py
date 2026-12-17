# Test : Google Flights répond-il depuis les serveurs de GitHub ?
import json, time, traceback
from fast_flights import FlightQuery, Passengers, create_query, get_flights
from fast_flights.fetcher import fetch_flights_html
from selectolax.lexbor import LexborHTMLParser

TESTS = [("CDG", "PEK", "2027-10-28"), ("BRU", "CAN", "2027-10-28"), ("BRU", "PEK", "2027-10-28"),
         ("HKG", "CDG", "2027-11-11"), ("PAR", "BJS", "2027-10-28"), ("CDG", "PKX", "2027-11-04")]
for o, d, date in TESTS:
    q = create_query(flights=[FlightQuery(date=date, from_airport=o, to_airport=d)], seat="economy",
                     trip="one-way", passengers=Passengers(adults=2), language="fr", currency="EUR")
    try:
        html = fetch_flights_html(q)
        p = LexborHTMLParser(html)
        s = p.css_first(r"script.ds\:1")
        print("==", o, d, date, "html", len(html), "titre", (p.css_first("title").text() if p.css_first("title") else None), "ds1", bool(s))
        if s:
            data = json.loads(s.text().split("data:", 1)[1].rsplit(",", 1)[0])
            for idx in (2, 3):
                lst = (data[idx] or [None])[0] if len(data) > idx and data[idx] else None
                prix = sorted(k[1][0][1] for k in (lst or []) if k and k[1] and k[1][0])
                cies = [k[0][1] for k in (lst or [])][:4]
                print("   bloc", idx, "nb", len(lst or []), "prix", prix[:6], "cies", cies)
        else:
            print("   début:", html[:300].replace("\n", " "))
    except Exception as e:
        print("== ERREUR", o, d, date, repr(e)); traceback.print_exc()
    time.sleep(3)
