"""The 1,000 games quoted in the reel. python simulate.py -> keeping won 337, switching won 663"""
import random
rnd = random.Random(1990); keep = switch = 0
for _ in range(1000):
    car, pick = rnd.randrange(3), rnd.randrange(3)
    host = rnd.choice([d for d in range(3) if d not in (pick, car)])
    keep += pick == car; switch += (3 - pick - host) == car
print(f"keeping won {keep}, switching won {switch}")
