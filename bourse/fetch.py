# Récupère chaque soir de semaine les cours de clôture (2 ans) pour la Bourse fictive de Louis.
import json,urllib.request,time,datetime
U={
'CW8.PA':'Amundi MSCI World (ETF)','ESE.PA':'BNP S&P 500 (ETF)','PAEEM.PA':'Amundi Pays émergents (ETF)','PUST.PA':'Amundi Nasdaq-100 (ETF)',
'AI.PA':'Air Liquide','AIR.PA':'Airbus','ALO.PA':'Alstom','MT.AS':'ArcelorMittal','CS.PA':'AXA','BNP.PA':'BNP Paribas','EN.PA':'Bouygues','CAP.PA':'Capgemini',
'CA.PA':'Carrefour','ACA.PA':'Crédit Agricole','BN.PA':'Danone','DSY.PA':'Dassault Systèmes','EDEN.PA':'Edenred','ENGI.PA':'Engie','EL.PA':'EssilorLuxottica',
'ERF.PA':'Eurofins','RMS.PA':'Hermès','KER.PA':'Kering','OR.PA':'L’Oréal','LR.PA':'Legrand','MC.PA':'LVMH','ML.PA':'Michelin','ORA.PA':'Orange',
'RI.PA':'Pernod Ricard','PUB.PA':'Publicis','RNO.PA':'Renault','SAF.PA':'Safran','SGO.PA':'Saint-Gobain','SAN.PA':'Sanofi','SU.PA':'Schneider Electric',
'GLE.PA':'Société Générale','STLAP.PA':'Stellantis','STMPA.PA':'STMicroelectronics','HO.PA':'Thales','TTE.PA':'TotalEnergies','URW.PA':'Unibail-Rodamco-Westfield',
'VIE.PA':'Veolia','DG.PA':'Vinci','VIV.PA':'Vivendi','UBI.PA':'Ubisoft','AF.PA':'Air France-KLM','ADYEN.AS':'Adyen','ASML.AS':'ASML','SAP.DE':'SAP',
'AAPL':'Apple','MSFT':'Microsoft','NVDA':'Nvidia','AMZN':'Amazon','GOOGL':'Alphabet (Google)','META':'Meta','TSLA':'Tesla','NFLX':'Netflix','AMD':'AMD',
'INTC':'Intel','DIS':'Disney','KO':'Coca-Cola','MCD':'McDonald’s','NKE':'Nike','SBUX':'Starbucks','V':'Visa','MA':'Mastercard','JPM':'JPMorgan',
'BRK-B':'Berkshire Hathaway','WMT':'Walmart','COST':'Costco','PEP':'PepsiCo','PG':'Procter & Gamble','JNJ':'Johnson & Johnson','PFE':'Pfizer','LLY':'Eli Lilly',
'ORCL':'Oracle','CRM':'Salesforce','ADBE':'Adobe','PYPL':'PayPal','UBER':'Uber','ABNB':'Airbnb','SPOT':'Spotify','SHOP':'Shopify','PLTR':'Palantir','COIN':'Coinbase','BABA':'Alibaba','TSM':'TSMC'}
H={'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'}
def get(sym):
  err=None
  for host in ('query1','query2'):
    try:
      r=urllib.request.urlopen(urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/{sym}?range=2y&interval=1d',headers=H),timeout=30)
      j=json.load(r)['chart']['result'][0];ts=j['timestamp'];cl=j['indicators']['quote'][0]['close'];cur=j['meta'].get('currency','EUR')
      h=[[datetime.datetime.utcfromtimestamp(t).strftime('%Y-%m-%d'),round(c,4)] for t,c in zip(ts,cl) if c is not None]
      return cur,h
    except Exception as e: err=e
  print('ERREUR',sym,err);return None,None
out={'updated':datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%MZ'),'t':{},'fx':{}}
c,h=get('EURUSD=X')
if h: out['fx']['EURUSD=X']=h
for s,n in U.items():
  c,h=get(s)
  if h: out['t'][s]={'n':n,'c':c,'h':h}
  time.sleep(.3)
print(len(out['t']),'sur',len(U))
if len(out['t'])>=len(U)*0.8 and 'CW8.PA' in out['t'] and out['fx']:
  json.dump(out,open('bourse/prices.json','w'),separators=(',',':'),ensure_ascii=False)
else: raise SystemExit('Trop d’erreurs : cours non mis à jour')
