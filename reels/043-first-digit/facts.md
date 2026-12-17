# Facts: first digits (Benford's law, idea 43)

- Expected share of first digits: P(d) = log10(1 + 1/d). 1 leads "30.1%" of the time, 9 leads "4.6%". https://brilliant.org/wiki/benfords-law/ (script: "about 30%", "under 5%").
- Country sizes: "areas of countries are Benford" (196 countries, in km2). Same page. The law is "independent of units". The script's 30% and 5% are the law's figures, which country areas follow closely, not an exact count of countries.
- 1,000 doublings: our own run, reels/043-first-digit/simulate.py, first digits of 2^1 to 2^1000. 1 leads 301 times (9 leads 45 times). Exact, anyone can repeat it.
- Why: 100 to 200 is +100% (doubling); 900 to 1,000 is +11.1%. Arithmetic. Steady growth therefore spends longest with a leading 1.
- Arizona: "In 1993, in State of Arizona v. Wayne James Nelson (CV92-18841), the accused was found guilty of trying to defraud the state of nearly $2 million." He was "a manager in the office of the Arizona State Treasurer". 23 checks. "Over 90% have 7, 8 or 9 as a first digit." https://www.journalofaccountancy.com/issues/1999/may/nigrini.html
- NOT claimed: that the law caught him. The article says Benford's law "would have drawn attention to" the cheques. The caption says so. He is not named in the reel (private individual).
- Dropped from the slate line: "Tax inspectors use this". The sources only support "proposed use by the Internal Revenue Service" (https://www.americanscientist.org/node/4444) and that most audit software has a command for it (https://www.isaca.org/resources/isaca-journal/past-issues/2011/understanding-and-applying-benfords-law).
- Limits (in the caption): it doesn't work for every list, e.g. heights, IQ scores or phone numbers (ISACA page above), and it flags numbers for a closer look; it doesn't prove fraud. Needs a big list ("500 or fewer" is too small, ISACA). 
- On-screen cheque amounts are redacted apart from the first digit; the printed tape shows real powers of two.
